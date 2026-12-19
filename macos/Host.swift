import AppKit
import UniformTypeIdentifiers
import WebKit

@main @MainActor
final class Sandbox: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSMenuItemValidation {
    static let title = "Mechanical Sandbox"
    var window: NSWindow!
    var web: WKWebView!
    var ready = false
    var editing = false
    var pending = [URL]()
    var page: URL { Bundle.main.url(forResource: "index", withExtension: "html")! }
    let fm = FileManager.default
    #if TEST
    var folder: URL { URL(fileURLWithPath: ProcessInfo.processInfo.environment["SANDBOX_CHECK"]!) }
    #else
    var folder: URL {
        fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent(Self.title, isDirectory: true)
    }
    #endif
    var library: URL { folder.appendingPathComponent("Library.json") }
    static func main() {
        let app = NSApplication.shared
        let host = Sandbox()
        #if TEST
        app.setActivationPolicy(.accessory)
        #else
        app.setActivationPolicy(.regular)
        #endif
        app.delegate = host
        withExtendedLifetime(host) { app.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        makeMenu()
        let display = NSScreen.main?.visibleFrame.size ?? NSSize(width: 1280, height: 800)
        let size = NSSize(width: min(1360, display.width - 48), height: min(870, display.height - 70))
        window = NSWindow(contentRect: NSRect(origin: .zero, size: size),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        window.title = Self.title
        window.contentMinSize = NSSize(width: 880, height: 530)
        window.isReleasedWhenClosed = false
        window.center()
        #if !TEST
        window.setFrameAutosaveName("MechanicalSandbox.Main")
        #endif
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        configuration.userContentController.add(self, name: "sandbox")
        web = WKWebView(frame: NSRect(origin: .zero, size: size), configuration: configuration)
        web.navigationDelegate = self
        web.allowsBackForwardNavigationGestures = false
        window.contentView = web
        window.makeFirstResponder(web)
        #if TEST
        window.orderBack(nil)
        #else
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        #endif
        load()
        #if TEST
        startCheck()
        #endif
    }

    func load() {
        ready = false
        let scripts = web.configuration.userContentController
        scripts.removeAllUserScripts()
        // Serialize the entire file as a string. Project text never becomes JavaScript.
        var data = "null"
        if fm.fileExists(atPath: library.path) {
            do {
                let text = try String(contentsOf: library, encoding: .utf8)
                data = String(decoding: try JSONEncoder().encode(text.isEmpty ? "invalid" : text), as: UTF8.self)
            } catch {
                data = "\"invalid\""
            }
        }
        let source = """
        window.sandboxMac = {
            library: \(data),
            send(action, value = "", name = "") {
                window.webkit.messageHandlers.sandbox.postMessage({ action, value, name });
            }
        };
        """
        scripts.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard action.targetFrame?.isMainFrame == true, action.request.url?.standardizedFileURL == page.standardizedFileURL
        else { decisionHandler(.cancel); return }
        decisionHandler(.allow)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        present("Не удалось открыть приложение", error)
    }
    func present(_ title: String, _ error: Error) {
        #if TEST
        fatalError("\(title) \(error)")
        #else
        let dialog = NSAlert(error: error)
        dialog.messageText = title
        dialog.informativeText = error.localizedDescription
        dialog.beginSheetModal(for: window)
        #endif
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func application(_ application: NSApplication, open urls: [URL]) {
        if ready { urls.forEach(readProject) } else { pending.append(contentsOf: urls) }
    }
    func command(_ action: String, _ value: String = "") {
        guard ready else { return }
        web.callAsyncJavaScript("window.sandboxMac.command(action, value)",
                                arguments: ["action": action, "value": value], in: nil, in: .page) { [weak self] result in
            if case let .failure(error) = result { self?.present("Команда не выполнена", error) }
        }
    }

    func readProject(_ url: URL) {
        do {
            guard url.isFileURL, url.pathExtension.lowercased() == "json",
                  let count = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize,
                  count <= 16 * 1024 * 1024 else { throw CocoaError(.fileReadCorruptFile) }
            let text = try String(contentsOf: url, encoding: .utf8)
            command("import", text)
        } catch { present("Не удалось прочитать проект JSON", error) }
    }
    func openProject() {
        guard window.attachedSheet == nil else { return }
        let panel = NSOpenPanel()
        panel.title = "Открыть проект"
        panel.allowedContentTypes = [.json]
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = false
        panel.beginSheetModal(for: window) { [weak self] result in
            if result == .OK, let url = panel.url { self?.readProject(url) }
        }
    }
    func write(_ value: String, to url: URL) throws {
        try Data(value.utf8).write(to: url, options: .atomic)
    }
    func save(_ value: String, name: String) {
        guard window.attachedSheet == nil else { return }
        let ext = (name as NSString).pathExtension.lowercased()
        guard ["json", "csv", "tex"].contains(ext) else { return }
        let base = (name as NSString).deletingPathExtension.components(separatedBy:
            CharacterSet(charactersIn: "/:").union(.controlCharacters)).joined(separator: "-")
            .trimmingCharacters(in: CharacterSet.whitespacesAndNewlines.union(CharacterSet(charactersIn: ".")))
        let filename = (base.isEmpty ? "Project" : String(base.prefix(80))) + "." + ext
        #if TEST
        do { try write(value, to: folder.appendingPathComponent(filename)) }
        catch { present("Ошибка сохранения", error) }
        #else
        let panel = NSSavePanel()
        panel.nameFieldStringValue = filename
        if let type = UTType(filenameExtension: ext) { panel.allowedContentTypes = [type] }
        panel.canCreateDirectories = true
        panel.isExtensionHidden = false
        panel.beginSheetModal(for: window) { [weak self] result in
            guard let self, result == .OK, let url = panel.url else { return }
            do { try self.write(value, to: url) }
            catch { self.present("Не удалось сохранить файл", error) }
        }
        #endif
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.webView === web, web.url?.standardizedFileURL == page.standardizedFileURL,
              let info = message.body as? [String:String], let value = info["value"] else { return }
        switch info["action"] {
        case "ready":
            ready = true
            pending.forEach(readProject)
            pending.removeAll()
        case "store":
            do {
                try fm.createDirectory(at: folder, withIntermediateDirectories: true)
                try write(value, to: library)
            } catch {
                DispatchQueue.main.async { self.command("error", "Автосохранение недоступно. Сохраните копию через ⌘S.") }
            }
        case "title":
            editing = !value.isEmpty
            window.title = editing ? value + " — " + Self.title : Self.title
        case "save": save(value, name: info["name"] ?? "")
        case "open": openProject()
        case "close": window.performClose(nil)
        default: break
        }
    }

    @objc func performCommand(_ sender: NSMenuItem) {
        if let action = sender.representedObject as? String { command(action) }
    }
    func validateMenuItem(_ item: NSMenuItem) -> Bool {
        guard let action = item.representedObject as? String else { return true }
        return ready && window.attachedSheet == nil && (editing || !["save", "home"].contains(action))
    }

    func makeMenu() {
        let bar = NSMenu()
        func menu(_ name: String) -> NSMenu {
            let item = bar.addItem(withTitle: name, action: nil, keyEquivalent: "")
            let menu = NSMenu(title: name)
            item.submenu = menu
            return menu
        }
        func add(_ m: NSMenu, _ title: String, _ key: String, _ action: String,
                 _ flags: NSEvent.ModifierFlags = .command) {
            let item = m.addItem(withTitle: title, action: #selector(performCommand(_:)), keyEquivalent: key)
            item.keyEquivalentModifierMask = flags
            item.target = self
            item.representedObject = action
        }
        let main = menu(Self.title)
        main.addItem(withTitle: "О программе Mechanical Sandbox", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        main.addItem(.separator())
        add(main, "Настройки…", ",", "prefs")
        main.addItem(.separator())
        main.addItem(withTitle: "Скрыть Mechanical Sandbox", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        main.addItem(withTitle: "Скрыть остальные", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h").keyEquivalentModifierMask = [.command, .option]
        main.addItem(withTitle: "Показать все", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        main.addItem(.separator())
        main.addItem(withTitle: "Завершить Mechanical Sandbox", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let file = menu("Файл")
        add(file, "Новый проект…", "n", "new")
        add(file, "Открыть проект…", "o", "open")
        add(file, "Сохранить копию в JSON…", "s", "save")
        file.addItem(.separator())
        add(file, "Все проекты", "0", "home")
        add(file, "Закрыть", "w", "close")
        let edit = menu("Правка")
        add(edit, "Отменить", "z", "undo")
        add(edit, "Повторить", "z", "redo", [.command, .shift])
        edit.addItem(.separator())
        for (title, action, key) in [("Вырезать","cut:","x"), ("Скопировать","copy:","c"),
                                      ("Вставить","paste:","v"), ("Выбрать всё","selectAll:","a")] {
            edit.addItem(withTitle: title, action: NSSelectorFromString(action), keyEquivalent: key)
        }
        let win = menu("Окно")
        win.addItem(withTitle: "Свернуть", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        win.addItem(withTitle: "Масштабировать", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        win.addItem(withTitle: "Полноэкранный режим", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f").keyEquivalentModifierMask = [.command, .control]
        NSApp.windowsMenu = win
        let help = menu("Справка")
        add(help, "Руководство", "/", "guide", [.command, .shift])
        NSApp.mainMenu = bar
    }
}
