import { MapExplorer } from "@/components/MapExplorer";
import { PageHeader } from "@/components/PageHeader";
import { PageRefreshButton } from "@/components/PageRefreshButton";

export const metadata = { title: "Carte des prévisions – DWI" };
export default function CartesPage() {
  return (
    <>
      <PageHeader
        title="Carte des prévisions"
        subtitle="Dakar, agglomération et villes du Sénégal · prévisions Open-Meteo et observations METAR"
        actions={<PageRefreshButton pageLabel="Carte des prévisions" />}
      />
      <MapExplorer />
    </>
  );
}
