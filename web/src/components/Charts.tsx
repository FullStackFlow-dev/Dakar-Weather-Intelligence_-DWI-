interface Point {
  label: string;
  value: number;
}

const W = 320;
const H = 150;
const PAD = { l: 38, r: 12, t: 14, b: 26 };
const innerW = W - PAD.l - PAD.r;
const innerH = H - PAD.t - PAD.b;

/** Graduations régulières de min à max (count graduations, count >= 2). */
function niceTicks(min: number, max: number, count = 5): number[] {
  const step = (max - min) / (count - 1);
  return Array.from({ length: count }, (_, i) => Math.round((min + step * i) * 100) / 100);
}

export function LineChart({
  points,
  min,
  max,
  unit,
  color = "#ff9f2e",
  labelEvery = 1,
  ariaLabel,
}: {
  points: Point[];
  min: number;
  max: number;
  unit: string;
  color?: string;
  labelEvery?: number;
  ariaLabel: string;
}) {
  const x = (i: number) => PAD.l + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v: number) => PAD.t + innerH - ((v - min) / (max - min)) * innerH;
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${path} L${x(points.length - 1).toFixed(1)},${(PAD.t + innerH).toFixed(1)} L${x(0).toFixed(1)},${(PAD.t + innerH).toFixed(1)} Z`;
  const gid = `g-${color.replace("#", "")}-${points.length}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={ariaLabel}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {niceTicks(min, max).map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="chart-grid" />
          <text x={PAD.l - 6} y={y(t) + 3} textAnchor="end" className="chart-tick">
            {t} {unit}
          </text>
        </g>
      ))}
      <path d={area} fill={`url(#${gid})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={p.label + i}>
          <circle cx={x(i)} cy={y(p.value)} r="3" fill={color}>
            <title>{`${p.label} : ${p.value} ${unit}`}</title>
          </circle>
          {i % labelEvery === 0 && (
            <text x={x(i)} y={H - 8} textAnchor="middle" className="chart-tick">
              {p.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export function BarChart({
  points,
  max,
  unit,
  color = "#2f9bff",
  ariaLabel,
}: {
  points: Point[];
  max: number;
  unit: string;
  color?: string;
  ariaLabel: string;
}) {
  const band = innerW / points.length;
  const barW = band * 0.5;
  const y = (v: number) => PAD.t + innerH - (v / max) * innerH;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={ariaLabel}>
      {niceTicks(0, max, Math.max(2, Math.round(max / 5) + 1)).map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="chart-grid" />
          <text x={PAD.l - 6} y={y(t) + 3} textAnchor="end" className="chart-tick">
            {t}
          </text>
        </g>
      ))}
      {points.map((p, i) => {
        const bx = PAD.l + band * i + (band - barW) / 2;
        return (
          <g key={p.label}>
            <rect x={bx} y={y(p.value)} width={barW} height={PAD.t + innerH - y(p.value)} rx="2" fill={color}>
              <title>{`${p.label} : ${p.value} ${unit}`}</title>
            </rect>
            <text x={bx + barW / 2} y={H - 8} textAnchor="middle" className="chart-tick">
              {p.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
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
