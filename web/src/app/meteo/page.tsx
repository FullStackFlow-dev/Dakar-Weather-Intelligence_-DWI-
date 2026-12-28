import { DataUnavailable } from "@/components/DataUnavailable";
import { LineChart } from "@/components/Charts";
import { PageHeader } from "@/components/PageHeader";
import { PageRefreshButton } from "@/components/PageRefreshButton";
import { WeatherIcon } from "@/components/WeatherIcon";
import { getDashboard } from "@/lib/api";

export const metadata = { title: "Météo actuelle – DWI" };
export const dynamic = "force-dynamic";

function fmtTimeUtc(iso: string): string {
  return new Date(iso).toLocaleTimeString("fr-FR", {
    timeZone: "Africa/Dakar",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function MeteoPage() {
  const d = await getDashboard();
  if (!d) return <DataUnavailable />;
  const c = d.current;
  const everyThree = d.hourly.map((h) => ({ label: h.hour, value: h.temperatureC }));
  const wind = d.hourly.map((h) => ({ label: h.hour, value: h.windKmh }));

  const tempValues = d.hourly.map((h) => h.temperatureC);
  const tMin = tempValues.length ? Math.floor(Math.min(...tempValues) - 2) : 16;
  const tMax = tempValues.length
    ? tMin + Math.ceil((Math.ceil(Math.max(...tempValues) + 2) - tMin) / 4) * 4
    : 32;

  const windValues = d.hourly.map((h) => h.windKmh);
  const wMin = windValues.length ? Math.max(0, Math.floor((Math.min(...windValues) - 2) / 2) * 2) : 0;
  const wMax = windValues.length
    ? wMin + Math.max(8, Math.ceil((Math.ceil(Math.max(...windValues) + 2) - wMin) / 4) * 4)
    : 36;

  const subtitle =
    `${c.location} · ${c.conditionLabel}` +
    (d.meta?.collectedAt ? ` · relevé ${fmtTimeUtc(d.meta.collectedAt)} UTC` : "");

  return (
    <>
      <PageHeader
        title="Météo actuelle"
        subtitle={subtitle}
        isDemo={d.isDemo}
        actions={<PageRefreshButton pageLabel="Météo actuelle" />}
      />
      <section className="grid-3">
        <article className="card">
          <div className="row">
            <WeatherIcon condition={c.condition} size={64} title={c.conditionLabel} />
            <div className="temp-big">{Math.round(c.temperatureC)} °C</div>
          </div>
          <p className="muted">Ressenti {Math.round(c.feelsLikeC)} °C (modèle Open-Meteo)</p>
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
      {d.meta && d.meta.metarStations.length > 0 && (
        <section className="card" aria-label="Stations METAR réelles">
          <h2>Relevés réels des stations METAR</h2>
          <div className="grid-2">
            {d.meta.metarStations.map((s) => (
              <article key={s.icaoId} className="alert-item" title={s.rawOb ?? undefined}>
                <div className="row">
                  <strong>{s.label}</strong>
                  <span className="muted small">{fmtTimeUtc(s.observedAt)} UTC</span>
                </div>
                <p className="small">
                  {s.temperatureC !== null ? `${s.temperatureC.toFixed(1).replace(".", ",")} °C` : "—"} ·{" "}
                  Humidité {s.humidityPct !== null ? `${s.humidityPct} %` : "—"} ·{" "}
                  Vent {s.windKmh !== null ? `${s.windKmh.toFixed(1).replace(".", ",")} km/h` : "—"}
                  {s.windDirection ? ` (${s.windDirection})` : ""} ·{" "}
                  {s.pressureHpa !== null ? `${s.pressureHpa} hPa` : "—"}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}
      <section className="grid-2">
        <article className="card">
          <h2>Température sur 24 h</h2>
          <LineChart points={everyThree} min={tMin} max={tMax} unit="°C" labelEvery={4} ariaLabel="Température horaire sur 24 heures" />
        </article>
        <article className="card">
          <h2>Vent sur 24 h (km/h)</h2>
          <LineChart points={wind} min={wMin} max={wMax} unit="" labelEvery={4} color="#19c3ff" ariaLabel="Vitesse du vent horaire sur 24 heures" />
        </article>
      </section>
    </>
  );
}
