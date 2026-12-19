import AppKit
import WebKit

// Compiled only for --test. The test target has its own identity and data directory.
extension Sandbox {
    func nap(_ seconds: Double = 0.18) async throws {
        try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
    }
    func snapshot(_ name: String) async throws {
        let config = WKSnapshotConfiguration()
        config.snapshotWidth = 680
        let image = try await web.takeSnapshot(configuration: config)
        let bitmap = NSBitmapImageRep(data: image.tiffRepresentation!)!
        try bitmap.representation(using: .png, properties: [:])!.write(to: folder.appendingPathComponent(name+".png"))
    }
    func js(_ source: String) async throws -> String {
        let result = try await web.callAsyncJavaScript(#"""
            const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
            const editor = () => q('#root > div > div:not([hidden]) > .editor');
            const err = text => {throw Error(text + ' • ' + document.body.innerText.slice(-600))};
            const sleep = n => new Promise(resolve => setTimeout(resolve, n));
            const click = async el => { if (!el || el.disabled) err('button missing or disabled'); el.click(); await sleep(60); };
            const labelled = (selector, label) => qa(selector).find(el=>el.innerText.trim() === label && el.getClientRects().length);
            const button = label => labelled('button',label);
            const until = async (fn, error) => {
              for(let i=0; i<75; ++i) { if (fn()) return; await sleep(50); } err(error);
            };
            const assert = (condition,error) => {if(!condition)err(error)};
            const menu = async (key) => { window.sandboxMac.command(key,''); await sleep(110); };
        """# + "\n" + source, in: nil, contentWorld: .page)
        return result as? String ?? ""
    }

    func waitForReady() async throws {
        for _ in 0..<90 {
            if ready { try await nap(); return }
            try await nap(0.1)
        }
        let status = try await js("return location.href + ' '+ document.body.innerText.slice(0,200) + ' ' +typeof window.sandboxMac?.command")
        throw NSError(domain: status, code: 1)
    }
    func startCheck() {
        DispatchQueue.main.asyncAfter(deadline: .now()+70) { print("FAIL timeout"); exit(2) }
        Task { @MainActor in
            do {
                try await waitForReady()
                print("READY", window.frame, try await js(#"""
                    assert(qa("article").length===6, "six projects");
                    assert(q(".hero img").naturalWidth>0,"local image");
                    assert(!q(".getapp").getClientRects().length,"download links visible");
                    return qa("article h3").map(x=>x.innerText).join(", ");
                """#))
                try await snapshot("start")
                for name in ["Балка на двух опорах", "Кривошипный механизм", "Двойной маятник",
                             "Математический маятник", "Связанные осцилляторы", "Пружинный осциллятор"] {
                    print(name, try await js("""
                        await click(labelled("article h3", "\(name)").closest("article"));
                        await until(()=>editor() && button("Запуск"),"editor");
                        const g = editor().querySelector(".canvas > svg > g");
                        const status = () => editor().querySelector(".status").innerText;
                        assert(g.getBoundingClientRect().width>0, "missing SVG");
                        await click(button("Запуск"));
                        await until(()=>editor().querySelector(".timeline input")?.max>4, "worker frames");
                        await click(button("Пауза"));
                        assert(!editor().querySelector(".error"),"solver error");
                        return status();
                        """))
                    if name.hasPrefix("Балка") {
                        try await snapshot("beam")
                        print("STATICS", try await js(#"""
                            await click(button("Анализ"));
                            assert(q(".chart polyline"),"chart");
                            await click(button("CSV"));
                            await click(button("JSON"));
                            await click(button("Уравнения"));
                            const output=q(".static-check").innerText;
                            assert(output.includes("10.905") && output.includes("18.905"),"support reactions");
                            await click(button("LaTeX"));
                            await menu("close");
                            await menu("save");
                            return output;
                            """#))
                    }
                    if name.hasPrefix("Кривошип") { try await snapshot("crank") }
                    command("close")
                    try await nap()
                }
                let saved = folder.appendingPathComponent("Балка на двух опорах.json")
                for path in [saved, folder.appendingPathComponent("data.csv"), folder.appendingPathComponent("data.json"),folder.appendingPathComponent("system.tex")] {
                    guard try Data(contentsOf: path).count > 30 else { throw CocoaError(.fileReadCorruptFile) }
                }
                readProject(saved)
                try await nap()
                print("IMPORT",try await js(#"""
                    assert(editor()?.querySelectorAll('g[data-id]').length===3, "import");
                    await menu('close');
                    await menu('new');
                    const name = q('.modal input');
                    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(name,'Тест «А»');
                    name.dispatchEvent(new Event('input',{bubbles:true})); await sleep(80);
                    await click(button('Создать проект'));
                    await click(button("Блок"));
                    const field = editor().querySelector('.canvas > svg');
                    const r = field.getBoundingClientRect();
                    const x=r.left+r.width/2, y=r.top+r.height/2;
                    field.dispatchEvent(new PointerEvent("pointerdown",{clientX:x,clientY:y,bubbles:true,button:0}));
                    await sleep(100);
                    const body=()=>editor().querySelector("g[data-id]");
                    assert(body(),"block");
                    const rect=body().querySelector("rect").getBoundingClientRect();
                    assert(Math.abs(rect.left+rect.width/2-x)<3 && Math.abs(rect.top+rect.height/2-y)<3,"centering");
                    await menu("undo"); assert(!body(),"undo");
                    await menu("redo"); assert(body(),"redo");
                    await menu("save");
                    return editor().querySelector(".inspector").innerText;
                    """#))
                try await nap()
                load()
                try await waitForReady()
                print("RELOAD", try await js(#"""
                    assert(qa("article").length===8, "eight saved projects");
                    await click(labelled("article h3",'Тест «А»'));
                    assert(editor()?.querySelector("g[data-id]"),"reload");
                    await menu("close");
                    window.sandboxMac.command('import','{}');
                    await sleep(100);
                    assert(q('.modal h2')?.innerText.includes('Не удалось'),"invalid project");
                    return "library, editor, import rejection OK";
                    """#))
                print("PASS")
                exit(0)
            } catch {
                print("FAIL", error, (error as NSError).userInfo)
                if let info = try? await js("return document.body.innerText.slice(0,900)") { print(info) }
                try? await snapshot("error")
                exit(1)
            }
        }
    }
}
