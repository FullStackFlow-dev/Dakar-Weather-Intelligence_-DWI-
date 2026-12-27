"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BarChart, Donut, LineChart } from "./Charts";
import { VigilancePanel } from "./VigilancePanel";
import { WeatherIcon } from "./WeatherIcon";
import type { DashboardData } from "@/lib/types";
import {
  buildDakarVigilanceReportForDay,
  type DakarForecastExtras,
} from "@/lib/vigilance";

const RAIN_DAY_MM = 5;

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

function fmtNum(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(digits).replace(".", ",");
}

export function DashboardInteractiveSection({
  dashboard,
  extras,
}: {
  dashboard: DashboardData;
  extras: DakarForecastExtras | null;
}) {
  const { forecast, alerts } = dashboard;
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  const safeIdx = Math.max(0, Math.min(Math.max(0, forecast.length - 1), selectedDayIndex));
  const selectedDay = forecast[safeIdx] ?? null;
  const selectedExtra = extras?.daily?.[safeIdx] ?? null;
  const mainAlert = alerts[0];

  const vigilanceReport = useMemo(
    () => buildDakarVigilanceReportForDay(dashboard, safeIdx, extras),
    [dashboard, safeIdx, extras],
  );

  const rainyDays = forecast.filter((f) => f.rainMm >= RAIN_DAY_MM).length;
  const rainyPct = forecast.length ? Math.round((rainyDays / forecast.length) * 100) : 0;
  const temps = forecast.map((f) => f.maxC);
  const tMin = temps.length ? Math.floor(Math.min(...temps) - 2) : 18;
  const tMax = temps.length
    ? tMin + Math.ceil((Math.ceil(Math.max(...temps) + 2) - tMin) / 4) * 4
    : 34;
  const rainMax = Math.max(5, Math.ceil(Math.max(0, ...forecast.map((f) => f.rainMm)) / 5) * 5);

  const linePoints = forecast.map((f, idx) => ({
    label: f.label.replace(".", ""),
    value: f.maxC,
    detail: `min ${f.minC} °C${extras?.daily?.[idx]?.longLabel ? ` · ${extras.daily[idx].longLabel}` : ""}`,
  }));

  const barPoints = forecast.map((f, idx) => ({
    label: f.label.replace(".", ""),
    value: f.rainMm,
    detail: extras?.daily?.[idx]?.rainProbPct != null
      ? `probabilité ${Math.round(extras.daily[idx].rainProbPct!)} %`
      : undefined,
  }));

  return (
    <>
      {/* 1. Prévisions – 7 prochains jours (pleine largeur, interactif) */}
      <section className="card" aria-label="Prévisions sur 7 jours">
        <div className="teaser-head fc-head">
          <h2>Prévisions – 7 prochains jours</h2>
          <span className="muted small">Prévisions modèle Open-Meteo · cliquez sur un jour</span>
        </div>

        <ul className="forecast">
          {forecast.map((f, idx) => {
            const active = safeIdx === idx;
            const dayName = idx === 0 ? "Auj." : f.label;
            return (
              <li key={`${f.label}-${idx}`} className={active ? "fc-item-active" : undefined}>
                <button
                  type="button"
                  className={`forecast-btn${active ? " active" : ""}`}
                  aria-pressed={active}
                  onClick={() => setSelectedDayIndex(idx)}
                >
                  <span className={active ? "fc-day-active" : "muted"}>{dayName}</span>
                  <WeatherIcon condition={f.condition} size={30} />
                  <span className="fc-temps">
                    {f.maxC}° <span className="muted">/ {f.minC}°</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {selectedDay && (
          <div className="fc-selected-strip" aria-live="polite">
            <div className="fc-selected-title">
              <strong>
                {safeIdx === 0
                  ? "Aujourd'hui"
                  : selectedExtra?.longLabel ?? selectedDay.label}
              </strong>
              <span className="muted small">
                {selectedExtra?.conditionLabel ?? "Prévision Open-Meteo"}
              </span>
            </div>
            <dl className="fc-selected-metrics">
              <div>
                <dt>Min / Max</dt>
                <dd>{selectedDay.minC}° / {selectedDay.maxC} °C</dd>
              </div>
              <div>
                <dt>Pluie</dt>
                <dd>
                  {fmtNum(selectedDay.rainMm, 1)} mm
                  {selectedExtra?.rainProbPct != null ? ` (${Math.round(selectedExtra.rainProbPct)} %)` : ""}
                </dd>
              </div>
              <div>
                <dt>Vent max</dt>
                <dd>
                  {selectedExtra?.windMaxKmh != null
                    ? `${Math.round(selectedExtra.windMaxKmh)} km/h${selectedExtra.windDirLabel ? ` ${selectedExtra.windDirLabel}` : ""}`
                    : "—"}
                  {selectedExtra?.windGustsMaxKmh != null
                    ? ` · raf. ${Math.round(selectedExtra.windGustsMaxKmh)}`
                    : ""}
                </dd>
              </div>
              <div>
                <dt>UV max</dt>
                <dd>{selectedExtra?.uvMax != null ? fmtNum(selectedExtra.uvMax, 1) : "—"}</dd>
              </div>
              <div>
                <dt>Soleil (Dakar)</dt>
                <dd>
                  {selectedExtra?.sunrise || selectedExtra?.sunset
                    ? `${fmtTimeDakar(selectedExtra.sunrise)} – ${fmtTimeDakar(selectedExtra.sunset)}`
                    : "—"}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </section>

      {/* 2. Vigilance météorologique – Dakar (pleine largeur, grille 3×2 synchronisée au jour sélectionné) */}
      <VigilancePanel report={vigilanceReport} />

      {mainAlert && (
        <article className="card alert-card" aria-label="Alerte principale">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#e58bff" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3L2 20h20L12 3z" />
            <path d="M12 10v5M12 17.5v.5" strokeLinecap="round" />
          </svg>
          <div>
            <h2>{mainAlert.title}</h2>
            <p>{mainAlert.message}</p>
            <Link href="/alertes" className="link">
              Toutes les alertes →
            </Link>
          </div>
        </article>
      )}

      {/* 3. Graphiques existants synchronisés avec le jour sélectionné */}
      <section className="grid-charts">
        <article className="card">
          <h2>Température (7 jours)</h2>
          <LineChart
            points={linePoints}
            min={tMin}
            max={tMax}
            unit="°C"
            selectedIndex={safeIdx}
            onSelectIndex={setSelectedDayIndex}
            sourceLabel="Open-Meteo"
            ariaLabel="Température maximale prévue sur 7 jours"
          />
        </article>
        <article className="card">
          <h2>Précipitations (mm)</h2>
          <BarChart
            points={barPoints}
            max={rainMax}
            unit="mm"
            selectedIndex={safeIdx}
            onSelectIndex={setSelectedDayIndex}
            sourceLabel="Open-Meteo"
            ariaLabel="Précipitations prévues sur 7 jours en millimètres"
          />
        </article>
        <article className="card donut-card">
          <h2>Jours avec pluie</h2>
          <div className="donut-row">
            <Donut
              value={rainyDays}
              total={Math.max(1, forecast.length)}
              ariaLabel={`${rainyDays} jours sur ${forecast.length} avec au moins ${RAIN_DAY_MM} mm de pluie`}
            />
            <div>
              <div className="pct">{rainyPct} %</div>
              <p className="muted small">
                {rainyDays} / {forecast.length} jours avec au moins {RAIN_DAY_MM} mm · Open-Meteo
              </p>
            </div>
          </div>
        </article>
      </section>
    </>
  );
}
