import { useState, useEffect } from "react";
import { X, Download } from "lucide-react";
import { statics, download, energy, inertia, pos, type Project } from "./model";
export type Frame = { p: Project; t: number };
function StaticCheck({ p }: { p: Project }) {
  const { ls, J, status, rank, dof } = statics(p);
  return (
    <section className="static-check">
      <b>Статика · проверка положения при v = 0</b>
      <p>
        {
          [
            "Равновесие возможно, решение по реакциям единственно.",
            "Равновесие невозможно: нагрузки не уравновешены или требуется сжатие нити.",
            "Зависимые ограничения: реакции неоднозначны.",
            "Проверьте геометрию: ограничения нарушены или направление не определено.",
          ][status]
        }
      </p>
      {status !== 3 && (
        <>
          <div>
            Ранг J: {rank} · Мгновенных степеней свободы: {dof}
          </div>
          {J.length > 0 && (
            <details>
              <summary>
                Матрица Якоби · {J.length} × {p.bs.length * 3}
              </summary>
              <small>
                По три столбца (x, y, φ): {p.bs.map((b) => b.name).join(", ")}
              </small>
              <pre>
                {J.map((r) =>
                  r.map((x) => x.toFixed(4).padStart(10)).join(""),
                ).join("\n")}
              </pre>
            </details>
          )}
        </>
      )}
      {!status &&
        ls.map((l) => {
          let s = l.a.id ? 1 : -1;
          return (
            <div key={l.id}>
              {l.name} → {p.bs.find((b) => b.id === (l.a.id || l.b.id))?.name}:
              ({(s * l.F).toFixed(3)}, {(s * l.G).toFixed(3)}) Н
            </div>
          );
        })}
    </section>
  );
}
export default function Analysis({
  frames,
  id,
  close,
}: {
  frames: Frame[];
  id: string;
  close: () => void;
}) {
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [close]);
  const p = frames[frames.length - 1].p,
    [body, setBody] = useState(
      p.bs.find((b) => b.id === id)?.id || p.bs[0]?.id,
    ),
    [metric, setMetric] = useState("E"),
    [math, toggle] = useState(false);
  const b = p.bs.find((b) => b.id === body)!,
    metrics: Record<string, string> = {
      E: "Полная энергия, Дж",
      K: "Кинетическая энергия, Дж",
      U: "Потенциальная энергия, Дж",
      x: "x, м",
      y: "y, м",
      v: "Vx, м/с",
      vy: "Vy, м/с",
      a: "Угол, рад",
      o: "ω, рад/с",
    };
  const values = frames.map(({ p, t }) => {
      let { x, y, v, vy, a, o } = p.bs.find((b) => b.id === body)!;
      return { t, ...energy(p), x, y, v, vy, a, o } as Record<string, number>;
    }),
    ys = values.map((r) => r[metric]),
    min = Math.min(...ys),
    max = Math.max(...ys),
    last = values[values.length - 1];
  const eq = b
    ? `M = \\operatorname{diag}(${b.m},${b.m},${inertia(b).toPrecision(5)})\nM\\ddot q=Q+J^T\\lambda,\\quad q=(x,y,\\varphi)^T\nQ=(${b.fx},${b.fy - b.m * p.g},${b.T + ((pos({ id: b.id, x: b.rx, y: b.ry }, [b]).x - b.x) * b.fy - (pos({ id: b.id, x: b.rx, y: b.ry }, [b]).y - b.y) * b.fx)})^T`
    : "";
  return (
    <div className="cover" onMouseDown={close}>
      <div className="modal analysis" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex justify-between">
          <h2>Анализ системы</h2>
          <button onClick={close}>
            <X />
          </button>
        </div>
        <div className="actions">
          <button
            className={!math ? "primary" : "outline"}
            onClick={() => toggle(false)}
          >
            Графики
          </button>
          <button
            className={math ? "primary" : "outline"}
            onClick={() => toggle(true)}
          >
            Уравнения
          </button>
        </div>
        <select value={body} onChange={(e) => setBody(e.target.value)}>
          {p.bs.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        {math ? (
          <>
            <StaticCheck p={p} />
            <p>Динамика · Ньютон — Эйлер · СИ · t = {last.t.toFixed(4)} с</p>
            <b>
              q = (x, y, φ)ᵀ = ({b.x.toPrecision(4)}, {b.y.toPrecision(4)},{" "}
              {b.a.toPrecision(4)})ᵀ
            </b>
            <p>M q̈ = Q + Jᵀλ + Q пружин</p>
            <pre>
              {eq.split("\n")[0].replace("\\operatorname{diag}", "diag")}
              <br />
              {eq.split("\n")[2].replace("^T", "ᵀ")}
            </pre>
            <p>Q — внешняя нагрузка и вес. Вклад связей и пружин на тело:</p>
            {p.ls
              .filter((l) => l.a.id === b.id || l.b.id === b.id)
              .map((l) => {
                let s = l.a.id === b.id ? 1 : -1;
                return (
                  <div key={l.id}>
                    {l.name} ·{" "}
                    {
                      [
                        "F = kΔl + c dl/dt",
                        "l = L",
                        "Δx = Δy = 0",
                        "l ≤ L",
                        "Δy = 0",
                      ][l.type]
                    }{" "}
                    · ({(s * l.F).toFixed(3)}, {(s * l.G).toFixed(3)}) Н
                  </div>
                );
              })}
            <button
              className="outline"
              onClick={() =>
                download(
                  "system.tex",
                  eq
                    .replace("J^T\\lambda", "J^T\\lambda+Q_{spring}")
                    .split("\n")
                    .map((x) => "\\[" + x + "\\]")
                    .join("\n"),
                )
              }
            >
              LaTeX <Download />
            </button>
          </>
        ) : (
          <>
            <select value={metric} onChange={(e) => setMetric(e.target.value)}>
              {Object.entries(metrics).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            {values.length === 1 ? (
              <p>Запустите моделирование, чтобы записать данные.</p>
            ) : (
              <>
                <svg viewBox="0 0 500 200" className="chart">
                  <path d="M70 10V172H490" stroke="#aaa" fill="none" />
                  <text x="0" y="20">
                    {max.toPrecision(4)}
                  </text>
                  <text x="0" y="171">
                    {min.toPrecision(4)}
                  </text>
                  <text x="69" y="193">
                    {values[0].t.toFixed(3)}
                  </text>
                  <text x="430" y="193">
                    {last.t.toFixed(3)} с
                  </text>
                  <polyline
                    stroke="black"
                    strokeWidth="1.6"
                    fill="none"
                    points={values
                      .map(
                        ({ t }, i) =>
                          `${70 + (420 * (t - values[0].t)) / (last.t - values[0].t)},${max === min ? 90 : 165 - (148 * (ys[i] - min)) / (max - min)}`,
                      )
                      .join(" ")}
                  />
                </svg>
                <div className="actions">
                  <button
                    className="outline"
                    onClick={() =>
                      download(
                        "data.csv",
                        [Object.keys(last), ...values.map(Object.values)]
                          .map((x) => x.join(","))
                          .join("\n"),
                      )
                    }
                  >
                    CSV <Download />
                  </button>
                  <button
                    className="outline"
                    onClick={() =>
                      download("data.json", JSON.stringify(values))
                    }
                  >
                    JSON <Download />
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
