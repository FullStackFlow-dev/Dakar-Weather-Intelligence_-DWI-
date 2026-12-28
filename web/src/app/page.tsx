import { DataUnavailable } from "@/components/DataUnavailable";
import Link from "next/link";
import { StatusBadge } from "@/components/Badges";
import { DashboardInteractiveSection } from "@/components/DashboardInteractiveSection";
import { MapView } from "@/components/MapView";
import { PageHeader } from "@/components/PageHeader";
import { PageRefreshButton } from "@/components/PageRefreshButton";
import { WeatherIcon } from "@/components/WeatherIcon";
import { getDashboard } from "@/lib/api";
import { getForecastMapPayload } from "@/lib/senegal-forecast";
import type { DakarForecastExtras } from "@/lib/vigilance";

export const dynamic = "force-dynamic";

function fmtTimeUtc(iso: string): string {
  return new Date(iso).toLocaleTimeString("fr-FR", {
    timeZone: "Africa/Dakar",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtSigned(value: number | null, unit: string, digits = 1): string {
  if (value === null) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(digits).replace(".", ",")} ${unit}`;
}

function sourceLabel(source: "github-feed" | "open-meteo-fallback" | "external-api" | null | undefined): string {
  if (source === "github-feed") return "Flux public DWI (Open-Meteo)";
  if (source === "open-meteo-fallback") return "Open-Meteo en direct";
  if (source === "external-api") return "API DWI externe";
  return "Source météo";
}

export default async function DashboardPage() {
  const [d, forecastMap] = await Promise.all([
    getDashboard(),
    getForecastMapPayload(false).catch(() => null),
  ]);
  if (!d) return <DataUnavailable />;
  const { current, meta } = d;
  const dakarForecast = forecastMap?.cities.find((c) => c.key === "dakar") ?? null;
  const dakarToday = dakarForecast?.daily[0] ?? null;
  const curHourPrefix = dakarForecast?.current.time?.slice(0, 13) ?? null;
  const currentUv =
    forecastMap?.initialHourly.cityKey === "dakar" && curHourPrefix
      ? (forecastMap.initialHourly.hourly.find((h) => h.time.slice(0, 13) === curHourPrefix)?.uv ?? null)
      : null;
  const dakarExtras: DakarForecastExtras | null = dakarForecast
    ? {
        uvMax: dakarToday?.uvMax ?? null,
        currentUv,
        rainProbPct: dakarToday?.rainProbPct ?? null,
        rainMm: dakarToday?.rainMm ?? null,
        windGustsKmh: dakarForecast.current.windGustsKmh ?? null,
        windGustsMaxKmh: dakarToday?.windGustsMaxKmh ?? null,
        windMaxKmh: dakarToday?.windMaxKmh ?? null,
        minC: dakarToday?.minC ?? null,
        maxC: dakarToday?.maxC ?? null,
        fetchedAt: forecastMap?.fetchedAt ?? null,
        daily: dakarForecast.daily.slice(0, 7).map((item) => ({
          date: item.date,
          longLabel: item.longLabel,
          conditionLabel: item.conditionLabel,
          sunrise: item.sunrise,
          sunset: item.sunset,
          sunshineHours: item.sunshineHours,
          uvMax: item.uvMax,
          rainMm: item.rainMm,
          rainProbPct: item.rainProbPct,
          windMaxKmh: item.windMaxKmh,
          windGustsMaxKmh: item.windGustsMaxKmh,
          windDirLabel: item.windDirLabel,
          minC: item.minC,
          maxC: item.maxC,
        })),
      }
    : null;

  const subtitle = meta
    ? `${sourceLabel(meta.source)} · relevé ${fmtTimeUtc(meta.collectedAt)}` +
      (meta.metarLastObservedAt ? ` · METAR ${fmtTimeUtc(meta.metarLastObservedAt)}` : "") +
      " (Africa/Dakar)"
    : "Conditions actuelles, prévisions et tendances";

  return (
    <>
      <PageHeader
        title="Tableau de bord – Dakar"
        subtitle={subtitle}
        isDemo={d.isDemo}
        actions={<PageRefreshButton pageLabel="Tableau de bord" />}
      />

      <section className="grid-top">
        <article className="card current" aria-label="Conditions actuelles">
          <div className="current-main">
            <WeatherIcon condition={current.condition} size={72} title={current.conditionLabel} />
            <div>
              <div className="temp-big">{Math.round(current.temperatureC)} °C</div>
              <div className="muted">{current.location} (modèle Open-Meteo)</div>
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

      {meta && meta.metarStations.length > 0 && (
        <section className="card" aria-label="Observations réelles METAR">
          <div className="teaser-head">
            <h2>Observations réelles (stations METAR)</h2>
            <Link href="/analyses" className="link">
              Comparer modèle vs réel →
            </Link>
          </div>
          <div className="grid-2">
            {meta.metarStations.map((station) => {
              const cmp = meta.modelVsMetar.find((c) => c.icaoId === station.icaoId);
              return (
                <article key={station.icaoId} className="alert-item" title={station.rawOb ?? undefined}>
                  <div className="row">
                    <strong>{station.label}</strong>
                    <span className="muted small">{fmtTimeUtc(station.observedAt)} UTC</span>
                  </div>
                  <dl className="settings-list small">
                    <div>
                      <dt>Température mesurée</dt>
                      <dd>
                        {station.temperatureC !== null ? `${station.temperatureC.toFixed(1).replace(".", ",")} °C` : "—"}
                        {cmp && cmp.tempDeltaC !== null && (
                          <span className={Math.abs(cmp.tempDeltaC) >= 1.5 ? "delta-warn" : "delta-ok"}>
                            {" "}({fmtSigned(cmp.tempDeltaC, "°C")} modèle)
                          </span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Humidité mesurée</dt>
                      <dd>
                        {station.humidityPct !== null ? `${station.humidityPct} %` : "—"}
                        {cmp && cmp.humidityDeltaPct !== null && (
                          <span className={Math.abs(cmp.humidityDeltaPct) >= 15 ? "delta-warn" : "delta-ok"}>
                            {" "}({fmtSigned(cmp.humidityDeltaPct, "%", 0)} modèle)
                          </span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Vent / Pression</dt>
                      <dd>
                        {station.windKmh != null ? `${station.windKmh.toFixed(1).replace(".", ",")} km/h` : "—"}
                        {station.windDirection ? ` (${station.windDirection})` : ""}
                        {station.windGustKmh != null ? ` · raf. ${station.windGustKmh.toFixed(0)} km/h` : ""}
                        {station.pressureHpa != null ? ` · ${station.pressureHpa} hPa` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt>Point de rosée / Visibilité</dt>
                      <dd>
                        {station.dewPointC != null ? `${station.dewPointC.toFixed(1).replace(".", ",")} °C` : "—"}
                        {" · "}
                        {station.visibilityLabel ?? "—"}
                        {station.observedWeather ? ` · ${station.observedWeather}` : ""}
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <DashboardInteractiveSection dashboard={d} extras={dakarExtras} />

      <section className="card comfort-teaser" aria-label="Confort et microclimat">
        <div className="teaser-head">
          <h2>Confort &amp; microclimat</h2>
          <Link href="/analyses" className="link">
            Voir l&apos;analyse →
          </Link>
        </div>
        <p className="muted small">{d.comfortInsight.summary}</p>
        <ul className="indicator-row">
          {d.comfortIndicators.slice(0, 3).map((i) => (
            <li key={i.code}>
              <div className="ind-top">
                <span>{i.name}</span>
                <StatusBadge status={i.status} />
              </div>
              <div className="ind-value">{i.value}</div>
              <p className="muted small">{i.detail}</p>
              {(i.source || i.referencePeriod) && (
                <p className="ind-meta muted small">
                  {i.source ? `Source : ${i.source}` : ""}
                  {i.source && i.referencePeriod ? " · " : ""}
                  {i.referencePeriod ? `Réf. : ${i.referencePeriod}` : ""}
                </p>
              )}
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
