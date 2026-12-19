import { DataUnavailable } from "@/components/DataUnavailable";
import Link from "next/link";
import { StatusBadge } from "@/components/Badges";
import { BarChart, Donut, LineChart } from "@/components/Charts";
import { MapView } from "@/components/MapView";
import { PageHeader } from "@/components/PageHeader";
import { WeatherIcon } from "@/components/WeatherIcon";
import { getDashboard } from "@/lib/api";

const RAIN_DAY_MM = 5;

export default async function DashboardPage() {
  const d = await getDashboard();
  if (!d) return <DataUnavailable />;
  const { current, forecast, alerts } = d;
  const mainAlert = alerts[0];
  const rainyDays = forecast.filter((f) => f.rainMm >= RAIN_DAY_MM).length;
  const temps = forecast.map((f) => f.maxC);
  const tMin = Math.floor(Math.min(...temps) - 2);
  // Pas de 2 °C : 4 intervalles de 2 °C couvrent au moins la plage des données (+2 °C de marge).
  const tMax = tMin + Math.ceil((Math.ceil(Math.max(...temps) + 2) - tMin) / 4) * 4;
  const rainMax = Math.max(5, Math.ceil(Math.max(...forecast.map((f) => f.rainMm)) / 5) * 5);

  return (
    <>
      <PageHeader title="Tableau de bord – Dakar" subtitle="Conditions actuelles, prévisions et tendances" isDemo={d.isDemo} />

      <section className="grid-top">
        <article className="card current" aria-label="Conditions actuelles">
          <div className="current-main">
            <WeatherIcon condition={current.condition} size={72} title={current.conditionLabel} />
            <div>
              <div className="temp-big">{Math.round(current.temperatureC)} °C</div>
              <div className="muted">{current.location}</div>
            </div>
          </div>
          <dl className="current-stats">
            <div>
              <dt>Ressenti</dt>
              <dd>{Math.round(current.feelsLikeC)} °C</dd>
            </div>
            <div>
              <dt>Humidité</dt>
              <dd>{current.humidityPct} %</dd>
            </div>
            <div>
              <dt>Vent</dt>
              <dd>
                {current.windKmh} km/h ({current.windDirection})
              </dd>
            </div>
            <div>
              <dt>Pression</dt>
              <dd>{current.pressureHpa.toLocaleString("fr-FR")} hPa</dd>
            </div>
          </dl>
        </article>
        <article className="card map-card" aria-label="Carte">
          <MapView temperatureC={Math.round(current.temperatureC)} />
        </article>
      </section>

      <section className="grid-mid">
        <article className="card" aria-label="Prévisions sur 7 jours">
          <h2>Prévisions – 7 prochains jours</h2>
          <ul className="forecast">
            {forecast.map((f) => (
              <li key={f.label}>
                <span className="muted">{f.label}</span>
                <WeatherIcon condition={f.condition} size={30} />
                <span className="fc-temps">
                  {f.maxC}° <span className="muted">/ {f.minC}°</span>
                </span>
              </li>
            ))}
          </ul>
        </article>
        {mainAlert && (
          <article className="card alert-card" aria-label="Alerte principale">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#e58bff" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3L2 20h20L12 3z" />
              <path d="M12 10v5M12 17.5v.5" strokeLinecap="round" />
            </svg>
            <div>
              <h2>{mainAlert.title}</h2>
              <p>{mainAlert.message}</p>
              <Link href="/alertes" className="link">
                Toutes les alertes →
              </Link>
            </div>
          </article>
        )}
      </section>

      <section className="grid-charts">
        <article className="card">
          <h2>Température (7 jours)</h2>
          <LineChart
            points={forecast.map((f) => ({ label: f.label.replace(".", ""), value: f.maxC }))}
            min={tMin}
            max={tMax}
            unit="°C"
            ariaLabel="Température maximale prévue sur 7 jours"
          />
        </article>
        <article className="card">
          <h2>Précipitations (mm)</h2>
          <BarChart
            points={forecast.map((f) => ({ label: f.label.replace(".", ""), value: f.rainMm }))}
            max={rainMax}
            unit="mm"
            ariaLabel="Précipitations prévues sur 7 jours en millimètres"
          />
        </article>
        <article className="card donut-card">
          <h2>Jours avec pluie</h2>
          <div className="donut-row">
            <Donut value={rainyDays} total={forecast.length} ariaLabel={`${rainyDays} jours sur ${forecast.length} avec au moins ${RAIN_DAY_MM} mm de pluie`} />
            <div>
              <div className="pct">{Math.round((rainyDays / forecast.length) * 100)} %</div>
              <p className="muted small">jours avec au moins {RAIN_DAY_MM} mm</p>
            </div>
          </div>
        </article>
      </section>

      <section className="card comfort-teaser" aria-label="Confort et microclimat">
        <div className="teaser-head">
          <h2>Confort &amp; microclimat</h2>
          <Link href="/analyses" className="link">
            Voir l&apos;analyse →
          </Link>
        </div>
        <ul className="indicator-row">
          {d.comfortIndicators.slice(0, 3).map((i) => (
            <li key={i.code}>
              <div className="ind-top">
                <span>{i.name}</span>
                <StatusBadge status={i.status} />
              </div>
              <div className="ind-value">{i.value}</div>
              <p className="muted small">{i.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-label="Pipeline de données">
        <h2>Pipeline data (end-to-end)</h2>
        <ol className="pipeline">
          {d.pipeline.map((s) => (
            <li key={s.name}>
              <strong>{s.name}</strong>
              <span className="muted small">{s.subtitle}</span>
              <StatusBadge status={s.status} />
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
