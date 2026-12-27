import type { WeatherGlyph } from "@/lib/senegal-forecast";

const CLOUD_PATH = "M7 19a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9.5a4.25 4.25 0 0 1 .5 8.45V19H7z";

export function GlyphIcon({
  glyph,
  size = 28,
  title,
}: {
  glyph: WeatherGlyph;
  size?: number;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={title ?? glyph}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {(glyph === "sunny" || glyph === "partly") && (
        <g stroke="#ffc83d" strokeWidth="1.5">
          <circle
            cx={glyph === "sunny" ? 12 : 15.5}
            cy={glyph === "sunny" ? 12 : 8.2}
            r="3.4"
            fill="#ffc83d"
          />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
            const cx = glyph === "sunny" ? 12 : 15.5;
            const cy = glyph === "sunny" ? 12 : 8.2;
            const rad = (a * Math.PI) / 180;
            return (
              <line
                key={a}
                x1={cx + 5.1 * Math.cos(rad)}
                y1={cy + 5.1 * Math.sin(rad)}
                x2={cx + 6.8 * Math.cos(rad)}
                y2={cy + 6.8 * Math.sin(rad)}
              />
            );
          })}
        </g>
      )}
      {glyph === "clear-night" && (
        <path
          d="M15.8 14.8A6.5 6.5 0 0 1 9.2 5.4a6.6 6.6 0 1 0 9.4 9.4 6.4 6.4 0 0 1-2.8 0z"
          fill="#c7d6f5"
          stroke="#9db6e8"
          strokeWidth="1"
        />
      )}
      {glyph === "partly-night" && (
        <path
          d="M17.6 10.6a4 4 0 0 1-4.1-5.5 4.2 4.2 0 1 0 5.7 5.5 3.9 3.9 0 0 1-1.6 0z"
          fill="#c7d6f5"
          stroke="#9db6e8"
          strokeWidth="0.9"
        />
      )}
      {glyph !== "sunny" && glyph !== "clear-night" && (
        <path
          d={CLOUD_PATH}
          fill={glyph === "storm" || glyph === "rain" ? "#7f93b8" : glyph === "fog" ? "#aebed9" : "#dbe7ff"}
          stroke={glyph === "storm" || glyph === "rain" ? "#5d7099" : "#9db6e8"}
          strokeWidth="1"
          transform={glyph === "partly" || glyph === "partly-night" ? "translate(-1 2)" : undefined}
        />
      )}
      {glyph === "fog" && (
        <g stroke="#cbd5e1" strokeWidth="1.5">
          <line x1="5" y1="20.5" x2="19" y2="20.5" />
          <line x1="7" y1="22.8" x2="17" y2="22.8" />
        </g>
      )}
      {glyph === "rain" && (
        <g stroke="#4aa8ff" strokeWidth="1.6">
          <line x1="9" y1="20.5" x2="8" y2="23" />
          <line x1="13" y1="20.5" x2="12" y2="23" />
          <line x1="17" y1="20.5" x2="16" y2="23" />
        </g>
      )}
      {glyph === "storm" && (
        <path d="M12.5 15l-2.5 4h2.2l-1 3.5 3.8-5h-2.3l1-2.5z" fill="#ffc83d" stroke="#ffc83d" strokeWidth="0.5" />
      )}
    </svg>
  );
}

