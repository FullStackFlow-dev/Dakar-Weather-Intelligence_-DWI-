import { ReportExplorer } from "@/components/ReportExplorer";
import { PageHeader } from "@/components/PageHeader";
export const metadata = { title: "Rapports – DWI" };
export default function RapportsPage() {
  return <><PageHeader title="Rapports" subtitle="Synthèse des collectes PostgreSQL" />
    <ReportExplorer />
    <p className="notice">Les rapports Power BI et la vérification des prévisions restent à développer.</p>
  </>;
}
