import { StatusBadge } from "@/components/Badges";
import { PageHeader } from "@/components/PageHeader";
import { getDashboard } from "@/lib/api";

export const metadata = { title: "Données – DWI" };

const SOURCES = [
  { name: "Open-Meteo – météo", detail: "Observations et prévisions horaires" },
  { name: "Open-Meteo – qualité de l'air", detail: "Polluants et indices" },
  { name: "ANACIM", detail: "Référence locale et source potentielle" },
];

const TABLES = [
  "weather_observation",
  "forecast_snapshot",
  "comfort_climatology",
  "comfort_indicator",
  "comfort_insight",
  "comfort_report",
];

export default async function DonneesPage() {
  const d = await getDashboard();
  return (
    <>
      <PageHeader title="Données" subtitle="Sources, pipeline et tables" isDemo={d.isDemo} />
      <section className="card">
        <h2>Pipeline</h2>
        <ol className="pipeline">
          {d.pipeline.map((s) => (
            <li key={s.name}>
              <strong>{s.name}</strong>
              <span className="muted small">{s.subtitle}</span>
              <StatusBadge status={s.status} />
            </li>
          ))}
        </ol>
      </section>
      <section className="grid-2">
        <article className="card">
          <h2>Sources</h2>
          <ul className="stack">
            {SOURCES.map((s) => (
              <li key={s.name} className="row">
                <span>
                  <strong>{s.name}</strong>
                  <br />
                  <span className="muted small">{s.detail}</span>
                </span>
                <StatusBadge status="planned" />
              </li>
            ))}
          </ul>
        </article>
        <article className="card">
          <h2>Tables PostgreSQL prévues</h2>
          <ul className="stack">
            {TABLES.map((t) => (
              <li key={t} className="row">
                <code>{t}</code>
                <StatusBadge status="planned" />
              </li>
            ))}
          </ul>
        </article>
      </section>
    </>
  );
}
