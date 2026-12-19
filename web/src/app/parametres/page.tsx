import { PageHeader } from "@/components/PageHeader";
import { LiveControls } from "@/components/LiveControls";

export const metadata = { title: "Paramètres – DWI" };
export default function ParametresPage() {
  return <><PageHeader title="Paramètres" subtitle="Configuration opérationnelle" />
    <section className="card"><h2>État et collecte</h2><LiveControls /></section>
    <section className="card"><h2>Configuration</h2>
      <dl className="settings-list">
        <div><dt>Zone principale</dt><dd>Dakar</dd></div>
        <div><dt>Fuseau</dt><dd>Africa/Dakar</dd></div>
        <div><dt>Source</dt><dd>Open-Meteo</dd></div>
        <div><dt>Stockage</dt><dd>PostgreSQL</dd></div>
        <div><dt>Collecte automatique</dt><dd>10 minutes</dd></div>
      </dl>
    </section>
  </>;
}
