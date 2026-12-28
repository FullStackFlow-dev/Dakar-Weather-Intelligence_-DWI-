"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { classifyEaqi, type AirQualityPayload } from "@/lib/air-quality";
import { useElementWidth } from "@/lib/useElementWidth";

type AqSeriesKey = "europeanAqi" | "pm25" | "pm10" | "dust";

const AQ_SERIES: { key: AqSeriesKey; label: string; unit: string; color: string; hint: string }[] = [
  { key: "europeanAqi", label: "EAQI", unit: "EAQI", color: "#f97316", hint: "Indice européen agrégé (0–100+)." },
  { key: "pm25", label: "PM2.5", unit: "µg/m³", color: "#ef4444", hint: "Particules fines (< 2,5 µm) pouvant pénétrer profondément dans les poumons." },
  { key: "pm10", label: "PM10", unit: "µg/m³", color: "#eab308", hint: "Particules inhalables (< 10 µm), très sensibles aux épisodes de poussière." },
  { key: "dust", label: "Poussières", unit: "µg/m³", color: "#38bdf8", hint: "Poussières minérales sahariennes / Harmattan modélisées." },
];

function fmtTimeDakar(iso: string | null | undefined): string {
  if (!iso) return "—";
  const match = iso.match(/T(\d{2}:\d{2})/);
  if (match) return match[1];
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("fr-FR", {
    timeZone: "Africa/Dakar",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtDateShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  const datePart = iso.slice(0, 10);
  const parts = datePart.split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : datePart;
}

function fmtNum(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(digits).replace(".", ",");
}

export function AirQualitySection() {
  const [data, setData] = useState<AirQualityPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [seriesKey, setSeriesKey] = useState<AqSeriesKey>("pm25");
  const [showPollutants, setShowPollutants] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [chartWrapRef, chartWrapWidth] = useElementWidth<HTMLDivElement>();

  const load = useCallback(async (force = false) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/air-quality${force ? "?refresh=1" : ""}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      setData((await res.json()) as AirQualityPayload);
    } catch {
      setError("Données de qualité de l'air indisponibles pour le moment.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
    const onUpdated = () => void load(false);
    window.addEventListener("dwi:updated", onUpdated);
    return () => window.removeEventListener("dwi:updated", onUpdated);
  }, [load]);

  const cls = classifyEaqi(data?.current.europeanAqi ?? null);
  const activeSeries = AQ_SERIES.find((s) => s.key === seriesKey) ?? AQ_SERIES[0];

  const chartPoints = useMemo(() => {
    if (!data?.hourly.length) return [];
    const curPrefix = data.observedTime?.slice(0, 13) ?? "";
    const curIdx = curPrefix ? data.hourly.findIndex((h) => h.time.slice(0, 13) === curPrefix) : -1;
    const center = curIdx >= 0 ? curIdx : 24;
    const start = Math.max(0, center - 18);
    const end = Math.min(data.hourly.length, center + 24);
    return data.hourly.slice(start, end).map((h) => ({
      time: h.time,
      isFuture: curPrefix ? h.time.slice(0, 13) > curPrefix : false,
      value: h[seriesKey],
    }));
  }, [data, seriesKey]);

  const validVals = chartPoints.flatMap((p) => (p.value === null ? [] : [p.value]));
  const maxVal = validVals.length ? Math.max(10, Math.ceil(Math.max(...validVals) * 1.15)) : 100;
  const svgW = chartWrapWidth > 0 ? Math.max(260, Math.round(chartWrapWidth)) : 720;
  const svgH = Math.round(Math.max(168, Math.min(220, svgW * 0.25)));
  const tickStep = svgW < 420 ? 12 : svgW < 680 ? 8 : 6;
  const padL = 42;
  const padR = 14;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const xOf = (i: number) => padL + (chartPoints.length <= 1 ? plotW / 2 : (i * plotW) / (chartPoints.length - 1));
  const yOf = (v: number) => padT + plotH - (v / maxVal) * plotH;

  const linePath = chartPoints
    .map((p, i) => (p.value !== null ? `${i === 0 || chartPoints[i - 1].value === null ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(p.value).toFixed(1)}` : ""))
    .filter(Boolean)
    .join(" ");

  const nowIdx = chartPoints.findIndex((p) => p.time.slice(0, 13) === data?.observedTime?.slice(0, 13));
  const hovered = hoveredIdx !== null ? chartPoints[hoveredIdx] : null;
  const gaugePct = data?.current.europeanAqi != null ? Math.min(100, Math.max(2, data.current.europeanAqi)) : 0;

  return (
    <section className="card aq-section" aria-label="Qualité de l'air – Dakar">
      <div className="cmp-head">
        <div>
          <h2>Qualité de l&apos;air – Dakar</h2>
          <p className="muted small">
            Indice européen <strong>EAQI</strong> (Open-Meteo Air Quality API · modèle CAMS — données modélisées, pas des mesures de capteurs locaux).
          </p>
        </div>
        <div className="row">
          {data?.observedTime && (
            <span className="muted small">
              {fmtDateShort(data.observedTime)} · {fmtTimeDakar(data.observedTime)} (Africa/Dakar)
            </span>
          )}
          <button
            type="button"
            className="action-button"
            onClick={() => void load(true)}
            disabled={loading}
          >
            {loading ? "Actualisation…" : "Actualiser"}
          </button>
        </div>
      </div>

      {error && !data && <p className="notice" role="alert">{error}</p>}

      {loading && !data && (
        <p className="muted small">Chargement des données de qualité de l&apos;air pour Dakar…</p>
      )}

      {data && (
        <>
          <div className="aq-grid">
            {/* Main AQI Card */}
            <div className="aq-main-card" style={{ borderLeftColor: cls.color }}>
              <div className="aq-score-row">
                <div className="aq-score" style={{ color: cls.color }}>
                  {data.current.europeanAqi !== null ? Math.round(data.current.europeanAqi) : "—"}
                </div>
                <div>
                  <span className="aq-ref-label muted small">Indice EAQI</span>
                  <div className="aq-level" style={{ color: cls.color }}>{cls.label}</div>
                  {data.current.usAqi !== null && (
                    <span className="muted small" title="Indice américain EPA fourni à titre indicatif">
                      Réf. secondaire US AQI : {Math.round(data.current.usAqi)}
                    </span>
                  )}
                </div>
              </div>

              <div className="aq-scale" aria-label={`Échelle EAQI : ${cls.label}`}>
                <div className="aq-scale-bar" />
                {data.current.europeanAqi !== null && (
                  <span className="aq-scale-marker" style={{ left: `${gaugePct}%`, borderColor: cls.color }} />
                )}
              </div>
              <div className="aq-scale-labels muted">
                <span>0 Bon</span>
                <span>40 Moyen</span>
                <span>60 Mauvais</span>
                <span>100+ Très mauvais</span>
              </div>

              <p className="aq-desc">{cls.description}</p>
              <p className="aq-reco">
                <strong>Recommandation :</strong> {cls.recommendation}
              </p>
            </div>

            {/* Key Pollutant KPIs */}
            <div className="aq-kpis">
              <div className="aq-kpi" title="Particules fines de diamètre inférieur à 2,5 µm">
                <span className="muted small">PM2.5</span>
                <strong>{fmtNum(data.current.pm25, 1)} <small>µg/m³</small></strong>
                <span className="muted small">Particules fines (&lt; 2,5 µm)</span>
              </div>
              <div className="aq-kpi" title="Particules en suspension de diamètre inférieur à 10 µm">
                <span className="muted small">PM10</span>
                <strong>{fmtNum(data.current.pm10, 1)} <small>µg/m³</small></strong>
                <span className="muted small">Particules inhalables (&lt; 10 µm)</span>
              </div>
              <div className="aq-kpi" title="Concentration de poussières désertiques (Harmattan)">
                <span className="muted small">Poussières</span>
                <strong>{fmtNum(data.current.dust, 0)} <small>µg/m³</small></strong>
                <span className="muted small">Aérosols désertiques</span>
              </div>
              <button
                type="button"
                className="aq-kpi aq-kpi-toggle"
                aria-expanded={showPollutants}
                onClick={() => setShowPollutants((v) => !v)}
              >
                <span className="muted small">Autres polluants</span>
                <strong>{showPollutants ? "Masquer" : "Voir détails"}</strong>
                <span className="muted small">O₃ · NO₂ · CO</span>
              </button>
            </div>
          </div>

          {showPollutants && (
            <dl className="aq-pollutants-detail">
              <div title="Ozone troposphérique">
                <dt>Ozone (O₃)</dt>
                <dd>{data.current.ozone !== null ? `${fmtNum(data.current.ozone, 1)} µg/m³` : "Indisponible"}</dd>
              </div>
              <div title="Dioxyde d'azote">
                <dt>Dioxyde d&apos;azote (NO₂)</dt>
                <dd>{data.current.no2 !== null ? `${fmtNum(data.current.no2, 1)} µg/m³` : "Indisponible"}</dd>
              </div>
              <div title="Monoxyde de carbone">
                <dt>Monoxyde de carbone (CO)</dt>
                <dd>{data.current.co !== null ? `${fmtNum(data.current.co, 0)} µg/m³` : "Indisponible"}</dd>
              </div>
              <div>
                <dt>Source &amp; nature</dt>
                <dd>{data.source}</dd>
              </div>
            </dl>
          )}

          {/* Hourly history + short-range forecast evolution chart */}
          {chartPoints.length > 0 && validVals.length > 0 && (
            <div className="aq-chart-box">
              <div className="row">
                <div>
                  <h3 className="cmp-subhead">Évolution horaire — {activeSeries.label} ({activeSeries.unit})</h3>
                  <span className="muted small" aria-live="polite">
                    {hovered
                      ? `${fmtDateShort(hovered.time)} ${fmtTimeDakar(hovered.time)} · ${hovered.value !== null ? `${fmtNum(hovered.value, 1)} ${activeSeries.unit}` : "Indisponible"} (${hovered.isFuture ? "prévision modèle" : "historique modèle"})`
                      : activeSeries.hint}
                  </span>
                </div>
                <div className="cmp-metric-pills" role="tablist" aria-label="Série qualité de l'air">
                  {AQ_SERIES.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      role="tab"
                      aria-selected={seriesKey === s.key}
                      className={`fm-quick-pill${seriesKey === s.key ? " active" : ""}`}
                      onClick={() => setSeriesKey(s.key)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div ref={chartWrapRef} className="aq-chart-canvas">
                <svg
                  width={svgW}
                  height={svgH}
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="chart chart-fluid"
                  role="group"
                  aria-label={`Évolution horaire ${activeSeries.label} à Dakar`}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                {Array.from({ length: 4 }, (_, i) => (maxVal * i) / 3).map((tick) => (
                  <g key={tick}>
                    <line x1={padL} x2={svgW - padR} y1={yOf(tick)} y2={yOf(tick)} className="chart-grid" />
                    <text x={padL - 6} y={yOf(tick) + 3} textAnchor="end" className="chart-tick">
                      {Math.round(tick)}
                    </text>
                  </g>
                ))}

                {nowIdx >= 0 && (
                  <g>
                    <line
                      x1={xOf(nowIdx)}
                      x2={xOf(nowIdx)}
                      y1={padT}
                      y2={padT + plotH}
                      stroke="#19c3ff"
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                    />
                    <text x={xOf(nowIdx)} y={padT - 4} textAnchor="middle" className="aq-now-label">
                      Maintenant
                    </text>
                  </g>
                )}

                <path d={linePath} fill="none" stroke={activeSeries.color} strokeWidth="2.4" strokeLinejoin="round" />

                {chartPoints.map((pt, i) => (
                  <g
                    key={pt.time}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onFocus={() => setHoveredIdx(i)}
                    tabIndex={i % 6 === 0 ? 0 : -1}
                    style={{ cursor: "crosshair" }}
                  >
                    <rect
                      x={xOf(i) - plotW / Math.max(1, chartPoints.length * 2)}
                      y={padT}
                      width={plotW / Math.max(1, chartPoints.length)}
                      height={plotH}
                      fill="transparent"
                    />
                    {hoveredIdx === i && pt.value !== null && (
                      <circle cx={xOf(i)} cy={yOf(pt.value)} r="4.5" fill="#fff" stroke={activeSeries.color} strokeWidth="2" />
                    )}
                    {i % tickStep === 0 && (
                      <text x={xOf(i)} y={svgH - 8} textAnchor="middle" className="chart-tick">
                        {fmtTimeDakar(pt.time)}
                      </text>
                    )}
                  </g>
                ))}
                </svg>
              </div>
            </div>
          )}

          <p className="vig-footnote muted">
            Source : {data.source} · Fuseau horaire : {data.timezone}. Valeurs modélisées à l&apos;échelle régionale — ne remplacent pas les mesures de stations locales de surveillance de l&apos;air (ex. CGQA).
          </p>
        </>
      )}
    </section>
  );
}
