import Link from "next/link";

export function DataUnavailable() {
  return <section className="card" role="status">
    <h1>Données météo indisponibles</h1>
    <p>Les sources météo (flux DWI, Open-Meteo) ne répondent pas pour le moment. Réessayez dans quelques instants.</p>
    <Link className="link" href="/parametres">Consulter l’état des sources →</Link>
  </section>;
}
