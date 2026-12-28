"use client";

import { useMemo, useState } from "react";
import type { CitySummaryForecast } from "@/lib/senegal-forecast";
import { GlyphIcon } from "./ForecastWeatherIcons";
import { useElementWidth } from "@/lib/useElementWidth";

const COMPARISON_CITY_KEYS = [
  "dakar",
  "thies",
  "saint-louis",
  "mbour",
  "kaolack",
  "diamniadio",
  "touba",
  "tambacounda",
] as const;

type MetricKey =
  | "temp"
  | "feels"
  | "max"
  | "min"
  | "humidity"
  | "wind"
  | "rainMm"
  | "rainProb"
  | "uv";

interface MetricDef {
  key: MetricKey;
  label: string;
  unit: string;
  digits: number;
  getValue: (city: CitySummaryForecast, dayIndex: number) => number | null;
}

const METRICS: MetricDef[] = [
  {
    key: "temp",
    label: "Température",
    unit: "°C",
    digits: 1,
    getValue: (c, idx) => (idx === 0 ? c.current.tempC : (c.daily[idx]?.maxC ?? null)),
  },
  {
    key: "feels",
    label: "Ressenti",
    unit: "°C",
    digits: 1,
    getValue: (c, idx) => (idx === 0 ? c.current.feelsLikeC : null),
  },
  {
    key: "max",
    label: "Max du jour",
    unit: "°C",
    digits: 0,
    getValue: (c, idx) => c.daily[idx]?.maxC ?? null,
  },
  {
    key: "min",
    label: "Min du jour",
    unit: "°C",
    digits: 0,
    getValue: (c, idx) => c.daily[idx]?.minC ?? null,
  },
  {
    key: "humidity",
    label: "Humidité",
    unit: "%",
    digits: 0,
    getValue: (c, idx) => (idx === 0 ? c.current.rhPct : null),
  },
  {
    key: "wind",
    label: "Vent",
    unit: "km/h",
    digits: 0,
    getValue: (c, idx) => (idx === 0 ? c.current.windKmh : (c.daily[idx]?.windMaxKmh ?? null)),
  },
  {
    key: "rainMm",
    label: "Précipitations",
    unit: "mm",
    digits: 1,
    getValue: (c, idx) => c.daily[idx]?.rainMm ?? null,
  },
  {
    key: "rainProb",
    label: "Prob. pluie",
    unit: "%",
    digits: 0,
    getValue: (c, idx) => c.daily[idx]?.rainProbPct ?? null,
  },
  {
    key: "uv",
    label: "Indice UV",
    unit: "UV",
    digits: 1,
    getValue: (c, idx) => c.daily[idx]?.uvMax ?? null,
  },
];

function fmtVal(value: number | null | undefined, unit: string, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const num = value.toFixed(digits).replace(".", ",");
  return unit === "UV" ? `UV ${num}` : `${num} ${unit}`;
}

function fmtDelta(delta: number | null, unit: string, digits = 1): string {
  if (delta === null || !Number.isFinite(delta)) return "—";
  const abs = Math.abs(delta);
  if (abs < 0.05) return "Identique";
  const sign = delta > 0 ? "+" : "−";
  const num = abs.toFixed(digits).replace(".", ",");
  return unit === "UV" ? `${sign}${num} UV` : `${sign}${num} ${unit}`;
}

function deltaToneClass(delta: number | null, metric: MetricKey): string {
  if (delta === null || Math.abs(delta) < 0.05) return "cmp-delta-flat";
  if (metric === "temp" || metric === "feels" || metric === "max" || metric === "min" || metric === "uv") {
    return delta > 0 ? "cmp-delta-warm" : "cmp-delta-cool";
  }
  if (metric === "rainMm" || metric === "rainProb" || metric === "humidity") {
    return delta > 0 ? "cmp-delta-cool" : "cmp-delta-warm";
  }
  return delta > 0 ? "cmp-delta-wind" : "cmp-delta-flat";
}