/** Returns a safe inline SVG markup string for MapLibre HTML city cards (no external data interpolated). */
export function glyphSvgMarkup(glyph: WeatherGlyph): string {
  if (glyph === "sunny") {
    return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke-linecap="round"><circle cx="12" cy="12" r="4.2" fill="#ffc83d" stroke="#ffc83d"/><g stroke="#ffc83d" stroke-width="1.6"><line x1="12" y1="2.8" x2="12" y2="5.1"/><line x1="12" y1="18.9" x2="12" y2="21.2"/><line x1="2.8" y1="12" x2="5.1" y2="12"/><line x1="18.9" y1="12" x2="21.2" y2="12"/><line x1="5.5" y1="5.5" x2="7.1" y2="7.1"/><line x1="16.9" y1="16.9" x2="18.5" y2="18.5"/><line x1="18.5" y1="5.5" x2="16.9" y2="7.1"/><line x1="7.1" y1="16.9" x2="5.5" y2="18.5"/></g></svg>`;
  }
  if (glyph === "partly") {
    return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke-linecap="round"><circle cx="15.5" cy="8.2" r="3.6" fill="#ffc83d" stroke="#ffc83d"/><path d="M6 20a3.8 3.8 0 0 1-.5-7.56A5.2 5.2 0 0 1 15.5 11a4 4 0 0 1 .4 8H6z" fill="#dbe7ff" stroke="#9db6e8" stroke-width="1"/></svg>`;
  }
  if (glyph === "clear-night") {
    return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none"><path d="M15.8 14.8A6.5 6.5 0 0 1 9.2 5.4a6.6 6.6 0 1 0 9.4 9.4 6.4 6.4 0 0 1-2.8 0z" fill="#cbd5e1" stroke="#9db6e8" stroke-width="1"/></svg>`;
  }
  if (glyph === "partly-night") {
    return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none"><path d="M17.6 10.6a4 4 0 0 1-4.1-5.5 4.2 4.2 0 1 0 5.7 5.5 3.9 3.9 0 0 1-1.6 0z" fill="#cbd5e1"/><path d="M6 20a3.8 3.8 0 0 1-.5-7.56A5.2 5.2 0 0 1 15.5 11a4 4 0 0 1 .4 8H6z" fill="#dbe7ff" stroke="#9db6e8" stroke-width="1"/></svg>`;
  }
  if (glyph === "fog") {
    return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke-linecap="round"><path d="M7 16a3.6 3.6 0 0 1-.5-7.2A5 5 0 0 1 16 7.8a3.8 3.8 0 0 1 .4 7.6H7z" fill="#aebed9"/><line x1="5" y1="19" x2="19" y2="19" stroke="#cbd5e1" stroke-width="1.6"/><line x1="7" y1="22" x2="17" y2="22" stroke="#cbd5e1" stroke-width="1.6"/></svg>`;
  }
  if (glyph === "rain") {
    return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke-linecap="round"><path d="M7 17.5a3.8 3.8 0 0 1-.6-7.5A5.3 5.3 0 0 1 16.5 8.5a4 4 0 0 1 .5 8H7z" fill="#8aa2c8"/><g stroke="#38bdf8" stroke-width="1.8"><line x1="9" y1="19.5" x2="8" y2="22.3"/><line x1="13" y1="19.5" x2="12" y2="22.3"/><line x1="17" y1="19.5" x2="16" y2="22.3"/></g></svg>`;
  }
  if (glyph === "storm") {
    return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke-linecap="round"><path d="M7 17a3.8 3.8 0 0 1-.6-7.5A5.3 5.3 0 0 1 16.5 8a4 4 0 0 1 .5 8H7z" fill="#64748b"/><path d="M12.5 14.5l-2.5 4h2.2l-1 3.5 3.8-5h-2.3l1-2.5z" fill="#ffc83d"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="none"><path d="M7 19a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9.5a4.25 4.25 0 0 1 .5 8.45V19H7z" fill="#dbe7ff" stroke="#9db6e8" stroke-width="1"/></svg>`;
}

export function LayerButtonIcon({ layer }: { layer: "temperature" | "weather" | "wind" | "precip" | "sun" | "uv" }) {
  if (layer === "temperature") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" />
      </svg>
    );
  }
  if (layer === "weather") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="15" cy="8" r="3" />
        <path d="M6 19a4 4 0 0 1-.6-7.96A5 5 0 0 1 15 10a3.5 3.5 0 0 1 .5 7H6z" />
      </svg>
    );
  }
  if (layer === "wind") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9.59 4.59A2 2 0 1 1 11 8H2" />
        <path d="M12.59 19.41A2 2 0 1 0 14 16H2" />
        <path d="M17.73 7.73A2.5 2.5 0 1 1 19.5 12H2" />
      </svg>
    );
  }
  if (layer === "precip") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
      </svg>
    );
  }
  if (layer === "sun") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    );
  }
  return (
    <span className="uv-icon-text" aria-hidden="true">
      UV
    </span>
  );
}
