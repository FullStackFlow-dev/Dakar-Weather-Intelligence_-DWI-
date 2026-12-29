import { DataUnavailable } from "@/components/DataUnavailable";
import { StatusBadge } from "@/components/Badges";
import { PageHeader } from "@/components/PageHeader";
import { PageRefreshButton } from "@/components/PageRefreshButton";
import { getDailyForecast } from "@/lib/analytics";
import { getDashboard } from "@/lib/api";
import { getEngineLocations } from "@/lib/dwi-engine";
import type { LocationReading } from "@/lib/locations";
import { EXTERNAL_DWI_API_URL, isTimestampStale } from "@/lib/server-api";
import {
  buildModelMetarComparisons,
  getMetarStations,
  summarizeModelMetarComparisons,
} from "@/lib/stations";

export const metadata = { title: "Analyses – DWI" };
export const dynamic = "force-dynamic";

function formatSigned(value: number | null, unit: string): string {
  if (value === null) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(1).replace(".", ",")} ${unit}`;
}

function formatVal(value: number | null, unit: string, digits = 1): string {
  if (value === null) return "—";
  return `${value.toFixed(digits).replace(".", ",")} ${unit}`;
}

function deltaClass(value: number | null, threshold: number): string {
  if (value === null) return "muted";
  return Math.abs(value) >= threshold ? "delta-warn" : "delta-ok";
}

async function getLocations(): Promise<LocationReading[]> {
  if (EXTERNAL_DWI_API_URL) {
    try {
      const response = await fetch(`${EXTERNAL_DWI_API_URL}/locations`, {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (response.ok) {
        const rows = (await response.json()) as LocationReading[];
        const latestTs = rows.reduce<string | null>(
          (max, r) => (!max || (r.collectedAt && r.collectedAt > max) ? r.collectedAt : max),
          null,
        );
        if (rows.length > 0 && !isTimestampStale(latestTs)) {
          return rows;
        }
      }
    } catch {
      // Repli ci-dessous vers le moteur local temps réel.
    }
  }
  try {
    return await getEngineLocations();
  } catch {
    return [];
  }
}

export default async function AnalysesPage() {
  const [d, daily, readings, stations] = await Promise.all([
    getDashboard(),
    getDailyForecast(),
    getLocations(),
    getMetarStations(),
  ]);
  if (!d) return <DataUnavailable />;
  const i = d.comfortInsight;
  const comparisons = buildModelMetarComparisons(stations, readings);
  const diagnostic = summarizeModelMetarComparisons(stations, comparisons);
  return (
    <>
      <PageHeader
        title="Weather Comfort & Microclimate Intelligence"
        subtitle="Variations météo qui influencent le confort quotidien des habitants de Dakar"
        isDemo={d.isDemo}
        actions={<PageRefreshButton pageLabel="Analyses" />}
      />
      <section className="card insight" aria-label="Analyse générée">
        <h3>{i.title}</h3>
        <p>{i.summary}</p>
        <dl>
          <dt>Impact potentiel</dt>
          <dd>{i.impact}</dd>
          <dt>Recommandation</dt>
          <dd>{i.recommendation}</dd>
        </dl>
      </section>
      <section className="grid-3 comfort-grid" aria-label="Indicateurs de confort">
        {d.comfortIndicators.map((ind) => (
          <article key={ind.code} className="card comfort-card">
            <div className="row">
              <h2>{ind.name}</h2>
              <StatusBadge status={ind.status} />
            </div>
            <div className="ind-value">{ind.value}</div>
            <p className="muted small">{ind.description}</p>
            <p className="small">{ind.detail}</p>
            {ind.metrics && ind.metrics.length > 0 && (
              <dl className="comfort-metrics">
                {ind.metrics.map((m) => (
                  <div key={m.label}>
                    <dt>{m.label}</dt>
                    <dd>{m.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {(ind.method || ind.variables || ind.source || ind.referencePeriod || ind.limits) && (
              <details className="comfort-details">
                <summary>Méthode, source et limites</summary>
                <dl className="comfort-meta-list small">
                  {ind.method && <div><dt>Méthode</dt><dd>{ind.method}</dd></div>}
                  {ind.variables && <div><dt>Variables</dt><dd>{ind.variables}</dd></div>}
                  {ind.source && <div><dt>Source</dt><dd>{ind.source}</dd></div>}
                  {ind.referencePeriod && <div><dt>Période de réf.</dt><dd>{ind.referencePeriod}</dd></div>}
                  {ind.limits && <div><dt>Limites</dt><dd>{ind.limits}</dd></div>}
                </dl>
              </details>
            )}
          </article>
        ))}
      </section>
      <section className="card" aria-label="Comparaison Open-Meteo et METAR">
        <h2>Écart Open-Meteo vs stations réelles (METAR)</h2>
        <p className="muted small">
          Écart calculé en <strong>modèle − observé</strong>. Un signe <strong>+</strong> signifie qu’Open-Meteo surestime la mesure réelle ; <strong>−</strong> qu’il la sous-estime.
        </p>
        {comparisons.length ? (
          <>
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Station réelle</th>
                    <th>Zone Open-Meteo</th>
                    <th>Temp. (modèle / réel)</th>
                    <th>Écart temp.</th>
                    <th>Humidité (modèle / réel)</th>
                    <th>Écart hum.</th>
                    <th>Vent (modèle / réel)</th>
                    <th>Écart vent</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisons.map((row) => (
                    <tr key={row.icaoId} title={row.rawOb ?? undefined}>
                      <td>
                        <strong>{row.stationLabel}</strong>
                        <div className="muted small">
                          Mesuré à {new Date(row.observedAt).toLocaleTimeString("fr-FR", {
                            timeZone: "Africa/Dakar",
                            hour: "2-digit",
                            minute: "2-digit",
                          })} UTC
                        </div>
                      </td>
                      <td>
                        {row.zoneName}
                        <div className="muted small">{row.distanceNote}</div>
                      </td>
                      <td>
                        {formatVal(row.tempModelC, "°C")} / {formatVal(row.tempMetarC, "°C")}
                      </td>
                      <td className={deltaClass(row.tempDeltaC, 1.5)}>
                        <strong>{formatSigned(row.tempDeltaC, "°C")}</strong>
                      </td>
                      <td>
                        {formatVal(row.humidityModelPct, "%", 0)} / {formatVal(row.humidityMetarPct, "%", 0)}
                      </td>
                      <td className={deltaClass(row.humidityDeltaPct, 15)}>
                        <strong>{formatSigned(row.humidityDeltaPct, "%")}</strong>
                      </td>
                      <td>
                        {formatVal(row.windModelKmh, "km/h")} / {formatVal(row.windMetarKmh, "km/h")}
                      </td>
                      <td className={deltaClass(row.windDeltaKmh, 5)}>
                        <strong>{formatSigned(row.windDeltaKmh, "km/h")}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(diagnostic.coastalInlandNote || diagnostic.modelBiasNotes.length > 0) && (
              <div className="alert-item">
                <strong>Lecture automatique des écarts en cours</strong>
                {diagnostic.coastalInlandNote && <p className="small">{diagnostic.coastalInlandNote}</p>}
                {diagnostic.modelBiasNotes.length > 0 && (
                  <p className="muted small">{diagnostic.modelBiasNotes.join(" ")}</p>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="muted">Comparaison indisponible pour le moment (stations METAR ou relevés Open-Meteo non disponibles).</p>
        )}
      </section>
      <section className="card">
        <h2>Prévisions agrégées pour Dakar</h2>
        <p className="muted">Dernière collecte disponible par date de validité. Les agrégats proviennent de la couche Gold.</p>
        {daily && daily.length ? <div className="table-scroll"><table className="table">
          <thead><tr><th>Date</th><th>Min. °C</th><th>Max. °C</th><th>Humidité %</th><th>Vent max. m/s</th><th>Pluie mm</th><th>Heures</th></tr></thead>
          <tbody>{daily.map((r) => <tr key={r.valid_date}>
            <td>{r.valid_date}</td><td>{r.temperature_min_c?.toFixed(1) ?? "—"}</td>
            <td>{r.temperature_max_c?.toFixed(1) ?? "—"}</td><td>{r.humidity_mean_pct?.toFixed(1) ?? "—"}</td>
            <td>{r.wind_max_ms?.toFixed(1) ?? "—"}</td><td>{r.precipitation_sum_mm?.toFixed(1) ?? "—"}</td><td>{r.hourly_points}</td>
          </tr>)}</tbody>
        </table></div> : <p>Aucun agrégat disponible pour le moment.</p>}
      </section>
      <p className="notice">
        Les seuils de détection sont provisoires et à calibrer sur des observations locales : ce ne sont pas des seuils
        officiels de santé ou de sécurité. Les valeurs sont calculées à partir des données disponibles.
      </p>
    </>
  );
}
