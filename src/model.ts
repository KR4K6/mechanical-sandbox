import { mac } from "./mac";
import wasm from "./core.wasm?url&inline";
export const uid = (): string => crypto.randomUUID();
export const kinds = ["Точка", "Блок", "Диск", "Кольцо", "Стержень", "Балка"];
export const types = [
  "Пружина",
  "Жёсткая тяга",
  "Шарнир",
  "Нить",
  "Гориз. направляющая",
];
export type Point = { x: number; y: number };
export type Body = ReturnType<typeof body>;
export function body(
  type: number,
  x: number,
  y: number,
  name = kinds[type],
  w = [0.32, 1.3, 1, 1, 2, 3][type],
  h = [0.32, 0.9, 1, 1, 0.14, 0.32][type],
  a = 0,
) {
  return {
    id: uid(),
    name,
    type,
    x,
    y,
    w,
    h,
    a,
    m: 1,
    I: 0,
    v: 0,
    vy: 0,
    o: 0,
    fx: 0,
    fy: 0,
    T: 0,
    rx: 0,
    ry: 0,
  };
}
export const inertia = (b: Body) =>
  b.I ||
  b.m *
    (b.type === 3
      ? b.w ** 2 / 4
      : [0, 2].includes(b.type)
        ? b.w ** 2 / 8
        : (b.w * b.w + b.h * b.h) / 12);
export type End = Point & { id?: string };
export function pos(p: End, bs: Body[]) {
  const b = bs.find((v) => v.id === p.id);
  if (!b) return p;
  return {
    x: b.x + p.x * Math.cos(b.a) - p.y * Math.sin(b.a),
    y: b.y + p.x * Math.sin(b.a) + p.y * Math.cos(b.a),
  };
}
export const distance = (p: Point, q: Point) =>
  Math.hypot(p.x - q.x, p.y - q.y);
