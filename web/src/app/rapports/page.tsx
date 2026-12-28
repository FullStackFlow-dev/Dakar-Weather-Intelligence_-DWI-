import { ReportExplorer } from "@/components/ReportExplorer";
import { PageHeader } from "@/components/PageHeader";
import { PageRefreshButton } from "@/components/PageRefreshButton";
export const metadata = { title: "Rapports – DWI" };
export default function RapportsPage() {
  return <><PageHeader title="Rapports" subtitle="Synthèse des collectes et exports BI" actions={<PageRefreshButton pageLabel="Rapports" />} />
    <ReportExplorer />
    <p className="notice">Les exports CSV (UTF-8, séparateur « ; ») et JSON sont prêts pour Excel et Power BI. La vérification des prévisions (24 h) est disponible dans Prévisions ; un classeur Power BI desktop (.pbix) reste un livrable externe optionnel.</p>
  </>;
}
