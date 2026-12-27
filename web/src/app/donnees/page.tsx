import { HistoryExplorer } from "@/components/HistoryExplorer";
import { PageHeader } from "@/components/PageHeader";

export const metadata = { title: "Données – DWI" };
export default function DonneesPage() {
  return <><PageHeader title="Données" subtitle="Historique des collectes météo (modèle & instantanés)" /><HistoryExplorer /></>;
}