export function link(type: number, a: End, b: End, bs: Body[]) {
  return {
    id: uid(),
    name: types[type],
    type,
    a,
    b,
    L: distance(pos(a, bs), pos(b, bs)),
    k: 20,
    c: 0,
    F: 0,
    G: 0,
  };
}
export type Link = ReturnType<typeof link>;
export function blank(name: string) {
  return {
    id: uid(),
    name,
    date: Date.now(),
    star: false,
    example: 0,
    bs: [] as Body[],
    ls: [] as Link[],
    g: 9.81,
    dt: 0.001,
  };
}
export type Project = ReturnType<typeof blank>;
export const end = (b: Body, x = 0, y = 0) => ({ id: b.id, x, y });
export function samples() {
  return [
    "Двойной маятник",
    "Пружинный осциллятор",
    "Кривошипный механизм",
    "Балка на двух опорах",
    "Связанные осцилляторы",
    "Математический маятник",
  ].map((name, i) => {
    const p = blank(name);
    p.example = i + 1;
    p.star = i === 0 || i === 2;
    p.date -= (i + 1) * 3600000 * (i < 3 ? 1 : 8);
    function add(...args: Parameters<typeof body>) {
      let b = body(...args);
      p.bs.push(b);
      return b;
    }
    function join(t: number, a: End, b: End) {
      let l = link(t, a, b, p.bs);
      p.ls.push(l);
      return l;
    }
    if (i === 0 || i === 5) {
      let a = add(0, 1.25, i ? -1 : 0.24, "m₁", 0.42);
      join(1, end(a), { x: -0.65, y: 1.85 });
      if (!i) {
        let b = add(0, 0.12, -1.84, "m₂", 0.5);
        join(1, end(b), end(a));
      }
    }
    if (i === 1 || i === 4) {
      p.g = 0;
      let a = add(1, i === 1 ? 1.8 : -1, 0, "m₁");
      join(0, end(a, -0.65), { x: -3.6, y: 0 }).L -= 0.6;
      join(4, end(a), { x: a.x, y: 0 });
      if (i === 4) {
        let b = add(1, 2, 0, "m₂");
        join(0, end(a, 0.65), end(b, -0.65));
        join(4, end(b), { x: 2, y: 0 });
      }
    }
    if (i === 2) {
      let a = add(4, -2, 0.75, "Кривошип", 2.5, 0.18, Math.atan2(1.5, 2)),
        b = add(
          4,
          1,
          0.75,
          "Шатун",
          Math.hypot(4, 1.5),
          0.17,
          Math.atan2(-1.5, 4),
        ),
        c = add(1, 3, 0, "Ползун");
      join(2, end(a, -1.25), { x: -3, y: 0 });
      join(2, end(a, 1.25), end(b, -b.w / 2));
      join(2, end(b, b.w / 2), end(c));
      join(4, end(c), { x: 3, y: 0 });
      a.T = -5;
    }
    if (i === 3) {
      let a = add(5, 0, 0, "Балка", 6);
      join(2, end(a, -2.5), { x: -2.5, y: 0 });
      join(4, end(a, 2.5), { x: 2.5, y: 0 });
      a.fy = -20;
      a.rx = 1;
    }
    return p;
  });
}
export function validate(p: Project) {
  const fail = () => {
    throw Error("Некорректная структура проекта или физические параметры");
  };
  if (
    typeof p.name !== "string" ||
    !p.name.trim() ||
    !Array.isArray(p.bs) ||
    !Array.isArray(p.ls) ||
    p.bs.length > 128 ||
    p.ls.length > 256 ||
    !Number.isFinite(p.g) ||
    !Number.isFinite(p.dt) ||
    p.dt < 0.0001 ||
    p.dt > 0.02
  )
    fail();
  let ids = new Set<string>();
  for (let b of [...p.bs, ...p.ls]) {
    if (
      typeof b.name !== "string" ||
      typeof b.id !== "string" ||
      ids.has(b.id) ||
      !Number.isInteger(b.type) ||
      b.type < 0 ||
      b.type >= ("m" in b ? kinds : types).length
    )
      fail();
    ids.add(b.id);
  }
  for (let b of p.bs)
    if (
      ![
        b.x,
        b.y,
        b.m,
        b.I,
        b.w,
        b.h,
        b.a,
        b.o,
        b.v,
        b.vy,
        b.fx,
        b.fy,
        b.rx,
        b.ry,
        b.T,
      ].every(Number.isFinite) ||
      b.m <= 0 ||
      b.I < 0 ||
      b.w <= 0 ||
      b.h <= 0
    )
      fail();
  for (let l of p.ls) {
    if (
      ![l.k, l.c, l.L, l.a.x, l.a.y, l.b.x, l.b.y].every(Number.isFinite) ||
      l.k < 0 ||
      l.c < 0 ||
      l.L < 0 ||
      l.a.id === l.b.id
    )
      fail();
    for (let e of [l.a, l.b])
      if (e.id !== undefined && !p.bs.some((b) => b.id === e.id)) fail();
  }
}
const bytes = Uint8Array.from(atob(wasm.split(",")[1]), (c) => c.charCodeAt(0));
const api = new WebAssembly.Instance(new WebAssembly.Module(bytes), {
  env: { sin: Math.sin, cos: Math.cos },
}).exports as unknown as {
  memory: WebAssembly.Memory;
  data: () => number;
  equilibrium: (n: number, m: number, g: number) => number;
  advance: (n: number, m: number, dt: number, g: number) => number;
};
const buf = new Float64Array(
  api.memory.buffer,
  api.data(),
  128 * 13 + 256 * 12,
);
function pack(p: Project) {
  validate(p);
  let bs = p.bs.map((b) => ({ ...b })),
    ls = p.ls.map((l) => ({ ...l }));
  let idx = (e: End) => bs.findIndex((b) => b.id === e.id);
  bs.forEach((b, i) =>
    buf.set(
      [
        b.x,
        b.y,
        b.a,
        b.v,
        b.vy,
        b.o,
        b.m,
        inertia(b),
        b.fx,
        b.fy,
        b.T,
        b.rx,
        b.ry,
      ],
      13 * i,
    ),
  );
  ls.forEach((l, i) =>
    buf.set(
      [
        idx(l.a),
        idx(l.b),
        l.a.x,
        l.a.y,
        l.b.x,
        l.b.y,
        l.type,
        l.L,
        l.k,
        l.c,
        0,
        0,
      ],
      1664 + 12 * i,
    ),
  );
  return { bs, ls };
}
export function statics(p: Project) {
  const { bs, ls } = pack(p),
    addr = api.equilibrium(bs.length, ls.length, p.g);
  const [status, rank, count] = new Float64Array(api.memory.buffer, addr, 3),
    n = bs.length * 3;
  const J = Array.from({ length: count }, (_, r) =>
    Array.from(new Float64Array(api.memory.buffer, addr + 24 + 8 * r * n, n)),
  );
  if (!status)
    ls.forEach((l, i) => {
      l.F = buf[1674 + i * 12];
      l.G = buf[1675 + i * 12];
    });
  return { ls, J, status, rank, dof: n - rank };
}
export function solve(p: Project, count: number, preview = false) {
  const { bs, ls } = pack(p);
  for (let i = 0; i < count; i++) {
    let err = api.advance(bs.length, ls.length, p.dt, p.g);
    if (err)
      throw Error(
        [
          "",
          "Проверьте массы и связи",
          "Нет сходимости: проверьте геометрию связей и уменьшите шаг",
          "Потеря численной устойчивости",
        ][err],
      );
  }
  if (!preview)
    bs.forEach((b, i) => {
      [b.x, b.y, b.a, b.v, b.vy, b.o] = buf.slice(i * 13, i * 13 + 6);
    });
  ls.forEach((l, i) => {
    l.F = buf[1674 + i * 12];
    l.G = buf[1675 + i * 12];
  });
  return { ...p, bs, ls };
}
export function energy(p: Project) {
  let K = 0,
    U = 0;
  for (let b of p.bs) {
    K += (b.m * (b.v ** 2 + b.vy ** 2) + inertia(b) * b.o ** 2) / 2;
    U += b.m * p.g * b.y;
  }
  for (let l of p.ls)
    if (!l.type)
      U += (l.k * (distance(pos(l.a, p.bs), pos(l.b, p.bs)) - l.L) ** 2) / 2;
  return { K, U, E: K + U };
}
export function download(name: string, text: string) {
  if (mac) return mac.send("save", text, name);
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
