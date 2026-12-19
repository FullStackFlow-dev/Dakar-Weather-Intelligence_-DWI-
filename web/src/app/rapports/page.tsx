import { StatusBadge } from "@/components/Badges";
import { PageHeader } from "@/components/PageHeader";

export const metadata = { title: "Rapports – DWI" };

const REPORTS = [
  { name: "Synthèse hebdomadaire du confort", detail: "Nuits fraîches, ressenti, anomalies de la semaine" },
  { name: "Qualité des prévisions", detail: "Écart entre prévisions et observations selon l'horizon" },
  { name: "Historique et normales", detail: "Comparaison aux normales sur plusieurs années" },
  { name: "Alertes émises", detail: "Journal des alertes et leur évolution" },
];

export default function RapportsPage() {
  return (
    <>
      <PageHeader title="Rapports" subtitle="Rapports Power BI et exports" />
      <section className="grid-2">
        {REPORTS.map((r) => (
          <article key={r.name} className="card">
            <div className="row">
              <h2>{r.name}</h2>
              <StatusBadge status="planned" />
            </div>
            <p className="muted">{r.detail}</p>
          </article>
        ))}
      </section>
      <p className="notice">
        Ces rapports reposeront sur le modèle en étoile Power BI prévu dans la roadmap. Rien n&apos;est encore généré.
      </p>
    </>
  );
}
