import { PageHeader } from "@/components/PageHeader";

export const metadata = { title: "Paramètres – DWI" };

const API_URL = process.env.NEXT_PUBLIC_DWI_API_URL;

export default function ParametresPage() {
  return (
    <>
      <PageHeader title="Paramètres" subtitle="Lecture seule pour le moment" />
      <section className="grid-2">
        <article className="card">
          <h2>Général</h2>
          <dl className="settings-list">
            <div><dt>Zone</dt><dd>Dakar, Sénégal</dd></div>
            <div><dt>Fuseau horaire</dt><dd>Africa/Dakar (UTC+0)</dd></div>
            <div><dt>Température</dt><dd>°C</dd></div>
            <div><dt>Vent</dt><dd>km/h</dd></div>
            <div><dt>Source des données</dt><dd>{API_URL ? "API DWI" : "Démonstration"}</dd></div>
          </dl>
        </article>
        <article className="card">
          <h2>Seuils de confort (provisoires)</h2>
          <dl className="settings-list">
            <div><dt>Nuits consécutives de refroidissement</dt><dd>3</dd></div>
            <div><dt>Baisse cumulée minimale</dt><dd>1,0 °C</dd></div>
            <div><dt>Hausse du vent nocturne</dt><dd>× 1,2</dd></div>
            <div><dt>Anomalie notable / forte</dt><dd>1,5 σ / 2,5 σ</dd></div>
          </dl>
          <p className="notice" style={{ marginTop: 12 }}>
            Valeurs de app/intelligence/comfort/thresholds.py. Provisoires, non officielles, à calibrer localement.
          </p>
        </article>
      </section>
    </>
  );
}
