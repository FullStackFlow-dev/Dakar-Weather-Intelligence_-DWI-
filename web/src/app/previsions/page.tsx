import { DataUnavailable } from "@/components/DataUnavailable";
import { LineChart } from "@/components/Charts";
import { PageHeader } from "@/components/PageHeader";
import { WeatherIcon } from "@/components/WeatherIcon";
import { getDashboard } from "@/lib/api";
import { CONDITION_LABEL } from "@/lib/format";

export const metadata = { title: "Prévisions – DWI" };

export default async function PrevisionsPage() {
  const d = await getDashboard();
  if (!d) return <DataUnavailable />;
  return (
    <>
      <PageHeader title="Prévisions" subtitle="24 heures et 7 jours" isDemo={d.isDemo} />
      <section className="card">
        <h2>7 prochains jours</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Jour</th>
              <th>Conditions</th>
              <th>Max</th>
              <th>Min</th>
              <th>Pluie</th>
            </tr>
          </thead>
          <tbody>
            {d.forecast.map((f) => (
              <tr key={f.label}>
                <td>{f.label}</td>
                <td>
                  <span className="row" style={{ justifyContent: "flex-start" }}>
                    <WeatherIcon condition={f.condition} size={24} /> {CONDITION_LABEL[f.condition]}
                  </span>
                </td>
                <td>{f.maxC} °C</td>
                <td>{f.minC} °C</td>
                <td>{f.rainMm} mm</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card">
        <h2>Température prévue sur 24 h</h2>
        <LineChart
          points={d.hourly.map((h) => ({ label: h.hour, value: h.temperatureC }))}
          min={22}
          max={30}
          unit="°C"
          labelEvery={3}
          ariaLabel="Température horaire prévue sur 24 heures"
        />
      </section>
      <p className="notice">
        À venir : comparer chaque prévision à l&apos;observation réelle (heure de collecte et heure de validité conservées
        séparément) pour mesurer la qualité des prévisions.
      </p>
    </>
  );
}
