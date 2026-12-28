"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CitySummaryForecast,
  DailyForecastItem,
  ForecastMapPayload,
  HourlyForecastPoint,
} from "@/lib/senegal-forecast";
import type { MetarStation } from "@/lib/stations";
import { AirQualitySection } from "./AirQualitySection";
import { CityComparisonSection } from "./CityComparisonSection";
import { GlyphIcon } from "./ForecastWeatherIcons";
import { FORECAST_LAYERS, type ForecastLayerKey } from "./LocationMap";
import { useElementWidth } from "@/lib/useElementWidth";

const LocationMap = dynamic(() => import("./LocationMap"), { ssr: false });

const QUICK_LOCATIONS = [
  "dakar",
  "almadies",
  "yoff",
  "pikine",
  "rufisque",
  "thies",
  "mbour",
  "saint-louis",
  "touba",
  "kaolack",
  "tambacounda",
  "ziguinchor",
];

function fmtTime(iso: string | null | undefined): string {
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

function fmtNum(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(digits).replace(".", ",");
}

function uvRiskLabel(uv: number | null | undefined): string {
  if (uv === null || uv === undefined) return "indisponible";
  if (uv < 3) return "faible";
  if (uv < 6) return "modéré";
  if (uv < 8) return "élevé";
  if (uv < 11) return "très élevé";
  return "extrême";
}

function buildCityDaySummary(city: CitySummaryForecast, day: DailyForecastItem | undefined): string {
  if (!day) return "Prévisions journalières indisponibles pour le moment.";
  const condText = day.conditionLabel.toLowerCase();
  const minText = day.minC !== null ? `${Math.round(day.minC)}` : "—";
  const maxText = day.maxC !== null ? `${Math.round(day.maxC)}` : "—";
  const sunPart =
    day.sunshineHours !== null
      ? ` Une durée d'ensoleillement de ${fmtNum(day.sunshineHours, 1)} heures est prévue.`
      : "";
  const uvPart =
    day.uvMax !== null
      ? ` L'indice UV atteint la valeur ${Math.round(day.uvMax)}, soit un niveau ${uvRiskLabel(day.uvMax)}.`
      : "";
  const rainPart =
    day.rainMm !== null && day.rainProbPct !== null
      ? ` ${fmtNum(day.rainMm, 1)} mm de précipitations sont prévus sur la journée (${Math.round(day.rainProbPct)} %).`
      : "";
  return `À ${city.name}, le temps prévu le ${day.longLabel} : ${condText}. Les températures oscilleront entre ${minText} et ${maxText} °C.${sunPart}${uvPart}${rainPart}`;
}

function LayerLegend({ layer, radarActive }: { layer: ForecastLayerKey; radarActive: boolean }) {
  const radarNote = radarActive ? (
    <span className="muted small">
      Radar RainViewer actif (résolution native jusqu&apos;au zoom 7, lissée au-delà sur Dakar ; fond de carte net jusqu&apos;au zoom 16).
    </span>
  ) : null;

  if (layer === "temperature") {
    return (
      <div className="fm-legend">
        <span className="muted small">Température :</span>
        <span className="fm-legend-item"><span className="fm-legend-dot dot-blue" /><span className="small">&lt; 20 °C</span></span>
        <span className="fm-legend-item"><span className="fm-legend-dot dot-green" /><span className="small">20–24 °C</span></span>
        <span className="fm-legend-item"><span className="fm-legend-dot dot-amber" /><span className="small">25–29 °C</span></span>
        <span className="fm-legend-item"><span className="fm-legend-dot dot-red" /><span className="small">≥ 30 °C</span></span>
        {radarNote}
      </div>
    );
  }
  if (layer === "wind") {
    return (
      <div className="fm-legend">
        <span className="muted small">Vent : flèche directionnelle + vitesse moyenne (km/h) et rafales prévues.</span>
        {radarNote}
      </div>
    );
  }
  if (layer === "precip") {
    return (
      <div className="fm-legend">
        <span className="muted small">Précipitations : cumul journalier (mm) et probabilité (%).</span>
        {radarNote ?? (
          <span className="muted small">Radar RainViewer masqué (bouton radar en haut à droite pour l&apos;afficher).</span>
        )}
      </div>
    );
  }
  if (layer === "sun") {
    return (
      <div className="fm-legend">
        <span className="muted small">Soleil : lever, coucher (UTC+0) et durée totale d&apos;ensoleillement prévue.</span>
        {radarNote}
      </div>
    );
  }
  if (layer === "uv") {
    return (
      <div className="fm-legend">
        <span className="muted small">Indice UV :</span>
        <span className="fm-legend-item"><span className="fm-legend-dot uv-low" /><span className="small">0–2 Faible</span></span>
        <span className="fm-legend-item"><span className="fm-legend-dot uv-mod" /><span className="small">3–5 Modéré</span></span>
        <span className="fm-legend-item"><span className="fm-legend-dot uv-high" /><span className="small">6–7 Élevé</span></span>
        <span className="fm-legend-item"><span className="fm-legend-dot uv-vhigh" /><span className="small">8–10 Très élevé</span></span>
        <span className="fm-legend-item"><span className="fm-legend-dot uv-ext" /><span className="small">11+ Extrême</span></span>
        {radarNote}
      </div>
    );
  }
  return (
    <div className="fm-legend">
      <span className="muted small">Météo : icônes et libellés des conditions prévues pour la date sélectionnée.</span>
      {radarNote}
    </div>
  );
}

function HourlyForecastCurve({
  city,
  dayIndex,
  hourly,
  windMode,
  onWindModeChange,
  loading,
}: {
  city: CitySummaryForecast;
  dayIndex: number;
  hourly: HourlyForecastPoint[];
  windMode: "gusts" | "avg";
  onWindModeChange: (m: "gusts" | "avg") => void;
  loading: boolean;
}) {
  const [scrollRef, containerWidth] = useElementWidth<HTMLDivElement>();
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const startDate = city.daily[dayIndex]?.date ?? city.daily[0]?.date;

  const points = useMemo(() => {
    if (!hourly.length) return [];
    const startIdx = startDate ? hourly.findIndex((h) => h.date >= startDate) : 0;
    const base = startIdx >= 0 ? startIdx : 0;
    // Sample every 3 hours (up to 16 columns = 48 h view matching reference layout).
    const sliced: HourlyForecastPoint[] = [];
    for (let i = base; i < hourly.length && sliced.length < 16; i++) {
      const hh = Number(hourly[i].time.slice(11, 13));
      if (hh % 3 === 0) sliced.push(hourly[i]);
    }
    return sliced.length >= 4 ? sliced : hourly.slice(base, base + 16);
  }, [hourly, startDate]);

  useEffect(() => {
    setActiveIdx(null);
  }, [city.key, dayIndex]);

  if (loading && !points.length) {
    return (
      <section className="card fm-curve-card">
        <p className="muted small">Chargement de la courbe horaire pour {city.name}…</p>
      </section>
    );
  }
  if (!points.length) {
    return (
      <section className="card fm-curve-card">
        <p className="muted small">Courbe horaire indisponible pour cette date.</p>
      </section>
    );
  }

  // Fluid column width: stretches smoothly across the entire card width on Full HD/QHD/4K
  // and falls back to controlled horizontal scrolling on narrow viewports so text stays crisp.
  const minColW = 68;
  const count = points.length;
  const measured = containerWidth > 0 ? containerWidth : count * 88;
  const rawTotalW = Math.max(count * minColW, Math.floor(measured));
  const colW = rawTotalW / count;
  const totalW = rawTotalW;
  const isScrollable = containerWidth > 0 && containerWidth < count * minColW - 2;
  const svgH = totalW >= 1200 ? 124 : 112;
  const badgeR = colW >= 96 ? 16 : 15;

  const temps = points.flatMap((p) => (p.tempC === null ? [] : [p.tempC]));
  const minT = temps.length ? Math.min(...temps) : 18;
  const maxT = temps.length ? Math.max(...temps) : 30;
  const spanT = Math.max(2, maxT - minT);

  const coords = points.map((p, idx) => {
    const x = idx * colW + colW / 2;
    const yTop = badgeR + 10;
    const yBottom = svgH - badgeR - 10;
    const y =
      p.tempC !== null
        ? yBottom - ((p.tempC - minT) / spanT) * (yBottom - yTop)
        : svgH / 2;
    return { x, y, temp: p.tempC };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${svgH} L ${coords[0].x.toFixed(1)} ${svgH} Z`
      : "";

  // Day group spans for header row (e.g. DIMANCHE, 27.12.)
  const daySpans: { date: string; label: string; count: number }[] = [];
  for (const pt of points) {
    const last = daySpans[daySpans.length - 1];
    if (last && last.date === pt.date) {
      last.count += 1;
    } else {
      const dMeta = city.daily.find((d) => d.date === pt.date);
      const dd = pt.date.slice(8, 10);
      const mm = pt.date.slice(5, 7);
      const label = dMeta
        ? `${dMeta.longLabel.split(" ")[0].toUpperCase()}, ${dd}.${mm}.`
        : `${dd}.${mm}.`;
      daySpans.push({ date: pt.date, label, count: 1 });
    }
  }

  const gridCols = { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` };
  const dayCols = {
    gridTemplateColumns: daySpans.map((g) => `minmax(0, ${g.count}fr)`).join(" "),
  };
  const selectedPoint = activeIdx !== null ? points[activeIdx] ?? null : null;
  const selectedWind =
    selectedPoint === null
      ? null
      : windMode === "gusts"
        ? (selectedPoint.windGustsKmh ?? selectedPoint.windKmh)
        : selectedPoint.windKmh;

  return (
    <section className="card fm-curve-card" aria-label={`Évolution horaire à ${city.name}`}>
      <div
        ref={scrollRef}
        className={`fm-curve-scroll${isScrollable ? " is-scrollable" : ""}`}
        onMouseLeave={() => setActiveIdx(null)}
      >
        <div
          className="fm-curve-inner"
          style={{ width: isScrollable ? `${totalW}px` : "100%", minWidth: `${count * minColW}px` }}
        >
          {/* Day headers */}
          <div className="fm-curve-row fm-curve-grid-row" style={dayCols}>
            {daySpans.map((g) => (
              <div key={g.date} className="fm-curve-day-head" title={g.label}>
                {g.label}
              </div>
            ))}
          </div>

          {/* Day/Night weather icons */}
          <div className="fm-curve-row fm-curve-grid-row" style={gridCols}>
            {points.map((pt, idx) => (
              <button
                key={`ic-${pt.time}`}
                type="button"
                className={`fm-curve-cell fm-curve-btn${activeIdx === idx ? " is-active" : ""}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onFocus={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx((cur) => (cur === idx ? null : idx))}
                aria-label={`${pt.time.slice(11, 16)} : ${pt.conditionLabel}${pt.tempC !== null ? `, ${Math.round(pt.tempC)} °C` : ""}`}
                aria-pressed={activeIdx === idx}
              >
                <GlyphIcon glyph={pt.glyph} size={26} title={pt.conditionLabel} />
              </button>
            ))}
          </div>

          {/* Wind direction arrows & speeds (Moyenne / Rafales) */}
          <div className="fm-curve-row fm-curve-grid-row" style={gridCols}>
            {points.map((pt, idx) => {
              const spd = windMode === "gusts" ? (pt.windGustsKmh ?? pt.windKmh) : pt.windKmh;
              return (
                <div
                  key={`wd-${pt.time}`}
                  className={`fm-curve-cell fm-curve-wind${activeIdx === idx ? " is-active" : ""}`}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => setActiveIdx((cur) => (cur === idx ? null : idx))}
                >
                  {typeof pt.windDirDeg === "number" && (
                    <span
                      className="fm-curve-wind-arrow"
                      style={{ transform: `rotate(${pt.windDirDeg}deg)` }}
                      aria-hidden="true"
                    >
                      ↓
                    </span>
                  )}
                  <span>{spd !== null ? `${Math.round(spd)} km/h` : "—"}</span>
                </div>
              );
            })}
          </div>

          {/* Smooth temperature line SVG matching exact container pixels (no oval distortion) */}
          <div className="fm-curve-svg-wrap">
            <svg
              width={totalW}
              height={svgH}
              viewBox={`0 0 ${totalW} ${svgH}`}
              className="fm-curve-svg"
              role="img"
              aria-label={`Courbe de température horaire pour ${city.name}`}
            >
              <defs>
                <linearGradient id={`fm-temp-fill-${city.key}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                </linearGradient>
              </defs>

              {activeIdx !== null && coords[activeIdx] && (
                <rect
                  x={activeIdx * colW}
                  y={0}
                  width={colW}
                  height={svgH}
                  rx="8"
                  className="fm-curve-col-active"
                />
              )}

              {areaPath && (
                <path d={areaPath} fill={`url(#fm-temp-fill-${city.key})`} aria-hidden="true" />
              )}

              <path
                d={linePath}
                fill="none"
                className="fm-curve-line"
                strokeWidth="3"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {coords.map((c, idx) => {
                const isActive = activeIdx === idx;
                return (
                  <g
                    key={`pt-${points[idx].time}`}
                    className="fm-curve-node-group"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => setActiveIdx((cur) => (cur === idx ? null : idx))}
                    role="button"
                    tabIndex={0}
                    aria-label={`${points[idx].time.slice(11, 16)} : ${c.temp !== null ? `${Math.round(c.temp)} °C` : "indisponible"}`}
                    onFocus={() => setActiveIdx(idx)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setActiveIdx((cur) => (cur === idx ? null : idx));
                      }
                    }}
                  >
                    <rect
                      x={idx * colW}
                      y={0}
                      width={colW}
                      height={svgH}
                      fill="transparent"
                    />
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isActive ? badgeR + 2 : badgeR}
                      className={`fm-curve-node${isActive ? " is-active" : ""}`}
                      strokeWidth={isActive ? 2.5 : 2}
                    />
                    <text
                      x={c.x}
                      y={c.y + 4}
                      textAnchor="middle"
                      className="fm-curve-node-text"
                      fontSize={colW >= 96 ? "12" : "11.5"}
                      fontWeight="700"
                    >
                      {c.temp !== null ? `${Math.round(c.temp)}°` : "—"}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Precipitation mm & probability */}
          <div className="fm-curve-row fm-curve-grid-row" style={gridCols}>
            {points.map((pt, idx) => (
              <div
                key={`pr-${pt.time}`}
                className={`fm-curve-cell fm-curve-rain${activeIdx === idx ? " is-active" : ""}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx((cur) => (cur === idx ? null : idx))}
              >
                <span>{pt.precipMm !== null ? `${fmtNum(pt.precipMm, 1)} mm` : "—"}</span>
                <span className="muted">{pt.precipProbPct !== null ? `${Math.round(pt.precipProbPct)} %` : "—"}</span>
              </div>
            ))}
          </div>

          {/* Time labels */}
          <div className="fm-curve-row fm-curve-grid-row" style={gridCols}>
            {points.map((pt, idx) => (
              <div
                key={`tm-${pt.time}`}
                className={`fm-curve-cell fm-curve-time${activeIdx === idx ? " is-active" : ""}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => setActiveIdx((cur) => (cur === idx ? null : idx))}
              >
                {pt.time.slice(11, 16)}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="fm-curve-footer">
        <div className="fm-wind-toggle" role="group" aria-label="Mode d'affichage du vent">
          <button
            type="button"
            className="action-button fm-toggle-btn"
            aria-pressed={windMode === "gusts"}
            onClick={() => onWindModeChange("gusts")}
          >
            Rafales
          </button>
          <button
            type="button"
            className="action-button fm-toggle-btn"
            aria-pressed={windMode === "avg"}
            onClick={() => onWindModeChange("avg")}
          >
            Moyenne
          </button>
        </div>

        <p className="fm-curve-detail muted small" aria-live="polite">
          {selectedPoint
            ? `${selectedPoint.date.slice(8, 10)}/${selectedPoint.date.slice(5, 7)} · ${selectedPoint.time.slice(11, 16)} · ${selectedPoint.conditionLabel} · ${selectedPoint.tempC !== null ? `${Math.round(selectedPoint.tempC)} °C` : "—"} · ${windMode === "gusts" ? "Rafales" : "Vent"} ${selectedWind !== null ? `${Math.round(selectedWind)} km/h` : "—"} · ${selectedPoint.precipMm !== null ? `${fmtNum(selectedPoint.precipMm, 1)} mm` : "—"} (${selectedPoint.precipProbPct !== null ? `${Math.round(selectedPoint.precipProbPct)} %` : "—"})`
            : isScrollable
              ? "Faites défiler horizontalement pour parcourir les 48 h · cliquez ou survolez une heure."
              : "Survolez ou cliquez une colonne horaire pour afficher le détail."}
        </p>
      </div>
    </section>
  );
}

export function MapExplorer() {
  const [payload, setPayload] = useState<ForecastMapPayload | null>(null);
  const [stations, setStations] = useState<MetarStation[]>([]);
  const [selectedKey, setSelectedKey] = useState("dakar");
  const [dayIndex, setDayIndex] = useState(0);
  const [layer, setLayer] = useState<ForecastLayerKey>("temperature");
  const [windMode, setWindMode] = useState<"gusts" | "avg">("gusts");
  const [radarEnabled, setRadarEnabled] = useState(false);
  const [hourlyCache, setHourlyCache] = useState<Record<string, HourlyForecastPoint[]>>({});
  const [hourlyLoading, setHourlyLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [flyToRequest, setFlyToRequest] = useState<{ key: string; lat: number; lon: number; nonce: number } | null>(null);
  const flyNonce = useRef(0);

  const loadPayload = useCallback(async (force = false) => {
    setLoading(true);
    setError("");
    try {
      const [fcRes, stRes] = await Promise.all([
        fetch(`/api/forecast-map${force ? "?refresh=1" : ""}`, { cache: "no-store" }),
        fetch("/api/stations", { cache: "no-store" }).catch(() => null),
      ]);
      if (!fcRes.ok) throw new Error();
      const json = (await fcRes.json()) as ForecastMapPayload;
      setPayload(json);
      if (json.initialHourly?.cityKey && json.initialHourly.hourly.length > 0) {
        setHourlyCache((prev) => ({
          ...prev,
          [json.initialHourly.cityKey]: json.initialHourly.hourly,
        }));
      }
      if (stRes?.ok) {
        setStations(await stRes.json());
      }
    } catch {
      setError("Données de la carte des prévisions indisponibles pour le moment.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayload(false);
    const onUpdated = () => void loadPayload(false);
    window.addEventListener("dwi:updated", onUpdated);
    return () => window.removeEventListener("dwi:updated", onUpdated);
  }, [loadPayload]);

  // Fetch 10-day hourly curve on demand when another city is selected.
  useEffect(() => {
    if (!selectedKey || hourlyCache[selectedKey]) return;
    const controller = new AbortController();
    setHourlyLoading(true);
    fetch(`/api/forecast-map?city=${encodeURIComponent(selectedKey)}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { cityKey: string; hourly: HourlyForecastPoint[] } | null) => {
        if (data?.hourly) {
          setHourlyCache((prev) => ({ ...prev, [data.cityKey]: data.hourly }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setHourlyLoading(false);
      });
    return () => controller.abort();
  }, [selectedKey, hourlyCache]);

  const activeCity = useMemo(() => {
    const list = payload?.cities ?? [];
    if (!list.length) return null;
    return list.find((c) => c.key === selectedKey) ?? list[0];
  }, [payload, selectedKey]);

  const activeDay = activeCity?.daily[dayIndex] ?? activeCity?.daily[0];
  const activeHourly = activeCity ? (hourlyCache[activeCity.key] ?? []) : [];

  const radarTileUrl = useMemo(() => {
    if (!radarEnabled || !payload?.radar?.frames.length) return null;
    const pastFrames = payload.radar.frames.filter((f) => f.kind === "past");
    const frame = pastFrames[pastFrames.length - 1] ?? payload.radar.frames[0];
    return `${payload.radar.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`;
  }, [radarEnabled, payload]);

  const handleSelectCityFromMap = useCallback((key: string) => {
    setSelectedKey(key);
  }, []);

  const handleQuickJump = useCallback(
    (key: string) => {
      setSelectedKey(key);
      const city = payload?.cities.find((c) => c.key === key);
      if (city) {
        flyNonce.current += 1;
        setFlyToRequest({ key: city.key, lat: city.lat, lon: city.lon, nonce: flyNonce.current });
      }
    },
    [payload],
  );

  const handleLayerChange = useCallback((next: ForecastLayerKey) => {
    setLayer(next);
    setRadarEnabled(next === "precip");
  }, []);

  const activeLayerMeta = FORECAST_LAYERS.find((l) => l.key === layer) ?? FORECAST_LAYERS[0];

  return (
    <div className="forecast-map-page">
      {error && (
        <div className="notice" role="alert">
          <span>{error}</span>{" "}
          <button
            type="button"
            className="action-button"
            onClick={() => void loadPayload(true)}
            disabled={loading}
          >
            {loading ? "Chargement…" : "Réessayer"}
          </button>
        </div>
      )}

      {/* 1. Selected city Hero Card (NO "Lieu à l'étranger" search field!) */}
      {activeCity && (
        <section className="card fm-hero" aria-label={`Prévisions pour ${activeCity.name}`}>
          <div className="fm-hero-top">
            <div className="fm-hero-left">
              <div className="fm-hero-icon">
                <GlyphIcon
                  glyph={dayIndex === 0 ? activeCity.current.glyph : (activeDay?.glyph ?? activeCity.current.glyph)}
                  size={68}
                  title={dayIndex === 0 ? activeCity.current.conditionLabel : (activeDay?.conditionLabel ?? activeCity.current.conditionLabel)}
                />
              </div>
              <div>
                <h2 className="fm-hero-city">{activeCity.name}</h2>
                <p className="muted small">
                  {activeCity.region}, {activeCity.country}
                </p>
                <p className="muted small">
                  Heure locale {fmtTime(activeCity.current.time)} (UTC+0)
                </p>
                <div className="fm-hero-temp">
                  {dayIndex === 0 && activeCity.current.tempC !== null
                    ? `${Math.round(activeCity.current.tempC)}°C`
                    : activeDay?.maxC !== null && activeDay?.maxC !== undefined
                      ? `${Math.round(activeDay.maxC)}°C`
                      : "—"}
                </div>
                {dayIndex === 0 && activeCity.current.feelsLikeC !== null && (
                  <p className="muted small">
                    Ressenti {Math.round(activeCity.current.feelsLikeC)} °C · {activeCity.current.conditionLabel}
                  </p>
                )}
                {dayIndex > 0 && activeDay && (
                  <p className="muted small">{activeDay.conditionLabel}</p>
                )}
              </div>
            </div>

            <dl className="fm-hero-stats">
              <div>
                <dt>Min / Max</dt>
                <dd>
                  {activeDay?.minC !== null && activeDay?.minC !== undefined ? `${Math.round(activeDay.minC)}°` : "—"} /{" "}
                  {activeDay?.maxC !== null && activeDay?.maxC !== undefined ? `${Math.round(activeDay.maxC)}°` : "—"}
                </dd>
              </div>
              <div>
                <dt>Lever / Coucher</dt>
                <dd>{fmtTime(activeDay?.sunrise)} / {fmtTime(activeDay?.sunset)}</dd>
              </div>
              <div>
                <dt>Soleil / UV</dt>
                <dd>
                  {activeDay?.sunshineHours !== null && activeDay?.sunshineHours !== undefined
                    ? `${fmtNum(activeDay.sunshineHours, 1)} h`
                    : "—"}{" "}
                  / UV {activeDay?.uvMax !== null && activeDay?.uvMax !== undefined ? Math.round(activeDay.uvMax) : "—"}
                </dd>
              </div>
              <div>
                <dt>Vent / Direction</dt>
                <dd>
                  {dayIndex === 0
                    ? `${activeCity.current.windKmh !== null ? `${Math.round(activeCity.current.windKmh)} km/h` : "—"}${activeCity.current.windDirLabel ? ` ${activeCity.current.windDirLabel}` : ""}`
                    : `${activeDay?.windMaxKmh !== null && activeDay?.windMaxKmh !== undefined ? `${Math.round(activeDay.windMaxKmh)} km/h` : "—"}${activeDay?.windDirLabel ? ` ${activeDay.windDirLabel}` : ""}`}
                </dd>
              </div>
              <div>
                <dt>Précipitations</dt>
                <dd>
                  {activeDay?.rainMm !== null && activeDay?.rainMm !== undefined ? `${fmtNum(activeDay.rainMm, 1)} mm` : "—"} /{" "}
                  {activeDay?.rainProbPct !== null && activeDay?.rainProbPct !== undefined ? `${Math.round(activeDay.rainProbPct)} %` : "—"}
                </dd>
              </div>
              <div>
                <dt>Lune</dt>
                <dd>
                  {payload?.moon.shortLabel ?? "—"} / {payload ? `${payload.moon.illuminationPct} %` : "—"}
                </dd>
              </div>
            </dl>
          </div>

          <p className="fm-hero-summary">{buildCityDaySummary(activeCity, activeDay)}</p>

          {/* 2. Horizontal 10-day forecast strip */}
          <div className="fm-days-strip" role="tablist" aria-label="Sélection du jour">
            {activeCity.daily.map((day, idx) => (
              <button
                key={day.date}
                type="button"
                role="tab"
                aria-selected={dayIndex === idx}
                className={`fm-day-tile${dayIndex === idx ? " active" : ""}`}
                onClick={() => setDayIndex(idx)}
              >
                <span className="fm-day-tile-code">{day.dayShort}</span>
                <GlyphIcon glyph={day.glyph} size={28} title={day.conditionLabel} />
                <span className="fm-day-tile-temp">
                  {day.minC !== null ? `${Math.round(day.minC)}°` : "—"} |{" "}
                  <strong>{day.maxC !== null ? `${Math.round(day.maxC)}°` : "—"}</strong>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3. Hourly temperature curve with weather icons, wind arrows, rain & gusts toggle */}
      {activeCity && (
        <HourlyForecastCurve
          city={activeCity}
          dayIndex={dayIndex}
          hourly={activeHourly}
          windMode={windMode}
          onWindModeChange={setWindMode}
          loading={hourlyLoading}
        />
      )}

      {/* 4. Interactive Forecast Map centered on Dakar + 6 top-right buttons + bottom-right zoom/recenter/3D + bottom date bar */}
      <section className="card fm-map-section" aria-label="Carte des prévisions">
        <div className="fm-map-header">
          <div>
            <h2>Carte des prévisions — {activeLayerMeta.label}</h2>
            <p className="muted small">
              Centrée sur Dakar · zoomez pour découvrir les 16 quartiers et communes, dézoomez pour le Sénégal et l&apos;Afrique.
            </p>
          </div>
          <button
            type="button"
            className="action-button"
            onClick={() => void loadPayload(true)}
            disabled={loading}
          >
            {loading ? "Actualisation…" : "Actualiser"}
          </button>
        </div>

        <div className="fm-map-shell">
          <LocationMap
            cities={payload?.cities ?? []}
            stations={stations}
            layer={layer}
            dayIndex={dayIndex}
            selectedKey={selectedKey}
            radarTileUrl={radarTileUrl}
            showRadarButton={Boolean(payload?.radar?.frames.length)}
            radarEnabled={radarEnabled}
            onToggleRadar={() => setRadarEnabled((v) => !v)}
            onLayerChange={handleLayerChange}
            onSelectCity={handleSelectCityFromMap}
            flyToRequest={flyToRequest}
          />

          {/* Horizontal date selector bar attached directly beneath the map */}
          {activeCity && activeCity.daily.length > 0 && (
            <div className="fm-date-bar" role="tablist" aria-label="Dates des prévisions">
              {activeCity.daily.map((day, idx) => (
                <button
                  key={`bar-${day.date}`}
                  type="button"
                  role="tab"
                  aria-selected={dayIndex === idx}
                  className={`fm-date-tab${dayIndex === idx ? " active" : ""}`}
                  onClick={() => setDayIndex(idx)}
                >
                  {day.dateTab}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="fm-below-map">
          <LayerLegend layer={layer} radarActive={radarEnabled} />
          <div className="fm-quick-cities" aria-label="Accès rapide aux villes du Sénégal">
            {QUICK_LOCATIONS.map((key) => {
              const city = payload?.cities.find((c) => c.key === key);
              if (!city) return null;
              return (
                <button
                  key={city.key}
                  type="button"
                  className={`fm-quick-pill${selectedKey === city.key ? " active" : ""}`}
                  onClick={() => handleQuickJump(city.key)}
                >
                  {city.name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Dakar vs autres villes (8 villes du Sénégal, données Open-Meteo déjà chargées) */}
      <CityComparisonSection
        cities={payload?.cities ?? []}
        dayIndex={dayIndex}
        onSelectCityOnMap={handleQuickJump}
        loading={loading}
      />

      {/* 6. Qualité de l'air – Dakar (Open-Meteo Air Quality API / modèle CAMS) */}
      <AirQualitySection />

      {/* 7. Real physical METAR station observations (clearly separated from Open-Meteo model forecasts) */}
      {stations.length > 0 && (
        <section className="card" aria-label="Observations réelles des stations METAR">
          <h2>Observations réelles (stations aéroportuaires METAR)</h2>
          <div className="grid-2">
            {stations.map((s) => (
              <div key={s.icaoId} className="station-card" title={s.rawOb ?? undefined}>
                <strong>{s.label}</strong>
                <span className="small">
                  {s.temperatureC !== null ? `${fmtNum(s.temperatureC, 1)} °C` : "—"} · Humidité{" "}
                  {s.humidityPct !== null ? `${s.humidityPct} %` : "—"} · Vent{" "}
                  {s.windKmh !== null ? `${fmtNum(s.windKmh, 1)} km/h` : "—"}
                  {s.windDirection ? ` (${s.windDirection})` : ""}
                  {s.pressureHpa !== null ? ` · ${s.pressureHpa} hPa` : ""}
                </span>
                <span className="muted small">
                  Mesuré à {fmtTime(s.observedAt)} UTC
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="notice">
        Prévisions fournies par <strong>Open-Meteo</strong> (16 zones du Grand Dakar, 20 villes du
        Sénégal, pays voisins et Afrique) · radar pluie en direct via <strong>RainViewer</strong> ·
        observations réelles via <strong>METAR</strong> (marqueurs verts GOOY / GOBD).
        {payload?.fetchedAt && <> Dernière collecte : {fmtTime(payload.fetchedAt)} UTC.</>}
      </p>
    </div>
  );
}
