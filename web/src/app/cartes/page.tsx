import { MapExplorer } from "@/components/MapExplorer";
import { PageHeader } from "@/components/PageHeader";

export const metadata = { title: "Cartes – DWI" };
export default function CartesPage() {
  return <><PageHeader title="Cartes" subtitle="Dakar et sa banlieue" /><MapExplorer /></>;
}
