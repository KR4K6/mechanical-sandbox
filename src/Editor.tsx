import { useEffect, useMemo, useRef, useState } from "react";
import {
  Home,
  Play,
  Pause,
  StepForward,
  RotateCcw,
  Undo2,
  Redo2,
  Trash2,
  Copy,
  MousePointer2,
  RotateCw,
  Grid2x2,
  Magnet,
  ChartNoAxesCombined,
  Save,
  Pencil,
  PanelLeft,
  PanelRight,
  Focus,
  Minus,
  Plus,
  MoveUpRight,
  Dot,
  Square,
  Circle,
  CircleDot,
  Slash,
  RectangleHorizontal,
  Activity,
  Link2,
  Anchor,
  MoveHorizontal,
  ChevronsUpDown,
} from "lucide-react";
import {
  type Project,
  type Point,
  type End,
  type Body,
  body,
  end,
  link,
  kinds,
  types,
  inertia,
  distance,
  pos,
  solve,
  energy,
  uid,
  download,
  validate,
} from "./model";
import Scene from "./Scene";
import Analysis, { type Frame } from "./Analysis";
import Worker from "./worker?worker&inline";
const icons = [
  Dot,
  Square,
  Circle,
  CircleDot,
  Slash,
  RectangleHorizontal,
  Activity,
  Link2,
  Anchor,
  ChevronsUpDown,
  MoveHorizontal,
];
const origin = { x: 0, y: 0 };
function NumberField({
  label,
  n,
  set,
  off,
}: {
  label: string;
  n: number;
  set: (v: number) => void;
  off: boolean;
}) {
  return (
    <label className="field">
      {label}
      <input
        key={n}
        type="number"
        disabled={off}
        step="any"
        defaultValue={+n.toFixed(6)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const x = e.target.valueAsNumber;
          e.target.value = String(+n.toFixed(6));
          if (Number.isFinite(x) && x !== n) set(x);
        }}
      />
    </label>
  );
}
export default function Editor({
  p,
  update,
  home,
  visible,
  prefs,
  rename,
}: {
  p: Project;
  update: (p: Project) => void;
  home: () => void;
  visible: boolean;
  prefs: Record<string, boolean>;
  rename: (p: Project) => void;
}) {
  const [sel, select] = useState<string[]>([]),
    [tool, choose] = useState(-1),
    [first, start] = useState<End>(),
    [draft, preview] = useState<Project>(),
    [undo, U] = useState<Project[]>([]),
    [redo, R] = useState<Project[]>([]),
    [grid, G] = useState(prefs.grid),
    [snap, S] = useState(prefs.snap),
    [forces, F] = useState(prefs.forces),
    [velocity, V] = useState(false),
    [left, L] = useState(innerWidth > 620),
    [right, H] = useState(innerWidth > 800),
    [z, Z] = useState(78),
    [pan, move] = useState(origin),
    [cursor, C] = useState(origin),
    [run, play] = useState(false),
    [speed, rate] = useState(1),
    [history, record] = useState<Frame[]>([]),
    [index, seek] = useState(-1),
    [analysis, A] = useState(false),
    [error, fail] = useState("");
  const svg = useRef<SVGSVGElement>(null),
    drag = useRef<
      { id?: string; q: Point; pan: Point; sel: string[] } | undefined
    >(undefined),
    locked = history.length > 0 || run,
    t = history[index]?.t || 0;
  const initial = useMemo(() => {
    try {
      return { p: solve(p, 1, true), err: "" };
    } catch (e) {
      return { p, err: (e as Error).message };
    }
  }, [p]);
  const view = draft || history[index]?.p || initial.p,
    bs = view.bs,
    b = bs.find((b) => b.id === sel[0]),
    l = view.ls.find((l) => l.id === sel[0]);
  function toolSet(n: number) {
    choose(n);
    start(undefined);
    fail("");
  }
  function commit(next: Project, save = true) {
    if (locked) return;
    try {
      validate(next);
    } catch {
      fail(
        "Проверьте массу и размеры (> 0), инерцию (≥ 0), связи и шаг 0,0001–0,02 с. Лимит: 128 тел, 256 связей.",
      );
      return;
    }
    fail("");
    if (save) {
      U([...undo.slice(-79), p]);
      R([]);
    }
    update({
      ...next,
      id: p.id,
      name: p.name,
      star: p.star,
      date: Date.now(),
      example: 0,
    });
  }
  function revert(back: boolean) {
    let a = back ? undo : redo;
    if (locked || !a.length) return;
    (back ? U : R)(a.slice(0, -1));
    (back ? R : U)([...(back ? redo : undo), p]);
    commit(a[a.length - 1], false);
    select([]);
    toolSet(-1);
  }
  function remove() {
    commit({
      ...p,
      bs: p.bs.filter((b) => !sel.includes(b.id)),
      ls: p.ls.filter(
        (l) => ![l.id, l.a.id, l.b.id].some((id) => id && sel.includes(id)),
      ),
    });
    select([]);
    toolSet(-1);
  }
  function copy() {
    let clones = p.bs
      .filter((b) => sel.includes(b.id))
      .map((b) => ({
        ...b,
        id: uid(),
        name: b.name + "′",
        x: b.x + 0.5,
        y: b.y - 0.5,
      }));
    if (clones.length) {
      commit({ ...p, bs: [...p.bs, ...clones] });
      select(clones.map((b) => b.id));
    }
  }
  function reset() {
    play(false);
    record([]);
    seek(-1);
    fail("");
  }
  function append(frame: Frame) {
    let a = history.length
      ? history.slice(0, index + 1)
      : [{ p: initial.p, t: 0 }];
    a.push(frame);
    if (a.length > 3000) a.shift();
    record(a);
    seek(a.length - 1);
  }
  function step() {
    try {
      append({ p: solve(view, 1), t: t + p.dt });
    } catch (e) {
      fail((e as Error).message);
    }
  }
  useEffect(() => {
    if (!visible) play(false);
  }, [visible]);
  useEffect(() => {
    if (!run || !visible) return;
    let worker = new Worker(),
      last = performance.now(),
      acc = 0,
      busy = false,
      now = view,
      time = t,
      frames = history.length
        ? history.slice(0, index + 1)
        : [{ p: initial.p, t: 0 }];
    worker.onerror = () => {
      play(false);
      fail("Не удалось запустить расчётный поток");
    };
    worker.onmessage = ({ data }) => {
      busy = false;
      if (data.error) {
        play(false);
        fail(data.error);
        return;
      }
      now = data.p;
      time += data.count * p.dt;
      frames = [...frames.slice(-2999), { p: now, t: time }];
      record(frames);
      seek(frames.length - 1);
    };
    const timer = setInterval(() => {
      let n = performance.now();
      acc += ((n - last) * speed) / 1000;
      last = n;
      if (busy) return;
      let count = Math.min(500, Math.floor(acc / p.dt));
      if (count > 0) {
        busy = true;
        acc -= count * p.dt;
        worker.postMessage({ p: now, count });
      }
    }, 16);
    return () => {
      clearInterval(timer);
      worker.terminate();
    };
  }, [run, visible, speed]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !visible ||
        analysis ||
        ["INPUT", "SELECT"].includes((e.target as HTMLElement).tagName)
      )
        return;
      if (e.key === "Escape") {
        toolSet(-1);
        select([]);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        download(p.name + ".json", JSON.stringify(p));
      }
      if (locked) return;
      if (e.key === "Delete" || e.key === "Backspace") remove();
      if (e.ctrlKey || e.metaKey) {
        if (e.key === "z") revert(!e.shiftKey);
        if (e.key === "y") revert(false);
        if (e.key === "d") {
          e.preventDefault();
          copy();
        }
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const round = (x: number) => (snap ? Math.round(x * 10) / 10 : x);
  function world(e: { clientX: number; clientY: number }) {
    let r = svg.current!.getBoundingClientRect();
    return {
      x: (e.clientX - r.left - r.width / 2 - pan.x) / z,
      y: -(e.clientY - r.top - r.height / 2 - pan.y) / z,
    };
  }
  function attachment(q: Point, item?: Body): End {
    if (!item) return { x: round(q.x), y: round(q.y) };
    let c = Math.cos(item.a),
      s = Math.sin(item.a),
      x = q.x - item.x,
      y = q.y - item.y;
    let a = end(item, c * x + s * y, c * y - s * x);
    for (let n of [0, -item.w / 2, item.w / 2])
      if (distance(a, { x: n, y: 0 }) * z < 13) return end(item, n);
    return a;
  }
  function add(n: number, q: Point, item?: Body) {
    if (locked) return;
    if (n < 6) {
      let a = body(
        n,
        round(q.x),
        round(q.y),
        kinds[n] + " " + (p.bs.length + 1),
      );
      commit({ ...p, bs: [...p.bs, a] });
      select([a.id]);
      toolSet(-1);
      return;
    }
    let point = attachment(q, item),
      type = n - 6;
    if (!first && type !== 4) {
      if (type === 2 && !item) {
        fail("Сначала выберите точку на теле");
        return;
      }
      start(point);
      fail("");
      return;
    }
    let a = first || point;
    if (type === 4 && !item) {
      fail("Укажите тело для направляющей");
      return;
    }
    if (a.id === point.id && type !== 4) {
      fail("Нужны разные тела или тело и опора");
      return;
    }
    if (type === 2 || type === 4) {
      let q = pos(a, bs);
      point =
        type === 4 || !item
          ? { x: q.x, y: q.y }
          : end(
              item,
              (q.x - item.x) * Math.cos(item.a) +
                (q.y - item.y) * Math.sin(item.a),
              (q.y - item.y) * Math.cos(item.a) -
                (q.x - item.x) * Math.sin(item.a),
            );
    }
    let joint = link(type, a, point, bs);
    toolSet(-1);
    commit({ ...p, ls: [...p.ls, joint] });
    select([joint.id]);
  }
  function down(e: React.PointerEvent<SVGSVGElement>) {
    let q = world(e),
      id =
        (e.target as Element).closest("[data-id]")?.getAttribute("data-id") ||
        undefined,
      item = bs.find((b) => b.id === id);
    if (e.button === 0 && tool >= 0 && !locked) {
      add(tool, q, item);
      return;
    }
    if (e.button !== 0) id = undefined;
    let ids = id
      ? e.shiftKey
        ? sel.includes(id)
          ? sel.filter((x) => x !== id)
          : [...sel, id]
        : sel.includes(id)
          ? sel
          : [id]
      : [];
    if (e.button === 0) select(ids);
    if (id && (!item || locked || e.shiftKey)) return;
    drag.current = { q, pan, id, sel: ids };
    svg.current!.setPointerCapture(e.pointerId);
  }
  function motion(e: React.PointerEvent) {
    let q = world(e);
    C(q);
    let d = drag.current;
    if (!d) return;
    if (!d.id) {
      move({ x: pan.x + (q.x - d.q.x) * z, y: pan.y - (q.y - d.q.y) * z });
      return;
    }
    preview({
      ...p,
      bs: p.bs.map((b) =>
        !d.sel.includes(b.id)
          ? b
          : tool === -2
            ? { ...b, a: Math.atan2(q.y - b.y, q.x - b.x) }
            : {
                ...b,
                x: round(b.x + q.x - d.q.x),
                y: round(b.y + q.y - d.q.y),
              },
      ),
    });
  }
  function field(label: string, n: number, set: (n: number) => void) {
    return (
      <NumberField key={label} label={label} n={n} set={set} off={locked} />
    );
  }
  function patch(v: object) {
    commit({
      ...p,
      bs: p.bs.map((item) => (item.id === b?.id ? { ...item, ...v } : item)),
      ls: p.ls.map((item) => (item.id === l?.id ? { ...item, ...v } : item)),
    });
  }
  function toolbutton(
    title: string,
    icon: React.ReactNode,
    click: () => void,
    disabled = false,
    on = false,
  ) {
    return (
      <button
        title={title}
        className={on ? "chosen" : ""}
        disabled={disabled}
        onClick={click}
      >
        {icon}
      </button>
    );
  }
  const zoom = (k: number) => {
    let x = Math.max(15, Math.min(450, z * k));
    Z(x);
    move({ x: (pan.x * x) / z, y: (pan.y * x) / z });
  };
  const hint =
    tool >= 6
      ? first
        ? "Выберите вторую точку или фон для опоры"
        : "Укажите точку крепления"
      : tool >= 0
        ? "Щёлкните для размещения"
        : tool === -2
          ? "Тяните тело для вращения"
          : locked
            ? "Для редактирования сбросьте расчёт"
            : "Редактор";
  return (
    <div className="editor">
      <div className="bar">
        {toolbutton("Проекты", <Home />, home)}
        {toolbutton("Переименовать", <Pencil />, () => rename(p))}
        {toolbutton("Сохранить JSON", <Save />, () =>
          download(p.name + ".json", JSON.stringify(p)),
        )}
        <i />
        {toolbutton(
          "Выбрать и переместить",
          <MousePointer2 />,
          () => toolSet(-1),
          false,
          tool === -1,
        )}
        {toolbutton(
          "Вращать",
          <RotateCw />,
          () => toolSet(-2),
          locked,
          tool === -2,
        )}
        {toolbutton("Дублировать", <Copy />, copy, !b || locked)}
        {toolbutton("Удалить", <Trash2 />, remove, !sel.length || locked)}
        <i />
        {toolbutton(
          "Отменить",
          <Undo2 />,
          () => revert(true),
          locked || !undo.length,
        )}
        {toolbutton(
          "Повторить",
          <Redo2 />,
          () => revert(false),
          locked || !redo.length,
        )}
        <i />
        <button
          className="primary"
          disabled={!bs.length || !!initial.err}
          onClick={() => {
            toolSet(-1);
            play(!run);
          }}
        >
          {run ? <Pause /> : <Play />}
          {run ? "Пауза" : "Запуск"}
        </button>
        {toolbutton(
          "Шаг",
          <StepForward />,
          step,
          run || !bs.length || !!initial.err,
        )}
        {toolbutton("Сброс", <RotateCcw />, reset, !locked && !error)}
        <select
          title="Скорость"
          value={speed}
          onChange={(e) => rate(+e.target.value)}
        >
          {[0.1, 0.25, 0.5, 1, 2].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
        <i />
        <button
          onClick={() => {
            play(false);
            A(true);
          }}
          disabled={!bs.length}
        >
          <ChartNoAxesCombined />
          Анализ
        </button>
        <div className="grow" />
        {toolbutton("Библиотека", <PanelLeft />, () => L(!left))}
        {toolbutton("Свойства", <PanelRight />, () => H(!right))}
      </div>
      <div className="workspace">
        {left && (
          <aside className="library">
            <h3>Библиотека</h3>
            {["Тела", "Связи и опоры"].map((cat, i) => (
              <section key={cat}>
                <h4>{cat}</h4>
                {(i ? types : kinds).map((name, j) => {
                  let index = i * 6 + j,
                    Icon = icons[index];
                  return (
                    <button
                      disabled={locked}
                      draggable={!locked}
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/plain", String(index))
                      }
                      key={name}
                      className={tool === index ? "chosen" : ""}
                      onClick={() => toolSet(index)}
                    >
                      <Icon />
                      {name}
                    </button>
                  );
                })}
              </section>
            ))}
            <h4>Отображение</h4>
            {[
              ["Сетка", grid, G],
              ["Привязка", snap, S],
              ["Силы", forces, F],
              ["Скорости", velocity, V],
            ].map(([label, x, f], i) => (
              <button
                key={i}
                onClick={() => {
                  if (typeof f === "function") f(!x);
                }}
              >
                {
                  [
                    <Grid2x2 />,
                    <Magnet />,
                    <MoveUpRight />,
                    <MoveHorizontal />,
                  ][i]
                }
                {String(label)}
                <input type="checkbox" readOnly checked={!!x} />
              </button>
            ))}
          </aside>
        )}
        <div className="canvas">
          <svg
            ref={svg}
            onContextMenu={(e) => e.preventDefault()}
            onWheel={(e) => zoom(e.deltaY > 0 ? 0.89 : 1.12)}
            onPointerDown={down}
            onPointerMove={motion}
            onPointerUp={() => {
              if (draft) commit(draft);
              preview(undefined);
              drag.current = undefined;
            }}
            onPointerCancel={() => {
              preview(undefined);
              drag.current = undefined;
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              let val = e.dataTransfer.getData("text/plain");
              if (/^\d$/.test(val) || val === "10") {
                let n = +val;
                toolSet(n);
                add(
                  n,
                  world(e),
                  bs.find(
                    (b) =>
                      b.id ===
                      (e.target as Element)
                        .closest("[data-id]")
                        ?.getAttribute("data-id"),
                  ),
                );
              }
            }}
            style={{ cursor: tool >= 0 ? "crosshair" : "grab" }}
          >
            <g
              style={{
                transform: `translate(calc(50% + ${pan.x}px),calc(50% + ${pan.y}px))`,
              }}
            >
              {grid && (
                <g pointerEvents="none">
                  <defs>
                    <pattern
                      id={"grid" + p.id}
                      width={z}
                      height={z}
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d={`M${z} 0H0V${z}`}
                        stroke="#ddd"
                        strokeWidth="1"
                        fill="none"
                      />
                    </pattern>
                  </defs>
                  <rect
                    x={-Math.abs(pan.x) - 3000}
                    y={-Math.abs(pan.y) - 3000}
                    width={Math.abs(pan.x) * 2 + 6000}
                    height={Math.abs(pan.y) * 2 + 6000}
                    fill={`url(#grid${p.id})`}
                  />
                  <path d="M-10000 0H10000M0-10000V10000" stroke="#bbb" />
                  <text x="6" y="16">
                    0
                  </text>
                  <text x={z} y="16">
                    1 м
                  </text>
                </g>
              )}
              <Scene
                {...{ p: view, sel, z, forces, velocity, first, cursor }}
              />
            </g>
          </svg>
          <div className="zoom">
            {toolbutton("Уменьшить", <Minus />, () => zoom(0.85))}
            {Math.round((z / 78) * 100)}%
            {toolbutton("Увеличить", <Plus />, () => zoom(1.2))}
            {toolbutton("В центр", <Focus />, () => {
              move(origin);
              Z(78);
            })}
          </div>
          {(error || initial.err) && (
            <div className="error">{error || initial.err}</div>
          )}
        </div>
        {right && (
          <aside className="inspector">
            <h3>{sel.length > 1 ? "Выбрано: " + sel.length : "Свойства"}</h3>
            {(b || l) && (
              <input
                className="name"
                disabled={locked}
                key={(b || l)!.id + (b || l)!.name}
                defaultValue={(b || l)!.name}
                onBlur={(e) => {
                  if (e.target.value.trim()) patch({ name: e.target.value });
                }}
              />
            )}
            {b && (
              <>
                <h4>{kinds[b.type]} · СИ</h4>
                {Object.entries({
                  m: "Масса, кг",
                  x: "X, м",
                  y: "Y, м",
                  w: [0, 2, 3].includes(b.type) ? "Диаметр, м" : "Длина, м",
                  ...([0, 2, 3].includes(b.type) ? {} : { h: "Высота, м" }),
                  a: "Угол, рад",
                  I: "I, кг·м² (0 авто)",
                  v: "Vx, м/с",
                  vy: "Vy, м/с",
                  o: "ω, рад/с",
                }).map(([k, s]) =>
                  field(s, Number(b[k as keyof Body]), (x) =>
                    patch({ [k]: x }),
                  ),
                )}
                <small>I = {inertia(b).toPrecision(4)} кг·м²</small>
                <h4>Нагрузки</h4>
                {Object.entries({
                  fx: "Fx, Н",
                  fy: "Fy, Н",
                  T: "Момент, Н·м",
                  rx: "Точка X*, м",
                  ry: "Точка Y*, м",
                }).map(([k, s]) =>
                  field(s, Number(b[k as keyof Body]), (x) =>
                    patch({ [k]: x }),
                  ),
                )}
                <small>* Локальные координаты</small>
              </>
            )}
            {l && (
              <>
                <h4>{types[l.type]}</h4>
                {[0, 1, 3].includes(l.type) &&
                  field("L₀, м", l.L, (L) => patch({ L }))}
                {!l.type && (
                  <>
                    {field("k, Н/м", l.k, (k) => patch({ k }))}
                    {field("c, Н·с/м", l.c, (c) => patch({ c }))}
                  </>
                )}
                <p>
                  Длина: {distance(pos(l.a, bs), pos(l.b, bs)).toFixed(4)} м
                </p>
                <p>Сила: {Math.hypot(l.F, l.G).toFixed(3)} Н</p>
                {[l.a, l.b].map((q, i) => (
                  <section key={i}>
                    <h4>{bs.find((b) => b.id === q.id)?.name || "Опора"}</h4>
                    {field("X, м", q.x, (x) =>
                      patch({ [i ? "b" : "a"]: { ...q, x } }),
                    )}
                    {field("Y, м", q.y, (y) =>
                      patch({ [i ? "b" : "a"]: { ...q, y } }),
                    )}
                  </section>
                ))}
              </>
            )}
            <h4>Система</h4>
            {field("g, м/с²", p.g, (g) => commit({ ...p, g }))}
            {field("Шаг, с", p.dt, (dt) => commit({ ...p, dt }))}
            <p>
              Тел: {bs.length} · Связей: {p.ls.length}
            </p>
          </aside>
        )}
      </div>
      {history.length > 0 && (
        <div className="timeline">
          История
          <input
            type="range"
            min={0}
            max={history.length - 1}
            value={index}
            onChange={(e) => {
              play(false);
              seek(+e.target.value);
            }}
          />
        </div>
      )}
      <div className="status">
        <span>{run ? "Расчёт" : hint}</span>
        <span>t = {t.toFixed(4)} с</span>
        <span>Δt = {p.dt} с</span>
        <span>E = {energy(view).E.toFixed(3)} Дж</span>
        <span>
          X {cursor.x.toFixed(2)} · Y {cursor.y.toFixed(2)} м
        </span>
      </div>
      {analysis && (
        <Analysis
          id={sel[0]}
          frames={
            history.length ? history.slice(0, index + 1) : [{ p: view, t: 0 }]
          }
          close={() => A(false)}
        />
      )}
    </div>
  );
}
