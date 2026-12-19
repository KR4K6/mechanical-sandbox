import { pos, type Project } from "./model";
export function coil(len: number, n = 9, h = 8) {
  let d = `M0 0 H${len * 0.15}`;
  for (let i = 0; i < n * 2; i++)
    d += ` L${len * (0.15 + (0.7 * (i + 0.5)) / (n * 2))} ${i % 2 ? h : -h}`;
  return d + ` L${len * 0.85} 0 H${len}`;
}
function floor(x: number, y: number, w: number) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M0 0h${w}`} />
      {Array.from({ length: Math.floor(w / 6) }, (_, i) => (
        <path key={i} strokeWidth=".85" d={`M${i * 6 + 5} 0l-5 6`} />
      ))}
    </g>
  );
}
function mass(x: number, y: number, r = 12) {
  return <circle cx={x} cy={y} r={r} fill="#ddd" strokeWidth="1.8" />;
}
function base(x: number, y: number) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill="white" d="M0 0l-12 19h24Z" />
      {floor(-20, 19, 40)}
      {mass(0, 0, 4)}
    </g>
  );
}
function block(x: number, n: string) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="-30" y="58" width="60" height="48" fill="#eee" />
      <text x="-9" y="86">
        {n}
      </text>
    </g>
  );
}
export default function Drawing({ p }: { p: Project }) {
  let i = p.example;
  return (
    <svg
      viewBox="0 0 360 170"
      className="drawing"
      fill="none"
      stroke="#191919"
      strokeWidth="1.65"
      strokeLinejoin="round"
    >
      {i === 1 || i === 6 ? (
        <g transform={i === 6 ? "translate(10 5)" : ""}>
          <g transform="rotate(180 146 23)">{floor(112, 23, 68)}</g>
          <path
            stroke="#888"
            strokeDasharray="5 4"
            strokeWidth="1"
            d="M146 24V115M221 80v72"
          />
          <path
            strokeWidth="2.5"
            d={`M146 25L221 ${i === 1 ? "80L166 139" : "135"}`}
          />
          <path strokeWidth="1" d="M146 58Q163 58 173 45" />
          <text x="157" y="72">
            φ₁
          </text>
          <text x="193" y="44">
            l₁
          </text>
          {mass(146, 25, 4)}
          {i === 1 ? (
            <>
              <path strokeWidth="1" d="M221 113Q208 113 199 104" />
              <text x="203" y="130">
                φ₂
              </text>
              <text x="170" y="108">
                l₂
              </text>
              {mass(221, 80, 11)}
              {mass(166, 139, 13)}
              <text x="240" y="85">
                m₁
              </text>
              <text x="118" y="145">
                m₂
              </text>
            </>
          ) : (
            <>
              {mass(221, 135, 14)}
              <text x="245" y="139">
                m
              </text>
            </>
          )}
        </g>
      ) : null}
      {(i === 2 || i === 5) && (
        <>
          <g transform="translate(62 32) rotate(90)">{floor(0, 0, 74)}</g>
          {floor(56, 106, 248)}
          <path
            transform="translate(62 82)"
            d={coil(i === 2 ? 133 : 58, i === 2 ? 10 : 5, 10)}
          />
          <text x={i === 2 ? 124 : 83} y="56">
            k
          </text>
          {i === 2 ? (
            <>
              {block(225, "m")}
              <path
                d="M255 82h48m-9 -4 9 4 -9 4M225 44h48m-7 -3 7 3 -7 3"
                strokeWidth="1.4"
              />
              <text x="273" y="72">
                F
              </text>
              <text x="243" y="35">
                x
              </text>
            </>
          ) : (
            <>
              {block(150, "m₁")}
              <path transform="translate(180 82)" d={coil(60, 5)} />
              {block(270, "m₂")}
            </>
          )}
        </>
      )}
      {i === 3 && (
        <>
          <circle
            cx="92"
            cy="106"
            r="66"
            strokeDasharray="5 4"
            stroke="#999"
            strokeWidth=".9"
          />
          <path
            stroke="#888"
            strokeDasharray="7 4"
            d="M41 106H333"
            strokeWidth="1"
          />
          {base(92, 106)}
          {floor(230, 126, 96)}
          <rect x="249" y="86" width="56" height="40" fill="#eee" />
          <path d="M92 106L134 46 277 106" strokeWidth="10" />
          <path d="M92 106L134 46 277 106" strokeWidth="6.6" stroke="white" />
          {mass(92, 106, 6)}
          {mass(134, 46, 6)}
          {mass(277, 106, 6)}
          <path
            d="M118 106Q118 94 108 85M65 93A32 32 0 0 1 99 75l-6 -5m6 5-7 4"
            strokeWidth="1.1"
          />
          <text x="123" y="96">
            φ
          </text>
          <text x="66" y="68">
            ω
          </text>
          <text x="67" y="114">
            O
          </text>
          <text x="133" y="32">
            A
          </text>
          <text x="284" y="78">
            B
          </text>
        </>
      )}
      {i === 4 && (
        <>
          {base(71, 92)}
          {base(289, 92)}
          <rect x="49" y="77" width="262" height="14" fill="#eee" />
          <path d="M208 34v42l-5-10m5 10 5-10M71 130H289m-218-6v12m218-12v12" />
          <text x="219" y="52">
            F
          </text>
          <text x="176" y="147">
            L
          </text>
        </>
      )}
      {!i && (
        <g transform="translate(180 85) scale(27 -27)" strokeWidth=".06">
          {p.ls.map((l) => {
            let a = pos(l.a, p.bs),
              b = pos(l.b, p.bs);
            return <line key={l.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
          })}
          {p.bs.map((b) => (
            <g
              key={b.id}
              fill="#eee"
              transform={`translate(${b.x} ${b.y}) rotate(${(b.a * 180) / Math.PI})`}
            >
              {[0, 2, 3].includes(b.type) ? (
                <circle r={b.w / 2} />
              ) : (
                <rect x={-b.w / 2} y={-b.h / 2} width={b.w} height={b.h} />
              )}
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