export function CityComparisonSection({
  cities,
  dayIndex,
  onSelectCityOnMap,
  loading,
}: {
  cities: CitySummaryForecast[];
  dayIndex: number;
  onSelectCityOnMap: (key: string) => void;
  loading: boolean;
}) {
  const [metricKey, setMetricKey] = useState<MetricKey>("temp");
  const [selectedKey, setSelectedKey] = useState<string>("thies");
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [chartCanvasRef, chartCanvasWidth] = useElementWidth<HTMLDivElement>();

  const comparedCities = useMemo(() => {
    const byKey = new Map(cities.map((c) => [c.key, c]));
    return COMPARISON_CITY_KEYS.map((k) => byKey.get(k)).filter(
      (c): c is CitySummaryForecast => Boolean(c),
    );
  }, [cities]);

  const dakar = comparedCities.find((c) => c.key === "dakar") ?? null;
  const activeCity =
    comparedCities.find((c) => c.key === selectedKey) ??
    comparedCities.find((c) => c.key !== "dakar") ??
    dakar;
  const activeMetric = METRICS.find((m) => m.key === metricKey) ?? METRICS[0];
  const dakarRefVal = dakar ? activeMetric.getValue(dakar, dayIndex) : null;

  const isToday = dayIndex === 0;
  const periodLabel = dakar?.daily[dayIndex]?.longLabel ?? (isToday ? "Aujourd'hui" : `J+${dayIndex}`);

  const chartData = useMemo(() => {
    return comparedCities.map((city) => {
      const value = activeMetric.getValue(city, dayIndex);
      const delta = value !== null && dakarRefVal !== null ? value - dakarRefVal : null;
      return { city, value, delta };
    });
  }, [comparedCities, activeMetric, dayIndex, dakarRefVal]);

  const numericValues = chartData.flatMap((d) => (d.value === null ? [] : [d.value]));
  const chartMin = numericValues.length ? Math.min(0, Math.floor(Math.min(...numericValues))) : 0;
  const chartMax = numericValues.length
    ? Math.max(chartMin + 1, Math.ceil(Math.max(...numericValues) * 1.12))
    : 10;

  const svgW = chartCanvasWidth > 0 ? Math.max(320, Math.round(chartCanvasWidth)) : 700;
  const svgH = Math.round(Math.max(215, Math.min(285, svgW * 0.42)));
  const padL = 44;
  const padR = 16;
  const padT = 26;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const yOf = (v: number) => padT + plotH - ((v - chartMin) / Math.max(1, chartMax - chartMin)) * plotH;
  const hoveredRow = hoveredKey ? chartData.find((r) => r.city.key === hoveredKey) : null;

  if (loading && !comparedCities.length) {
    return (
      <section className="card cmp-section" aria-label="Dakar vs autres villes">
        <h2>Dakar vs autres villes</h2>
        <p className="muted small">Chargement des données comparatives Open-Meteo…</p>
      </section>
    );
  }

  if (!comparedCities.length || !dakar) {
    return (
      <section className="card cmp-section" aria-label="Dakar vs autres villes">
        <h2>Dakar vs autres villes</h2>
        <p className="notice">Comparaison momentanément indisponible (données Open-Meteo non reçues).</p>
      </section>
    );
  }

  const dakarDay = dakar.daily[dayIndex] ?? dakar.daily[0];
  const activeDay = activeCity?.daily[dayIndex] ?? activeCity?.daily[0];

  const comparisonRows: { label: string; dakarVal: string; cityVal: string; delta: number | null; unit: string; digits: number; key: MetricKey }[] = [
    {
      key: "temp",
      label: isToday ? "Température actuelle" : "Température max",
      dakarVal: fmtVal(isToday ? dakar.current.tempC : dakarDay?.maxC, "°C", 1),
      cityVal: fmtVal(activeCity ? (isToday ? activeCity.current.tempC : activeDay?.maxC) : null, "°C", 1),
      delta:
        activeCity && (isToday ? activeCity.current.tempC : activeDay?.maxC) != null && (isToday ? dakar.current.tempC : dakarDay?.maxC) != null
          ? ((isToday ? activeCity.current.tempC! : activeDay!.maxC!) - (isToday ? dakar.current.tempC! : dakarDay!.maxC!))
          : null,
      unit: "°C",
      digits: 1,
    },
    {
      key: "feels",
      label: "Température ressentie",
      dakarVal: isToday ? fmtVal(dakar.current.feelsLikeC, "°C", 1) : "Indisponible",
      cityVal: isToday && activeCity ? fmtVal(activeCity.current.feelsLikeC, "°C", 1) : "Indisponible",
      delta:
        isToday && activeCity?.current.feelsLikeC != null && dakar.current.feelsLikeC != null
          ? activeCity.current.feelsLikeC - dakar.current.feelsLikeC
          : null,
      unit: "°C",
      digits: 1,
    },
    {
      key: "max",
      label: "Min / Max du jour",
      dakarVal: `${dakarDay?.minC != null ? Math.round(dakarDay.minC) : "—"}° / ${dakarDay?.maxC != null ? Math.round(dakarDay.maxC) : "—"}°`,
      cityVal: `${activeDay?.minC != null ? Math.round(activeDay.minC) : "—"}° / ${activeDay?.maxC != null ? Math.round(activeDay.maxC) : "—"}°`,
      delta: activeDay?.maxC != null && dakarDay?.maxC != null ? activeDay.maxC - dakarDay.maxC : null,
      unit: "°C",
      digits: 0,
    },
    {
      key: "humidity",
      label: "Humidité relative",
      dakarVal: isToday ? fmtVal(dakar.current.rhPct, "%", 0) : "Indisponible",
      cityVal: isToday && activeCity ? fmtVal(activeCity.current.rhPct, "%", 0) : "Indisponible",
      delta:
        isToday && activeCity?.current.rhPct != null && dakar.current.rhPct != null
          ? activeCity.current.rhPct - dakar.current.rhPct
          : null,
      unit: "%",
      digits: 0,
    },
    {
      key: "wind",
      label: isToday ? "Vent actuel" : "Vent max prévu",
      dakarVal: fmtVal(isToday ? dakar.current.windKmh : dakarDay?.windMaxKmh, "km/h", 0),
      cityVal: fmtVal(activeCity ? (isToday ? activeCity.current.windKmh : activeDay?.windMaxKmh) : null, "km/h", 0),
      delta:
        activeCity && (isToday ? activeCity.current.windKmh : activeDay?.windMaxKmh) != null && (isToday ? dakar.current.windKmh : dakarDay?.windMaxKmh) != null
          ? ((isToday ? activeCity.current.windKmh! : activeDay!.windMaxKmh!) - (isToday ? dakar.current.windKmh! : dakarDay!.windMaxKmh!))
          : null,
      unit: "km/h",
      digits: 0,
    },
    {
      key: "rainMm",
      label: "Précipitations (jour)",
      dakarVal: fmtVal(dakarDay?.rainMm, "mm", 1),
      cityVal: fmtVal(activeDay?.rainMm, "mm", 1),
      delta: activeDay?.rainMm != null && dakarDay?.rainMm != null ? activeDay.rainMm - dakarDay.rainMm : null,
      unit: "mm",
      digits: 1,
    },
    {
      key: "rainProb",
      label: "Probabilité de pluie",
      dakarVal: fmtVal(dakarDay?.rainProbPct, "%", 0),
      cityVal: fmtVal(activeDay?.rainProbPct, "%", 0),
      delta: activeDay?.rainProbPct != null && dakarDay?.rainProbPct != null ? activeDay.rainProbPct - dakarDay.rainProbPct : null,
      unit: "%",
      digits: 0,
    },
    {
      key: "uv",
      label: "Indice UV max",
      dakarVal: fmtVal(dakarDay?.uvMax, "UV", 1),
      cityVal: fmtVal(activeDay?.uvMax, "UV", 1),
      delta: activeDay?.uvMax != null && dakarDay?.uvMax != null ? activeDay.uvMax - dakarDay.uvMax : null,
      unit: "UV",
      digits: 1,
    },
  ];

  return (
    <section className="card cmp-section" aria-label="Dakar vs autres villes">
      <div className="cmp-head">
        <div>
          <h2>Dakar vs autres villes</h2>
          <p className="muted small">
            Dakar comme référence · {periodLabel} · données modèle Open-Meteo (8 villes du Sénégal).
          </p>
        </div>
        <div className="cmp-metric-pills" role="tablist" aria-label="Indicateur comparé">
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={metricKey === m.key}
              className={`fm-quick-pill${metricKey === m.key ? " active" : ""}`}
              onClick={() => setMetricKey(m.key)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* 8 compact city cards (4×2 on desktop) */}
      <div className="cmp-cards-grid">
        {chartData.map(({ city, value, delta }) => {
          const isRef = city.key === "dakar";
          const isSelected = activeCity?.key === city.key;
          const day = city.daily[dayIndex] ?? city.daily[0];
          const tempDelta =
            !isRef &&
            (isToday ? city.current.tempC : day?.maxC) != null &&
            (isToday ? dakar.current.tempC : dakarDay?.maxC) != null
              ? (isToday ? city.current.tempC! : day!.maxC!) - (isToday ? dakar.current.tempC! : dakarDay!.maxC!)
              : null;

          return (
            <button
              key={city.key}
              type="button"
              className={`cmp-city-card${isSelected ? " selected" : ""}${isRef ? " is-ref" : ""}`}
              aria-pressed={isSelected}
              onClick={() => setSelectedKey(city.key)}
            >
              <div className="cmp-card-top">
                <span className="cmp-city-name">
                  {city.name}
                  {isRef && <span className="cmp-ref-tag">Réf.</span>}
                </span>
                <GlyphIcon
                  glyph={isToday ? city.current.glyph : (day?.glyph ?? city.current.glyph)}
                  size={24}
                  title={isToday ? city.current.conditionLabel : (day?.conditionLabel ?? city.current.conditionLabel)}
                />
              </div>

              <div className="cmp-card-val">{fmtVal(value, activeMetric.unit, activeMetric.digits)}</div>

              <div className="cmp-card-meta">
                {isRef ? (
                  <span className="muted small">Ville de référence</span>
                ) : (
                  <span className={`cmp-delta ${deltaToneClass(delta, activeMetric.key)}`}>
                    {fmtDelta(delta, activeMetric.unit, activeMetric.digits)} vs Dakar
                  </span>
                )}
                <span className="muted small">
                  {day?.minC != null ? `${Math.round(day.minC)}°` : "—"} | {day?.maxC != null ? `${Math.round(day.maxC)}°` : "—"}
                  {!isRef && activeMetric.key !== "temp" && tempDelta !== null
                    ? ` (${tempDelta > 0 ? "+" : tempDelta < 0 ? "−" : ""}${Math.abs(tempDelta).toFixed(1).replace(".", ",")}°)`
                    : ""}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive comparative bar chart + selected city detail table */}
      <div className="cmp-lower">
        <div className="cmp-chart-box">
          <div className="row">
            <h3 className="cmp-subhead">Comparatif graphique — {activeMetric.label}</h3>
            <span className="muted small" aria-live="polite">
              {hoveredRow
                ? `${hoveredRow.city.name} : ${fmtVal(hoveredRow.value, activeMetric.unit, activeMetric.digits)}${hoveredRow.city.key !== "dakar" ? ` (${fmtDelta(hoveredRow.delta, activeMetric.unit, activeMetric.digits)})` : " (réf.)"}`
                : "Survolez ou cliquez une barre."}
            </span>
          </div>

          <div ref={chartCanvasRef} className="cmp-chart-canvas">
            {!numericValues.length ? (
              <p className="notice">
                Indicateur « {activeMetric.label} » indisponible pour la date sélectionnée ({periodLabel}).
              </p>
            ) : (
              <svg
                width={svgW}
                height={svgH}
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="chart cmp-svg"
                role="group"
                aria-label={`Comparaison ${activeMetric.label} entre Dakar et 7 villes du Sénégal`}
                onMouseLeave={() => setHoveredKey(null)}
              >
                {Array.from({ length: 5 }, (_, i) => chartMin + ((chartMax - chartMin) * i) / 4).map((tick) => (
                  <g key={tick}>
                    <line x1={padL} x2={svgW - padR} y1={yOf(tick)} y2={yOf(tick)} className="chart-grid" />
                    <text x={padL - 6} y={yOf(tick) + 3} textAnchor="end" className="chart-tick">
                      {Number(tick.toFixed(activeMetric.digits === 0 ? 0 : 1))}
                    </text>
                  </g>
                ))}

                {dakarRefVal !== null && (
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={yOf(dakarRefVal)}
                    y2={yOf(dakarRefVal)}
                    stroke="#19c3ff"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                )}

                {chartData.map((row, idx) => {
                  const slotW = plotW / Math.max(1, chartData.length);
                  const cx = padL + (idx + 0.5) * slotW;
                  const barW = Math.min(48, slotW * 0.56);
                  const isRef = row.city.key === "dakar";
                  const isSelected = activeCity?.key === row.city.key;
                  const valY = row.value !== null ? yOf(row.value) : padT + plotH;
                  const barH = Math.max(2, padT + plotH - valY);
                  const fill = isRef
                    ? "#19c3ff"
                    : isSelected
                      ? "#3f8cff"
                      : row.delta !== null && row.delta > 0 && (metricKey === "temp" || metricKey === "feels" || metricKey === "max" || metricKey === "uv")
                        ? "#f97316"
                        : row.delta !== null && row.delta < 0 && (metricKey === "temp" || metricKey === "feels" || metricKey === "max")
                          ? "#38bdf8"
                          : "#4b6fa8";

                  return (
                    <g
                      key={row.city.key}
                      tabIndex={0}
                      role="button"
                      aria-label={`${row.city.name} : ${fmtVal(row.value, activeMetric.unit, activeMetric.digits)}`}
                      onMouseEnter={() => setHoveredKey(row.city.key)}
                      onFocus={() => setHoveredKey(row.city.key)}
                      onClick={() => setSelectedKey(row.city.key)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedKey(row.city.key);
                        }
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      {row.value !== null && (
                        <>
                          <rect
                            x={cx - barW / 2}
                            y={valY}
                            width={barW}
                            height={barH}
                            rx="5"
                            fill={fill}
                            stroke={isSelected || hoveredKey === row.city.key ? "var(--text)" : "none"}
                            strokeWidth={isSelected || hoveredKey === row.city.key ? 1.5 : 0}
                            opacity={hoveredKey && hoveredKey !== row.city.key && !isRef ? 0.6 : 0.94}
                          />
                          <text x={cx} y={valY - 6} textAnchor="middle" className="cmp-bar-val">
                            {row.value.toFixed(activeMetric.digits).replace(".", ",")}
                          </text>
                        </>
                      )}
                      <text
                        x={cx}
                        y={svgH - 12}
                        textAnchor="middle"
                        className={isSelected || isRef ? "chart-tick chart-tick-active" : "chart-tick"}
                      >
                        {svgW >= 680
                          ? row.city.name
                          : svgW >= 460
                            ? (row.city.name.length > 10 ? `${row.city.name.slice(0, 9)}.` : row.city.name)
                            : row.city.name.slice(0, 5)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </div>

        {activeCity && (
          <div className="cmp-detail-box">
            <div className="row">
              <div>
                <h3 className="cmp-subhead">Dakar vs {activeCity.name}</h3>
                <span className="muted small">
                  {activeCity.key === "dakar"
                    ? dakarDay?.conditionLabel ?? dakar.current.conditionLabel
                    : `${isToday ? activeCity.current.conditionLabel : (activeDay?.conditionLabel ?? "—")}`}
                </span>
              </div>
              <button
                type="button"
                className="action-button"
                onClick={() => onSelectCityOnMap(activeCity.key)}
              >
                Voir sur la carte
              </button>
            </div>

            <div className="table-scroll">
              <table className="table cmp-table">
                <thead>
                  <tr>
                    <th>Indicateur</th>
                    <th>Dakar</th>
                    <th>{activeCity.name}</th>
                    <th>Écart</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.key}>
                      <td>{row.label}</td>
                      <td>{row.dakarVal}</td>
                      <td>{row.cityVal}</td>
                      <td>
                        {activeCity.key === "dakar" ? (
                          <span className="muted">—</span>
                        ) : (
                          <span className={`cmp-delta ${deltaToneClass(row.delta, row.key)}`}>
                            {fmtDelta(row.delta, row.unit, row.digits)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
