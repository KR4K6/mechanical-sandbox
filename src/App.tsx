import { useState, useRef, useEffect, useLayoutEffect } from "react";
import {
  BookOpen,
  Settings,
  Download,
  Plus,
  FolderOpen,
  Search,
  LayoutGrid,
  List,
  Star,
  Ellipsis,
  Clock3,
  Copy,
  Trash2,
  Pencil,
  X,
  FileDown,
  Check,
  FolderClosed,
  Monitor,
  Apple,
} from "lucide-react";
import { blank, uid, samples, validate, download, type Project } from "./model";
import { mac } from "./mac";
import Drawing from "./Drawing";
import Editor from "./Editor";
import hero from "./mechanism.jpg";
const key = "sandbox:projects:1";
const date = (n: number) => {
  const d = new Date(n),
    t = new Date(),
    y = new Date();
  y.setDate(t.getDate() - 1);
  return (
    (t.toDateString() === d.toDateString()
      ? "Сегодня"
      : y.toDateString() === d.toDateString()
        ? "Вчера"
        : d.toLocaleDateString("ru")) +
    ", " +
    d.toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" })
  );
};
type Library = {projects: Project[]; prefs: Record<string,boolean>};
let library: Library | undefined;
let readFailed = false;
if (mac?.library) {
  try {
    const saved: Library = JSON.parse(mac.library);
    if (!Array.isArray(saved.projects) || !saved.prefs) throw Error();
    saved.projects.forEach(validate);
    library = saved;
  } catch {
    readFailed = true;
  }
}
function load() {
  if (mac) return library?.projects ?? samples();
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? samples();
  } catch {
    return samples();
  }
}
export default function App() {
  const [projects, setProjects] = useState<Project[]>(load),
    [active, setActive] = useState(""),
    [tabs, setTabs] = useState<string[]>([]),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState(0),
    [grid, setGrid] = useState(true),
    [dialog, setDialog] = useState(""),
    [name, setName] = useState(""),
    [target, setTarget] = useState<Project>(),
    [menu, setMenu] = useState(""),
    [warning, warn] = useState(readFailed
      ? "Не удалось прочитать библиотеку. Автосохранение отключено. Сохраните проекты в JSON."
      : ""),
    [prefs, setPrefs] = useState(() => {
      if (mac) return library?.prefs ?? { grid: true, snap: true, forces: true };
      try {
        return (
          JSON.parse(localStorage.getItem("ms:prefs") || "null") || {
            grid: true,
            snap: true,
            forces: true,
          }
        );
      } catch {
        return { grid: true, snap: true, forces: true };
      }
    });
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (mac) {
      if (!readFailed) mac.send("store", JSON.stringify({ projects, prefs }));
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(projects));
      localStorage.setItem("ms:prefs", JSON.stringify(prefs));
    } catch {
      warn("Хранилище недоступно. Экспортируйте проекты в JSON.");
    }
  }, [projects, prefs]);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDialog("");
        setMenu("");
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  function importText(text: string) {
    try {
      const p: Project = JSON.parse(text);
      validate(p);
      open({ ...p, id: uid(), example: 0 });
    } catch {
      show("Не удалось открыть файл");
    }
  }
  function openFile() {
    if (mac) mac.send("open");
    else file.current?.click();
  }
  const front = projects.find((p) => p.id === active);
  useLayoutEffect(() => {
    const host = mac;
    if (!host) return;
    host.command = (action, value) => {
      if (action === "import") return importText(value);
      if (action === "error") return warn(value);
      if (action === "undo" || action === "redo") {
        if (document.activeElement?.matches("input,textarea")) document.execCommand(action);
        else if (!dialog) window.dispatchEvent(new KeyboardEvent("keydown", {
          key: "z", metaKey: true, shiftKey: action === "redo"
        }));
        return;
      }
      if (action === "close") {
        if (document.querySelector(".cover")) {
          window.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape"}));
        } else if (active) closeTab(active);
        else host.send("close");
        return;
      }
      if (action === "save" && front && !dialog) {
        (document.activeElement as HTMLElement | null)?.blur();
        // Wait for React to commit any pending inspector edit.
        setTimeout(() => host.command?.("export", ""), 0);
        return;
      }
      if (action === "export" && front)
        return download(front.name + ".json", JSON.stringify(front));
      if (document.querySelector(".cover")) return;
      switch (action) {
        case "new": show("Новый проект"); break;
        case "home": setActive(""); break;
        case "guide": show("Руководство"); break;
        case "prefs": show("Настройки"); break;
        case "open": openFile(); break;
      }
    };
    return () => { delete host.command; };
  });
  useEffect(() => {
    mac?.send("title", front?.name || "");
  }, [front?.name]);
  useEffect(() => {
    mac?.send("ready");
  }, []);
  function closeTab(id: string) {
    setTabs((t) => t.filter((k) => k !== id));
    if (id === active) setActive(tabs.find((k) => k !== id) || "");
  }
  function put(p: Project) {
    setProjects((prev) => [p, ...prev.filter((b) => p.id !== b.id)]);
  }
  function open(p: Project) {
    put({ ...p, date: Date.now() });
    setTabs((ts) => (ts.includes(p.id) ? ts : [...ts, p.id]));
    setActive(p.id);
    setDialog("");
  }
  function show(d: string, p?: Project) {
    setTarget(p);
    setName(p ? p.name + (d === "Дублировать" ? " — копия" : "") : "");
    setDialog(d);
  }
  function submit() {
    if (dialog === "Удалить проект" && target) {
      setTabs((t) => t.filter((x) => x !== target.id));
      setProjects((ps) => ps.filter((x) => x.id !== target.id));
    } else if (name.trim()) {
      if (dialog === "Переименовать" && target)
        put({ ...target, name: name.trim() });
      else
        open(
          target
            ? { ...target, id: uid(), name: name.trim(), star: false }
            : blank(name.trim()),
        );
    } else return;
    setDialog("");
    setQuery("");
    setFilter(0);
  }
  const items = projects
    .filter(
      (p) =>
        (filter !== 2 || p.star) &&
        p.name.toLowerCase().includes(query.toLowerCase().trim()),
    )
    .sort((a, b) =>
      filter === 1 ? a.name.localeCompare(b.name, "ru") : b.date - a.date,
    );
  const logo = (
    <button className="logo" onClick={() => setActive("")} title="Главное меню">
      <svg width="34" height="36" viewBox="0 0 34 36" fill="currentColor">
        <path d="M17 0 33 9 17 18 1 9ZM1 11 16 19.6V36L1 27.5ZM33 11 18 19.6V36L33 27.5Z" />
        <path fill="white" d="M17 5 24 9 17 13 10 9Z" />
      </svg>
      Mechanical Sandbox
    </button>
  );
  return (
    <div onClick={() => setMenu("")}>
      <input
        type="file"
        hidden
        ref={file}
        accept=".json"
        onChange={async (e) => {
          let f = e.target.files?.[0];
          e.target.value = "";
          if (f)
            try {
              importText(await f.text());
            } catch {
              show("Не удалось открыть файл");
            }
        }}
      />
      {!active ? (
        <>
          <header>
            <div className="wrap flex items-center justify-between">
              {logo}
              <nav>
                <button onClick={() => show("Руководство")}>
                  <BookOpen /> <span>Руководство</span>
                </button>
                <i />
                <button
                  className="getapp"
                  title="Скачать приложение"
                  onClick={() => show("Скачать приложение")}
                >
                  <Download />
                </button>
                <button title="Настройки" onClick={() => show("Настройки")}>
                  <Settings />
                </button>
              </nav>
            </div>
          </header>
          <main className="wrap">
            <section className="hero">
              <div>
                <h1>Начало работы</h1>
                <p>
                  Создайте новую механическую систему или
                  <br className="wide" /> продолжите работу над существующим
                  проектом.
                </p>
                <div className="actions">
                  <button
                    className="primary"
                    onClick={() => show("Новый проект")}
                  >
                    <Plus />
                    Новый проект
                  </button>
                  <button
                    className="outline"
                    onClick={openFile}
                  >
                    <FolderOpen />
                    Открыть файл
                  </button>
                </div>
              </div>
              <img src={hero} alt="Кривошипно-ползунный механизм" />
            </section>
            <section className="filters">
              <div className="tabs">
                {["Недавние", "Все проекты", "Избранное"].map((t, i) => (
                  <button
                    key={t}
                    className={filter === i ? "selected" : ""}
                    onClick={() => setFilter(i)}
                  >
                    {[<Clock3 />, <FolderClosed />, <Star />][i]}
                    {t}
                  </button>
                ))}
              </div>
              <div className="tools">
                <label className="search">
                  <Search />
                  <input
                    placeholder="Поиск проектов"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query && (
                    <button onClick={() => setQuery("")}>
                      <X />
                    </button>
                  )}
                </label>
                <div className="seg">
                  {[<LayoutGrid />, <List />].map((a, i) => (
                    <button
                      title={i ? "Список" : "Сетка"}
                      key={i}
                      className={grid === !i ? "chosen" : ""}
                      onClick={() => setGrid(!i)}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>
            </section>
            <section className={grid ? "cards" : "rows"}>
              {items.map((p) => (
                <article
                  key={p.id}
                  onClick={() => open(p)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.target === e.currentTarget)
                      open(p);
                  }}
                  tabIndex={0}
                >
                  <div className="preview">
                    <Drawing p={p} />
                  </div>
                  <button
                    className="favorite"
                    title={p.star ? "Убрать из избранного" : "В избранное"}
                    onClick={(e) => {
                      e.stopPropagation();
                      put({ ...p, star: !p.star });
                    }}
                  >
                    <Star fill={p.star ? "currentColor" : "none"} />
                  </button>
                  <div className="meta">
                    <div>
                      <h3 title={p.name}>{p.name}</h3>
                      <small>{date(p.date)}</small>
                    </div>
                    <button
                      title="Действия с проектом"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenu(menu === p.id ? "" : p.id);
                      }}
                    >
                      <Ellipsis />
                    </button>
                  </div>
                  {menu === p.id && (
                    <div
                      className="popup"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenu("");
                      }}
                    >
                      <button onClick={() => show("Переименовать", p)}>
                        <Pencil />
                        Переименовать
                      </button>
                      <button onClick={() => show("Дублировать", p)}>
                        <Copy />
                        Дублировать
                      </button>
                      <button
                        onClick={() =>
                          download(p.name + ".json", JSON.stringify(p))
                        }
                      >
                        <FileDown />
                        Экспорт JSON
                      </button>
                      <button onClick={() => show("Удалить проект", p)}>
                        <Trash2 />
                        Удалить
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </section>
            {!items.length && (
              <div className="empty">
                {query
                  ? "Проекты не найдены"
                  : filter === 2
                    ? "Отметьте проект звёздочкой, чтобы добавить его в избранное."
                    : "Создайте проект или откройте файл JSON."}
              </div>
            )}
            <footer>
              Mechanical Sandbox · {mac ? "0.1.1 для macOS" : "0.1"}{" "}
              <button
                className="getapp"
                onClick={() => show("Скачать приложение")}
              >
                <Download />
                Скачать приложение
              </button>
            </footer>
          </main>
        </>
      ) : (
        <div className="projectBar">
          {logo}
          {tabs.map((id) => (
            <div key={id} className={id === active ? "current" : ""}>
              <button onClick={() => setActive(id)}>
                {projects.find((p) => p.id === id)?.name}
              </button>
              <button
                title="Закрыть"
                onClick={() => closeTab(id)}
              >
                <X />
              </button>
            </div>
          ))}
          <button onClick={() => show("Новый проект")} title="Новый проект">
            <Plus />
          </button>
          <button title="Открыть" onClick={openFile}>
            <FolderOpen />
          </button>
          <button title="Руководство" onClick={() => show("Руководство")}>
            <BookOpen />
          </button>
        </div>
      )}
      {tabs.map((id) => (
        <div key={id} hidden={id !== active}>
          <Editor
            p={projects.find((p) => p.id === id)!}
            update={put}
            visible={active === id && !dialog}
            prefs={prefs}
            rename={(p) => show("Переименовать", p)}
            home={() => setActive("")}
          />
        </div>
      ))}
      {warning && (
        <button className="warning" onClick={() => warn("")}>
          {warning}
          <X />
        </button>
      )}
      {dialog && (
        <div className="cover" onMouseDown={() => setDialog("")}>
          <section className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2>{dialog}</h2>
              <button onClick={() => setDialog("")}>
                <X />
              </button>
            </div>
            {dialog === "Руководство" ? (
              <div className="guide">
                <b>Сборка системы</b>
                <p>
                  Выберите тело слева и щёлкните по полю. Перемещайте тела
                  мышью, задавайте параметры справа. Shift + щелчок — выбор
                  группы. Delete — удалить, {mac ? "⌘Z" : "Ctrl + Z"} — отменить.
                </p>
                <b>Связи и силы</b>
                <p>
                  Выберите связь, затем две точки. Пустая точка — неподвижная
                  опора. Для шарнира выберите тело и второе тело либо свободное
                  место для фиксации первой точки. Нагрузки укажите в свойствах
                  тела.
                </p>
                <b>Расчёт в СИ</b>
                <p>
                  Ось Y направлена вверх. Колесо — масштаб, перетаскивание фона
                  — панорама. Запустите расчёт или сделайте шаг. Сброс
                  возвращает начальное состояние. {mac
                    ? "Приложение хранит проекты на этом Mac. Нажмите ⌘S, чтобы сохранить копию в JSON, или ⌘O, чтобы открыть файл."
                    : "Проекты сохраняются в браузере. Для переноса экспортируйте JSON."}
                </p>
                <b>Ограничения версии 0.1</b>
                <p>
                  Проекционная динамика первого порядка. Контакты, трение, поиск
                  новой позы равновесия и деформации недоступны. В разделе
                  «Анализ → Уравнения» можно проверить равновесие текущей позы.
                  В динамике реакции — оценки по импульсу за шаг. Проверяйте
                  сходимость при уменьшении шага.
                </p>
              </div>
            ) : dialog === "Скачать приложение" ? (
              <>
                <p>
                  Автономная версия для браузера. Распакуйте ZIP и откройте
                  Mechanical Sandbox.html. Интернет не требуется.
                </p>
                {["Windows", "macOS"].map((s, i) => (
                  <a
                    key={s}
                    className="outline"
                    href={`./Mechanical-Sandbox-${s}.zip`}
                    download
                  >
                    {i ? <Apple /> : <Monitor />}
                    {s} · ZIP <Download />
                  </a>
                ))}
              </>
            ) : dialog === "Настройки" ? (
              <>
                <p>При открытии редактора</p>
                {Object.keys(prefs).map((k, i) => (
                  <button
                    className="pref"
                    key={k}
                    onClick={() => setPrefs({ ...prefs, [k]: !prefs[k] })}
                  >
                    {
                      ["Координатная сетка", "Привязка к сетке", "Векторы сил"][
                        i
                      ]
                    }
                    <span>{prefs[k] && <Check />}</span>
                  </button>
                ))}
              </>
            ) : dialog === "Не удалось открыть файл" ? (
              <p>Выберите корректный JSON-проект Mechanical Sandbox.</p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                {dialog === "Удалить проект" ? (
                  <p>Удалить «{target?.name}» из локального хранилища?</p>
                ) : (
                  <label>
                    Название проекта
                    <input
                      autoFocus
                      required
                      maxLength={80}
                      placeholder="Без названия"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                )}
                <div className="actions justify-end">
                  <button
                    type="button"
                    className="outline"
                    onClick={() => setDialog("")}
                  >
                    Отмена
                  </button>
                  <button
                    className="primary"
                    disabled={dialog !== "Удалить проект" && !name.trim()}
                  >
                    {dialog === "Новый проект"
                      ? "Создать проект"
                      : dialog === "Удалить проект"
                        ? "Удалить"
                        : "Сохранить"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
