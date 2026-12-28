import { DataUnavailable } from "@/components/DataUnavailable";
import { LineChart } from "@/components/Charts";
import { PageHeader } from "@/components/PageHeader";
import { PageRefreshButton } from "@/components/PageRefreshButton";
import { WeatherIcon } from "@/components/WeatherIcon";
import { getDashboard } from "@/lib/api";
import { getForecastVerification } from "@/lib/dwi-engine";
import { CONDITION_LABEL } from "@/lib/format";
import { getMetarStationHistory } from "@/lib/stations";

export const metadata = { title: "Prévisions – DWI" };
export const dynamic = "force-dynamic";

function fmtSigned(value: number | null, unit: string): string {
  if (value === null) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(1).replace(".", ",")} ${unit}`;
}

function fmtVal(value: number | null, unit: string, digits = 1): string {
  if (value === null) return "—";
  return `${value.toFixed(digits).replace(".", ",")} ${unit}`;
}

function fmtUtc(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", {
    timeZone: "Africa/Dakar",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildVerificationComment(v: {
  sampleCount: number;
  trueForecastCount: number;
  tempMaeC: number | null;
  tempBiasC: number | null;
  humidityBiasPct: number | null;
  windMaeKmh: number | null;
}): string {
  if (!v.sampleCount || v.tempMaeC === null) {
    return "Données insuffisantes pour qualifier l’écart sur 24 h.";
  }
  const quality =
    v.tempMaeC < 1.0
      ? "Écart thermique très faible"
      : v.tempMaeC < 2.0
        ? "Écart thermique modéré"
        : "Écart thermique marqué";
  const biasNote =
    v.tempBiasC === null || Math.abs(v.tempBiasC) < 0.3
      ? "sans biais marqué"
      : v.tempBiasC > 0
        ? `modèle en moyenne trop chaud de ${fmtVal(Math.abs(v.tempBiasC), "°C")}`
        : `modèle en moyenne trop frais de ${fmtVal(Math.abs(v.tempBiasC), "°C")}`;
  const humNote =
    v.humidityBiasPct !== null && Math.abs(v.humidityBiasPct) >= 10
      ? ` Humidité ${v.humidityBiasPct > 0 ? "surestimée" : "sous-estimée"} de ${fmtVal(Math.abs(v.humidityBiasPct), "%", 0)} en moyenne.`
      : "";
  const windNote =
    v.windMaeKmh !== null
      ? ` Écart moyen de vent : ${fmtVal(v.windMaeKmh, "km/h")}.`
      : "";
  const basis =
    v.trueForecastCount === 0
      ? " Comparaison effectuée sur la série horaire modèle la plus récente (aucune archive antérieure en mémoire pour ces heures)."
      : ` Calculé avec ${v.trueForecastCount} vraie(s) prévision(s) archivée(s) sur ${v.sampleCount} h.`;
  return `${quality} (${fmtVal(v.tempMaeC, "°C")}), ${biasNote}.${humNote}${windNote}${basis}`;
}

export default async function PrevisionsPage() {
  const [d, observations] = await Promise.all([getDashboard(), getMetarStationHistory(24)]);
  if (!d) return <DataUnavailable />;
  const verifications = await getForecastVerification(observations).catch(() => []);
  const hourlyTemps = d.hourly.map((h) => h.temperatureC);
  const hMin = hourlyTemps.length ? Math.floor(Math.min(...hourlyTemps) - 2) : 20;
  const hMax = hourlyTemps.length
    ? hMin + Math.ceil((Math.ceil(Math.max(...hourlyTemps) + 2) - hMin) / 4) * 4
    : 32;

  return (
    <>
      <PageHeader
        title="Prévisions"
        subtitle="24 heures, 7 jours et vérification face aux observations"
        isDemo={d.isDemo}
        actions={<PageRefreshButton pageLabel="Prévisions" />}
      />
      <section className="card">
        <h2>7 prochains jours</h2>
        <div className="table-scroll">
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
              {d.forecast.map((f, idx) => (
                <tr key={`${f.label}-${idx}`}>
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
        </div>
      </section>
      <section className="card">
        <h2>Température prévue sur 24 h</h2>
        <LineChart
          points={d.hourly.map((h) => ({ label: h.hour, value: h.temperatureC }))}
          min={hMin}
          max={hMax}
          unit="°C"
          labelEvery={3}
          ariaLabel="Température horaire prévue sur 24 heures"
        />
      </section>
      <section className="card" aria-label="Vérification des prévisions">
        <h2>Vérification des prévisions (24 dernières heures)</h2>
        <p className="muted small">
          Chaque heure de <strong>validité</strong> est comparée à l’observation réelle <strong>METAR</strong> (GOOY / GOBD),
          en conservant séparément l’<strong>heure de collecte</strong> de l’instantané modèle.
          Erreur calculée en <strong>modèle − observé</strong>.
        </p>
        {verifications.length > 0 ? (
          <div className="stack">
            <div className="grid-2">
              {verifications.map((v) => (
                <article key={v.icaoId} className="alert-item">
                  <div className="row">
                    <strong>{v.stationLabel} ↔ {v.zoneName}</strong>
                    <span className="badge badge-info">{v.sampleCount} h vérifiées</span>
                  </div>
                  <p className="muted small">{v.distanceNote}</p>
                  <dl className="settings-list small">
                    <div>
                      <dt>MAE température (erreur abs. moy.)</dt>
                      <dd>{fmtVal(v.tempMaeC, "°C")}</dd>
                    </div>
                    <div>
                      <dt>Biais / RMSE température</dt>
                      <dd>{fmtSigned(v.tempBiasC, "°C")} · RMSE {fmtVal(v.tempRmseC, "°C")}</dd>
                    </div>
                    <div>
                      <dt>MAE vent / biais</dt>
                      <dd>{fmtVal(v.windMaeKmh, "km/h")} · {fmtSigned(v.windBiasKmh, "km/h")}</dd>
                    </div>
                    <div>
                      <dt>MAE humidité / biais</dt>
                      <dd>{fmtVal(v.humidityMaePct, "%")} · {fmtSigned(v.humidityBiasPct, "%")}</dd>
                    </div>
                    <div>
                      <dt>Vraies prévisions archivées (collecte &lt; validité)</dt>
                      <dd>{v.trueForecastCount} / {v.sampleCount}</dd>
                    </div>
                  </dl>
                  <p className="muted small">{buildVerificationComment(v)}</p>
                </article>
              ))}
            </div>
            {verifications.map((v) => (
              <details key={`tbl-${v.icaoId}`} open={v.icaoId === "GOOY"} className="alert-item">
                <summary>
                  <strong>Détail horaire : {v.stationLabel} ↔ {v.zoneName}</strong>{" "}
                  <span className="muted small">({v.rows.length} points)</span>
                </summary>
                <div className="table-scroll">
                  <table className="table small">
                    <thead>
                      <tr>
                        <th>Validité (UTC)</th>
                        <th>Collecte (UTC)</th>
                        <th>Type / Échéance</th>
                        <th>Temp. (modèle / réel)</th>
                        <th>Écart temp.</th>
                        <th>Hum. (modèle / réel)</th>
                        <th>Vent (modèle / réel)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {v.rows.map((r) => (
                        <tr key={`${r.icaoId}-${r.validAt}`} title={r.rawOb ?? undefined}>
                          <td>{fmtUtc(r.validAt)}</td>
                          <td className="muted">{fmtUtc(r.collectedAt)}</td>
                          <td>
                            {r.kind === "forecast" ? (
                              <span className="badge badge-ok">Prévision +{r.leadHours ?? 0} h</span>
                            ) : (
                              <span className="badge badge-planned">Estimation</span>
                            )}
                          </td>
                          <td>{fmtVal(r.tempModelC, "°C")} / {fmtVal(r.tempObsC, "°C")}</td>
                          <td className={r.tempErrorC !== null && Math.abs(r.tempErrorC) >= 1.5 ? "delta-warn" : "delta-ok"}>
                            <strong>{fmtSigned(r.tempErrorC, "°C")}</strong>
                          </td>
                          <td>{fmtVal(r.humidityModelPct, "%", 0)} / {fmtVal(r.humidityObsPct, "%", 0)}</td>
                          <td>{fmtVal(r.windModelKmh, "km/h")} / {fmtVal(r.windObsKmh, "km/h")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ))}
          </div>
        ) : (
          <p className="muted">Aucune observation METAR horaire disponible pour vérifier les prévisions pour le moment.</p>
        )}
      </section>
      <p className="notice">
        Les points marqués <strong>Prévision +Xh</strong> proviennent d’instantanés collectés avant l’heure de validité ;
        en l’absence d’archive antérieure en mémoire, les points <strong>Estimation</strong> comparent la dernière série horaire
        du modèle à l’observation METAR réelle pour la même heure de validité.
      </p>
    </>
  );
}
