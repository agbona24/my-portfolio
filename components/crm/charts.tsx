"use client";

import { useMemo, useRef, useState } from "react";

// Single-series charts in one violet hue (validated against white). Recessive grid,
// 2px line, crosshair tooltip on lines, per-bar tooltip on bars, and a table toggle.

const C = { line: "#7c3aed", fill: "rgba(124,58,237,0.10)", grid: "#ede9fe", axis: "#64748b" };

export interface Point {
  x: string; // label (e.g. date)
  y: number | null;
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return Math.ceil(v / p) * p;
}

function TableView({ data, unit }: { data: Point[]; unit?: string }) {
  return (
    <div className="max-h-56 overflow-auto rounded-lg border border-violet-100">
      <table className="w-full text-xs">
        <tbody>
          {data.map((d) => (
            <tr key={d.x} className="border-b border-violet-50">
              <td className="px-2 py-1 text-slate-500">{d.x}</td>
              <td className="px-2 py-1 text-right tabular-nums text-slate-800">{d.y == null ? "—" : `${d.y.toLocaleString()}${unit ?? ""}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Frame({ children, data, unit, empty }: { children: React.ReactNode; data: Point[]; unit?: string; empty?: string }) {
  const [table, setTable] = useState(false);
  if (!data.length || data.every((d) => d.y == null)) {
    return <div className="flex h-44 items-center justify-center text-sm text-slate-400">{empty ?? "No data yet"}</div>;
  }
  return (
    <div>
      <div className="mb-1 flex justify-end">
        <button onClick={() => setTable((t) => !t)} className="text-[11px] text-slate-400 hover:text-violet-700">
          {table ? "Chart" : "Table"}
        </button>
      </div>
      {table ? <TableView data={data} unit={unit} /> : children}
    </div>
  );
}

export function LineChart({ data, height = 180, unit, invert = false, empty }: { data: Point[]; height?: number; unit?: string; invert?: boolean; empty?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pad = { l: 40, r: 8, t: 8, b: 22 };
  const vals = data.map((d) => d.y).filter((v): v is number => v != null);
  const minV = invert ? Math.max(0, Math.min(...vals) - 1) : 0;
  const max = invert ? Math.max(...vals) + 1 : niceMax(Math.max(...vals, 0));
  const x = (i: number) => pad.l + (data.length <= 1 ? 0 : (i / (data.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => {
    const t = (v - minV) / (max - minV || 1);
    return invert ? pad.t + t * (H - pad.t - pad.b) : H - pad.b - t * (H - pad.t - pad.b);
  };
  const path = useMemo(() => {
    let d = "";
    data.forEach((p, i) => {
      if (p.y == null) return;
      d += `${d && data[i - 1]?.y != null ? "L" : "M"}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`;
    });
    return d;
  }, [data, max]); // eslint-disable-line react-hooks/exhaustive-deps
  const area = !invert && path ? `${path}L${x(data.length - 1)},${H - pad.b}L${x(0)},${H - pad.b}Z` : "";
  const ticks = [0, 0.5, 1].map((t) => minV + t * (max - minV));
  const labelEvery = Math.max(1, Math.ceil(data.length / 6));

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  return (
    <Frame data={data} unit={unit} empty={empty}>
      <div className="relative">
        <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none" onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={C.grid} />
              <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill={C.axis}>
                {Math.round(t).toLocaleString()}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            i % labelEvery === 0 ? (
              <text key={d.x} x={x(i)} y={H - 6} textAnchor="middle" fontSize="10" fill={C.axis}>
                {d.x.slice(5)}
              </text>
            ) : null,
          )}
          {area && <path d={area} fill={C.fill} />}
          <path d={path} fill="none" stroke={C.line} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {hover != null && (
            <>
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="#94a3b8" strokeWidth={1} />
              {data[hover].y != null && <circle cx={x(hover)} cy={y(data[hover].y!)} r={4} fill={C.line} stroke="#fff" strokeWidth={2} />}
            </>
          )}
        </svg>
        {hover != null && (
          <div
            className="pointer-events-none absolute top-1 rounded-md border border-violet-100 bg-white px-2 py-1 text-xs shadow-sm"
            style={{ left: `${(x(hover) / W) * 100}%`, transform: hover > data.length / 2 ? "translateX(-110%)" : "translateX(10%)" }}
          >
            <div className="font-semibold tabular-nums text-slate-900">{data[hover].y == null ? "—" : `${data[hover].y!.toLocaleString(undefined, { maximumFractionDigits: 1 })}${unit ?? ""}`}</div>
            <div className="text-slate-500">{data[hover].x}</div>
          </div>
        )}
      </div>
    </Frame>
  );
}

export function BarChart({ data, height = 160, unit, empty }: { data: Point[]; height?: number; unit?: string; empty?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pad = { l: 32, r: 4, t: 8, b: 22 };
  const max = niceMax(Math.max(...data.map((d) => d.y ?? 0), 0));
  const bw = (W - pad.l - pad.r) / Math.max(1, data.length);
  const y = (v: number) => H - pad.b - (v / max) * (H - pad.t - pad.b);
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));
  return (
    <Frame data={data} unit={unit} empty={empty}>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t * max)} y2={y(t * max)} stroke={C.grid} />
              <text x={pad.l - 6} y={y(t * max) + 3} textAnchor="end" fontSize="10" fill={C.axis}>
                {Math.round(t * max)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const v = d.y ?? 0;
            const h = Math.max(0, H - pad.b - y(v));
            const bx = pad.l + i * bw + 1; // 2px surface gap between bars
            const w = Math.max(1, Math.min(bw - 2, 28));
            const off = (bw - 2 - w) / 2;
            return (
              <g key={d.x} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
                {v > 0 && (
                  <path
                    d={`M${bx + off},${H - pad.b} v${-Math.max(0, h - 4)} q0,-4 4,-4 h${w - 8} q4,0 4,4 v${Math.max(0, h - 4)} z`}
                    fill={C.line}
                    opacity={hover == null || hover === i ? 1 : 0.55}
                  />
                )}
                {i % labelEvery === 0 && (
                  <text x={pad.l + i * bw + bw / 2} y={H - 6} textAnchor="middle" fontSize="10" fill={C.axis}>
                    {d.x.length > 5 ? d.x.slice(5) : d.x}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {hover != null && (
          <div
            className="pointer-events-none absolute top-1 rounded-md border border-violet-100 bg-white px-2 py-1 text-xs shadow-sm"
            style={{ left: `${((pad.l + hover * bw + bw / 2) / W) * 100}%`, transform: "translateX(-50%)" }}
          >
            <div className="font-semibold tabular-nums text-slate-900">{(data[hover].y ?? 0).toLocaleString()}{unit ?? ""}</div>
            <div className="text-slate-500">{data[hover].x}</div>
          </div>
        )}
      </div>
    </Frame>
  );
}

/** Ranked horizontal bars with the value as text — for countries, sources, pages. */
export function RankList({ rows, unit, empty }: { rows: { label: string; value: number }[]; unit?: string; empty?: string }) {
  if (!rows.length) return <div className="py-8 text-center text-sm text-slate-400">{empty ?? "No data yet"}</div>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="text-xs" title={`${r.label}: ${r.value.toLocaleString()}${unit ?? ""}`}>
          <div className="mb-0.5 flex justify-between gap-3">
            <span className="truncate text-slate-600">{r.label}</span>
            <span className="tabular-nums font-medium text-slate-800">{r.value.toLocaleString()}{unit ?? ""}</span>
          </div>
          <div className="h-1.5 rounded-full bg-violet-50">
            <div className="h-1.5 rounded-full bg-violet-600" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
