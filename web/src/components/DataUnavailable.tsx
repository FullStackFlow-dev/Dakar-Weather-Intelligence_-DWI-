import Link from "next/link";

export function DataUnavailable() {
  return <section className="card" role="status">
    <h1>Données météo indisponibles</h1>
    <p>Vérifiez l’API DWI, PostgreSQL et la migration, puis actualisez.</p>
    <Link className="link" href="/donnees">Consulter l’état des données →</Link>
  </section>;
}
