"use client";

import { useState } from "react";

interface Point { label: string; value: number }
interface ChartProps {
  points: Point[]; unit: string; ariaLabel: string; color?: string;
  min?: number; max: number; labelEvery?: number;
}

function InteractiveChart({ points, min = 0, max, unit, color, labelEvery = 1, ariaLabel, bars }: ChartProps & { bars: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const width = 320, height = 150, left = 38, right = 12, top = 14, bottom = 26;
  const plotW = width - left - right, plotH = height - top - bottom;
  const low = bars ? 0 : Math.min(min, ...points.map((p) => p.value));
  const high = Math.max(low + 1, max, ...points.map((p) => p.value));
  const x = (i: number) => bars ? left + (i + .5) * plotW / Math.max(1, points.length)
    : left + (points.length <= 1 ? plotW / 2 : i * plotW / (points.length - 1));
  const y = (v: number) => top + plotH - (v - low) * plotH / (high - low);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join(" ");
  const selected = active === null ? null : points[active];
  return <div className="interactive-chart">
    <svg viewBox={`0 0 ${width} ${height}`} className="chart" role="group" aria-label={ariaLabel}>
      {Array.from({ length: 5 }, (_, i) => low + i * (high - low) / 4).map((v, i) => <g key={i}>
        <line x1={left} x2={width - right} y1={y(v)} y2={y(v)} className="chart-grid" />
        <text x={left - 5} y={y(v) + 3} textAnchor="end" className="chart-tick">{Number(v.toFixed(1))}</text>
      </g>)}
      {!bars && <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />}
      {points.map((p, i) => <g key={p.label + i} tabIndex={0} role="button"
        aria-label={`${p.label} : ${p.value} ${unit}`} onFocus={() => setActive(i)}
        onMouseEnter={() => setActive(i)} onClick={() => setActive(i)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActive(i); } }}>
        {bars ? <rect x={x(i) - plotW / Math.max(1, points.length) * .3} y={y(p.value)}
          width={plotW / Math.max(1, points.length) * .6} height={top + plotH - y(p.value)}
          rx="2" fill={color} opacity={active === null || active === i ? 1 : .55} />
          : <><circle cx={x(i)} cy={y(p.value)} r="9" fill="transparent" />
            <circle cx={x(i)} cy={y(p.value)} r={active === i ? 5 : 3} fill={color} /></>}
        {i % labelEvery === 0 && <text x={x(i)} y={height - 8} textAnchor="middle" className="chart-tick">{p.label}</text>}
      </g>)}
    </svg>
    <p className="chart-detail" aria-live="polite">{selected ? `${selected.label} · ${selected.value} ${unit}` : "Sélectionnez un point pour voir sa valeur."}</p>
  </div>;
}

export function LineChart(props: ChartProps) {
  return <InteractiveChart {...props} color={props.color ?? "#ff9f2e"} bars={false} />;
}
export function BarChart(props: ChartProps) {
  return <InteractiveChart {...props} color={props.color ?? "#2f9bff"} bars />;
}

export function Donut({ value, total, ariaLabel }: { value: number; total: number; ariaLabel: string }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const frac = total === 0 ? 0 : value / total;
  return (
    <svg viewBox="0 0 100 100" className="donut" role="img" aria-label={ariaLabel}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="9" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke="#3f8cff"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={`${c * frac} ${c}`}
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="55" textAnchor="middle" className="donut-text">
        {value} / {total}
      </text>
    </svg>
  );
}
