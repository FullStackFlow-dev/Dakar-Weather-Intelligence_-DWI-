import { DataUnavailable } from "@/components/DataUnavailable";
import { StatusBadge } from "@/components/Badges";
import { PageHeader } from "@/components/PageHeader";
import { getDailyForecast } from "@/lib/analytics";
import { getDashboard } from "@/lib/api";

export const metadata = { title: "Analyses – DWI" };

export default async function AnalysesPage() {
  const [d, daily] = await Promise.all([getDashboard(), getDailyForecast()]);
  if (!d) return <DataUnavailable />;
  const i = d.comfortInsight;
  return (
    <>
      <PageHeader
        title="Weather Comfort & Microclimate Intelligence"
        subtitle="Variations météo qui influencent le confort quotidien des habitants de Dakar"
        isDemo={d.isDemo}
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
      <section className="grid-3" aria-label="Indicateurs de confort">
        {d.comfortIndicators.map((ind) => (
          <article key={ind.code} className="card">
            <div className="row">
              <h2>{ind.name}</h2>
              <StatusBadge status={ind.status} />
            </div>
            <div className="ind-value">{ind.value}</div>
            <p className="muted small">{ind.description}</p>
            <p className="small">{ind.detail}</p>
          </article>
        ))}
      </section>
      <section className="card">
        <h2>Prévisions agrégées pour Dakar</h2>
        <p className="muted">Dernière collecte disponible par date de validité. Les agrégats proviennent de la couche Gold.</p>
        {daily && daily.length ? <div className="table-scroll"><table>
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
