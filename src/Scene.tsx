import {
  pos,
  distance,
  type Project,
  type Point,
  type Body,
  type End,
} from "./model";
import { coil } from "./Drawing";
export default function Scene({
  p,
  sel,
  z,
  forces,
  velocity,
  first,
  cursor,
}: {
  p: Project;
  sel: string[];
  z: number;
  forces: boolean;
  velocity: boolean;
  first?: End;
  cursor: Point;
}) {
  const xy = (q: Point) => `translate(${q.x * z} ${-q.y * z})`,
    selected = p.bs.filter((b) => sel.includes(b.id)),
    show = (b: Body) => !selected.length || sel.includes(b.id);
  const vectors = (
    q: Point,
    x: number,
    y: number,
    name: string,
    unit = "Н",
  ) => {
    let f = Math.hypot(x, y);
    if (f < 1e-7) return null;
    let l = Math.min(148, 45 + f * 2.8),
      u = (l * x) / f,
      v = (-l * y) / f;
    return (
      <g transform={xy(q)}>
        <path d={`M0 0L${u} ${v}`} markerEnd={`url(#arrow${p.id})`} />
        <text x={u + 7} y={v + (v < 0 ? -6 : 14)}>
          {name} {+f.toFixed(3)} {unit}
        </text>
      </g>
    );
  };
  const anchor = (q: Point) => (
    <g transform={xy(q)}>
      <path fill="white" d="M0 0L-11 17H11Z" />
      <path d="M-19 17h38m-2 0-5 6m-2-6-5 6m-2-6-5 6m-2-6-5 6m-2-6-5 6" />
      <circle r="4" fill="white" />
    </g>
  );
  return (
    <g stroke="#141414" strokeWidth="1.7" fill="none">
      <defs>
        <marker
          id={"arrow" + p.id}
          markerWidth="7"
          markerHeight="6"
          orient="auto"
          refX="6"
          refY="3"
        >
          <path d="M0 0L7 3 0 6Z" fill="black" />
        </marker>
        <pattern
          id={"hatch" + p.id}
          patternUnits="userSpaceOnUse"
          width="7"
          height="7"
        >
          <rect width="7" height="7" fill="white" stroke="none" />
          <path d="M0 7L7 0" stroke="#999" strokeWidth="1" />
        </pattern>
      </defs>
      {p.bs.map((b) => {
        let on = sel.includes(b.id),
          w = b.w * z,
          h = b.h * z;
        return (
          <g
            key={b.id}
            transform={xy(b)}
            data-id={b.id}
            style={{ cursor: "pointer" }}
          >
            <g
              strokeWidth={on ? 3 : 1.7}
              fill={on ? `url(#hatch${p.id})` : "#eee"}
              transform={`rotate(${(-b.a * 180) / Math.PI})`}
            >
              {[0, 2, 3].includes(b.type) ? (
                <>
                  <circle r={w / 2} />
                  {b.type === 3 && <circle r={w * 0.38} fill="white" />}
                </>
              ) : (
                <rect
                  x={-w / 2}
                  y={-h / 2}
                  width={w}
                  height={h}
                  rx={b.type === 4 ? h / 2 : 0}
                />
              )}
              <path d="M-5 0h10M0-5V5" strokeWidth="1" />
              {on &&
                [-1, 1].map((i) => (
                  <rect
                    key={i}
                    x={(i * w) / 2 - 3}
                    y="-3"
                    width="6"
                    height="6"
                    strokeWidth="1"
                    fill="white"
                  />
                ))}
            </g>
            <text
              x="6"
              y={-Math.min(48, ([0, 2, 3].includes(b.type) ? w : h) / 2 + 8)}
            >
              {b.name}
            </text>
          </g>
        );
      })}
      {p.ls.map((l) => {
        const a = pos(l.a, p.bs),
          b = pos(l.b, p.bs),
          len = z * distance(a, b),
          path = l.type === 0 ? coil(len) : `M0 0H${len}`;
        return (
          <g
            key={l.id}
            strokeWidth={sel.includes(l.id) ? 3.5 : 1.7}
            data-id={l.id}
            style={{ cursor: "pointer" }}
          >
            {l.type === 4 ? (
              <g transform={xy(a)}>
                <path d="M-75 9H75M-75 14H75" />
                <circle r="8" fill="white" />
              </g>
            ) : (
              <>
                <g
                  transform={`${xy(a)} rotate(${(Math.atan2(a.y - b.y, b.x - a.x) * 180) / Math.PI})`}
                >
                  <path d={path} stroke="transparent" strokeWidth="13" />
                  <path d={path} strokeDasharray={l.type === 3 ? "6 2" : ""} />
                </g>
                {[a, b].map((q, i) =>
                  !(i ? l.b : l.a).id ? (
                    <g key={i}>{anchor(q)}</g>
                  ) : (
                    <circle key={i} transform={xy(q)} r="5" fill="white" />
                  ),
                )}
              </>
            )}
          </g>
        );
      })}
      <g pointerEvents="none">
        {p.bs.filter(show).map((b) => (
          <g key={b.id}>
            {forces && (
              <>
                {vectors(b, 0, -p.g * b.m, "mg")}
                {vectors(
                  pos({ id: b.id, x: b.rx, y: b.ry }, p.bs),
                  b.fx,
                  b.fy,
                  "F",
                )}
                {b.T !== 0 && (
                  <g transform={xy(b)}>
                    <path
                      transform={b.T < 0 ? "scale(1 -1)" : ""}
                      d="M25 0A25 25 0 1 0 0 25"
                      markerEnd={`url(#arrow${p.id})`}
                    />
                    <text x="26" y="30">
                      {b.T} Н·м
                    </text>
                  </g>
                )}
              </>
            )}
            {velocity && vectors(b, b.v, b.vy, "v", "м/с")}
          </g>
        ))}
        {forces &&
          p.ls.map((l) => {
            const inside = (a: End) =>
              a.id && (!selected.length || sel.includes(a.id));
            let sign = inside(l.a) ? 1 : -1;
            return (
              !!inside(l.a) !== !!inside(l.b) && (
                <g key={l.id}>
                  {vectors(
                    pos(sign === 1 ? l.a : l.b, p.bs),
                    l.F * sign,
                    l.G * sign,
                    ["Fупр", "R", "R", "T", "N"][l.type],
                  )}
                </g>
              )
            );
          })}
        {first && (
          <g transform={xy(pos(first, p.bs))}>
            <circle r="6" />
            <path
              d={`M0 0l${(cursor.x - pos(first, p.bs).x) * z} ${(pos(first, p.bs).y - cursor.y) * z}`}
              strokeDasharray="4 4"
            />
          </g>
        )}
      </g>
    </g>
  );
}
