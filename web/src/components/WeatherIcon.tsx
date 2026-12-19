import type { ConditionCode } from "@/lib/types";

const CLOUD = "M7 19a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9.5a4.25 4.25 0 0 1 .5 8.45V19H7z";

export function WeatherIcon({
  condition,
  size = 32,
  title,
}: {
  condition: ConditionCode;
  size?: number;
  title?: string;
}) {
  const label = title ?? condition;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={label}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {(condition === "sunny" || condition === "partly") && (
        <g stroke="#ffc83d" strokeWidth="1.5">
          <circle cx={condition === "sunny" ? 12 : 15.5} cy={condition === "sunny" ? 12 : 8} r="3.6" fill="#ffc83d" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
            const cx = condition === "sunny" ? 12 : 15.5;
            const cy = condition === "sunny" ? 12 : 8;
            const r1 = 5.4;
            const r2 = 7;
            const rad = (a * Math.PI) / 180;
            return (
              <line
                key={a}
                x1={cx + r1 * Math.cos(rad)}
                y1={cy + r1 * Math.sin(rad)}
                x2={cx + r2 * Math.cos(rad)}
                y2={cy + r2 * Math.sin(rad)}
              />
            );
          })}
        </g>
      )}
      {condition !== "sunny" && (
        <path
          d={CLOUD}
          fill={condition === "storm" || condition === "rain" ? "#7f93b8" : "#dbe7ff"}
          stroke={condition === "storm" || condition === "rain" ? "#5d7099" : "#9db6e8"}
          strokeWidth="1"
          transform={condition === "partly" ? "translate(-1 2)" : undefined}
        />
      )}
      {condition === "rain" && (
        <g stroke="#4aa8ff" strokeWidth="1.6">
          <line x1="9" y1="20.5" x2="8" y2="23" />
          <line x1="13" y1="20.5" x2="12" y2="23" />
          <line x1="17" y1="20.5" x2="16" y2="23" />
        </g>
      )}
      {condition === "storm" && (
        <path d="M12.5 15l-2.5 4h2.2l-1 3.5 3.8-5h-2.3l1-2.5z" fill="#ffc83d" stroke="#ffc83d" strokeWidth="0.5" />
      )}
    </svg>
  );
}
