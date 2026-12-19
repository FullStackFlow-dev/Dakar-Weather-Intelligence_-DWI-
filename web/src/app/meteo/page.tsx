import { DataUnavailable } from "@/components/DataUnavailable";
import { LineChart } from "@/components/Charts";
import { PageHeader } from "@/components/PageHeader";
import { WeatherIcon } from "@/components/WeatherIcon";
import { getDashboard } from "@/lib/api";

export const metadata = { title: "Météo actuelle – DWI" };

export default async function MeteoPage() {
  const d = await getDashboard();
  if (!d) return <DataUnavailable />;
  const c = d.current;
  const everyThree = d.hourly.map((h) => ({ label: h.hour, value: h.temperatureC }));
  const wind = d.hourly.map((h) => ({ label: h.hour, value: h.windKmh }));
  return (
    <>
      <PageHeader title="Météo actuelle" subtitle={`${c.location} · ${c.conditionLabel}`} isDemo={d.isDemo} />
      <section className="grid-3">
        <article className="card">
          <div className="row">
            <WeatherIcon condition={c.condition} size={64} title={c.conditionLabel} />
            <div className="temp-big">{Math.round(c.temperatureC)} °C</div>
          </div>
          <p className="muted">Ressenti {Math.round(c.feelsLikeC)} °C</p>
        </article>
        <article className="card">
          <h2>Vent</h2>
          <div className="big-stat">{c.windKmh} km/h</div>
          <p className="muted">Direction : {c.windDirection}</p>
        </article>
        <article className="card">
          <h2>Humidité &amp; pression</h2>
          <div className="big-stat">{c.humidityPct} %</div>
          <p className="muted">Pression : {c.pressureHpa.toLocaleString("fr-FR")} hPa</p>
        </article>
      </section>
      <section className="grid-2">
        <article className="card">
          <h2>Température sur 24 h</h2>
          <LineChart points={everyThree} min={22} max={30} unit="°C" labelEvery={4} ariaLabel="Température horaire sur 24 heures" />
        </article>
        <article className="card">
          <h2>Vent sur 24 h (km/h)</h2>
          <LineChart points={wind} min={10} max={34} unit="" labelEvery={4} color="#19c3ff" ariaLabel="Vitesse du vent horaire sur 24 heures" />
        </article>
      </section>
    </>
  );
}
