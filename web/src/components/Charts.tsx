"use client";

import { useState } from "react";
import { useElementWidth } from "@/lib/useElementWidth";

interface Point { label: string; value: number; detail?: string }
interface ChartProps {
  points: Point[];
  unit: string;
  ariaLabel: string;
  color?: string;
  min?: number;
  max: number;
  labelEvery?: number;
  selectedIndex?: number | null;
  onSelectIndex?: (index: number) => void;
  sourceLabel?: string;
}

function InteractiveChart({
  points,
  min = 0,
  max,
  unit,
  color,
  labelEvery = 1,
  ariaLabel,
  bars,
  selectedIndex,
  onSelectIndex,
  sourceLabel,
}: ChartProps & { bars: boolean }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [chartRef, measuredWidth] = useElementWidth<HTMLDivElement>();
  const active = hovered !== null ? hovered : (selectedIndex ?? null);
  const width = measuredWidth > 0 ? Math.max(250, Math.round(measuredWidth)) : 420;
  const height = Math.round(Math.max(168, Math.min(230, width * 0.38)));
  const left = 40, right = 14, top = 16, bottom = 28;
  const plotW = width - left - right, plotH = height - top - bottom;
  const effectiveLabelEvery =
    width < 320 && points.length > 6 ? Math.max(labelEvery, 2) : labelEvery;
  const low = bars ? 0 : Math.min(min, ...points.map((p) => p.value));
  const high = Math.max(low + 1, max, ...points.map((p) => p.value));
  const x = (i: number) => bars ? left + (i + 0.5) * plotW / Math.max(1, points.length)
    : left + (points.length <= 1 ? plotW / 2 : i * plotW / (points.length - 1));
  const y = (v: number) => top + plotH - (v - low) * plotH / (high - low);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join(" ");
  const selected = active === null ? null : points[active] ?? null;

  const choose = (i: number) => {
    setHovered(i);
    onSelectIndex?.(i);
  };

  return (
    <div ref={chartRef} className="interactive-chart">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="chart chart-fluid"
        role="group"
        aria-label={ariaLabel}
        onMouseLeave={() => setHovered(null)}
      >
        {Array.from({ length: 5 }, (_, i) => low + i * (high - low) / 4).map((v, i) => (
          <g key={i}>
            <line x1={left} x2={width - right} y1={y(v)} y2={y(v)} className="chart-grid" />
            <text x={left - 5} y={y(v) + 3} textAnchor="end" className="chart-tick">{Number(v.toFixed(1))}</text>
          </g>
        ))}
        {!bars && <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />}
        {points.map((p, i) => {
          const isCurrent = active === i || selectedIndex === i;
          const isDimmed = active !== null && active !== i && selectedIndex !== i;
          return (
            <g
              key={p.label + i}
              tabIndex={0}
              role="button"
              aria-label={`${p.label} : ${p.value} ${unit}${sourceLabel ? ` (${sourceLabel})` : ""}`}
              aria-pressed={selectedIndex !== undefined ? selectedIndex === i : undefined}
              onFocus={() => setHovered(i)}
              onBlur={() => setHovered(null)}
              onMouseEnter={() => setHovered(i)}
              onClick={() => choose(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  choose(i);
                }
              }}
              style={{ cursor: "pointer" }}
            >
              {bars ? (
                <rect
                  x={x(i) - plotW / Math.max(1, points.length) * 0.3}
                  y={y(p.value)}
                  width={plotW / Math.max(1, points.length) * 0.6}
                  height={Math.max(2, top + plotH - y(p.value))}
                  rx="2"
                  fill={isCurrent ? "#60b8ff" : color}
                  stroke={selectedIndex === i ? "var(--text)" : "none"}
                  strokeWidth={selectedIndex === i ? 1.4 : 0}
                  opacity={isDimmed ? 0.48 : 1}
                />
              ) : (
                <>
                  <circle cx={x(i)} cy={y(p.value)} r="12" fill="transparent" />
                  {isCurrent && (
                    <circle
                      cx={x(i)}
                      cy={y(p.value)}
                      r="8"
                      fill="none"
                      stroke={color}
                      strokeOpacity="0.45"
                      strokeWidth="2"
                    />
                  )}
                  <circle
                    cx={x(i)}
                    cy={y(p.value)}
                    r={isCurrent ? 5 : 3.5}
                    fill={isCurrent ? "var(--card)" : color}
                    stroke={color}
                    strokeWidth={isCurrent ? 2.2 : 0}
                  />
                </>
              )}
              {i % effectiveLabelEvery === 0 && (
                <text
                  x={x(i)}
                  y={height - 8}
                  textAnchor="middle"
                  className={isCurrent ? "chart-tick chart-tick-active" : "chart-tick"}
                >
                  {p.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <p className="chart-detail" aria-live="polite">
        {selected
          ? `${selected.label} · ${selected.value.toString().replace(".", ",")} ${unit}${selected.detail ? ` — ${selected.detail}` : ""}${sourceLabel ? ` · ${sourceLabel}` : ""}`
          : `Survolez ou cliquez un point pour afficher la valeur.${sourceLabel ? ` · ${sourceLabel}` : ""}`}
      </p>
    </div>
  );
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
