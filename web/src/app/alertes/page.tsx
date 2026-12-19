import { LevelBadge } from "@/components/Badges";
import { PageHeader } from "@/components/PageHeader";
import { getDashboard } from "@/lib/api";

export const metadata = { title: "Alertes – DWI" };

const RULES = [
  { name: "Refroidissement nocturne", rule: "≥ 3 nuits consécutives plus froides et baisse cumulée ≥ 1,0 °C" },
  { name: "Vent nocturne en hausse", rule: "Vent final ≥ 1,2 × le vent initial de la série" },
  { name: "Anomalie notable", rule: "|écart| ≥ 1,5 σ par rapport à la normale" },
  { name: "Anomalie forte", rule: "|écart| ≥ 2,5 σ par rapport à la normale" },
];

export default async function AlertesPage() {
  const d = await getDashboard();
  return (
    <>
      <PageHeader title="Alertes" subtitle="Alertes en cours et règles de détection" isDemo={d.isDemo} />
      <section className="stack" aria-label="Alertes en cours">
        {d.alerts.map((a) => (
          <article key={a.id} className="alert-item">
            <div className="row">
              <strong>{a.title}</strong>
              <LevelBadge level={a.level} />
            </div>
            <p>{a.message}</p>
            <span className="muted small">{a.period}</span>
          </article>
        ))}
      </section>
      <section className="card">
        <h2>Règles de détection (valeurs provisoires)</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Règle</th>
              <th>Condition</th>
            </tr>
          </thead>
          <tbody>
            {RULES.map((r) => (
              <tr key={r.name}>
                <td>{r.name}</td>
                <td>{r.rule}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="notice">
        Les envois par Telegram et par e-mail sont prévus (module notifications). Les seuils sont provisoires, non
        officiels, et à calibrer localement.
      </p>
    </>
  );
}
