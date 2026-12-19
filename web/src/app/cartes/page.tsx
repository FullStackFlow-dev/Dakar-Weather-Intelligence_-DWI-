import { StatusBadge } from "@/components/Badges";
import { MapView } from "@/components/MapView";
import { PageHeader } from "@/components/PageHeader";

export const metadata = { title: "Cartes – DWI" };

const LAYERS = ["Précipitations", "Température", "Vent", "Qualité de l'air", "Zones d'alerte"];

export default function CartesPage() {
  return (
    <>
      <PageHeader title="Cartes" subtitle="Dakar et sa banlieue" />
      <section className="grid-2" style={{ gridTemplateColumns: "2fr 1fr" }}>
        <MapView large />
        <article className="card">
          <h2>Couches</h2>
          <ul className="stack">
            {LAYERS.map((l) => (
              <li key={l} className="row">
                <span>{l}</span>
                <StatusBadge status="planned" />
              </li>
            ))}
          </ul>
        </article>
      </section>
      <p className="notice">
        Fond de carte OpenStreetMap. Les points de zones (Plateau, Almadies, Yoff, Guédiawaye, Pikine, Rufisque) sont des
        positions approximatives de microclimats prévus : aucune donnée météo n&apos;est encore affichée sur la carte.
      </p>
    </>
  );
}
