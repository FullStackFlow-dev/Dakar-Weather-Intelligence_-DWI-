import { PageHeader } from "@/components/PageHeader";
import { LiveControls } from "@/components/LiveControls";
import { getEngineStatus } from "@/lib/dwi-engine";
import { EXTERNAL_DWI_API_URL, probeExternalApiStatus } from "@/lib/server-api";
import { getMetarStations } from "@/lib/stations";

export const metadata = { title: "Paramètres – DWI" };
export const dynamic = "force-dynamic";

function fmtDateUtc(iso: string | null): string {
  if (!iso) return "—";
  return `${new Date(iso).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" })} UTC`;
}

export default async function ParametresPage() {
  const [extStatus, engineStatus, stations] = await Promise.all([
    EXTERNAL_DWI_API_URL ? probeExternalApiStatus() : Promise.resolve(null),
    getEngineStatus().catch(() => null),
    getMetarStations().catch(() => []),
  ]);

  const usingFallback = Boolean(EXTERNAL_DWI_API_URL && extStatus?.stale);
  const status = engineStatus;

  const sourceText = EXTERNAL_DWI_API_URL && !usingFallback
    ? "API DWI externe (PostgreSQL)"
    : status?.source === "github-feed"
      ? "Flux public DWI (Open-Meteo) + METAR"
      : status?.source === "open-meteo-fallback"
        ? "Open-Meteo en direct (repli actif) + METAR"
        : "Indisponible";

  const storageText = EXTERNAL_DWI_API_URL && !usingFallback
    ? "PostgreSQL externe"
    : "Cache mémoire (instantanés en direct)";

  const feedText = usingFallback
    ? `API externe périmée (${fmtDateUtc(extStatus?.lastCollectedAt ?? null)}) — repli Open-Meteo actif`
    : EXTERNAL_DWI_API_URL
      ? "API distante active"
      : status?.feedStatus === "fresh"
        ? "Frais (< 2 h)"
        : status?.feedStatus === "stale"
          ? `Périmé (${fmtDateUtc(status.feedCollectedAt)}) — repli Open-Meteo actif`
          : status?.feedStatus === "unavailable"
            ? "Indisponible (repli Open-Meteo actif)"
            : "—";

  return (
    <>
      <PageHeader title="Paramètres" subtitle="Configuration opérationnelle en direct" />
      <section className="card">
        <h2>État et collecte</h2>
        <LiveControls />
      </section>
      <section className="card">
        <h2>Sources actives</h2>
        <dl className="settings-list">
          <div><dt>Zone principale</dt><dd>Dakar</dd></div>
          <div><dt>Fuseau</dt><dd>Africa/Dakar (UTC+0)</dd></div>
          <div><dt>Source modèle</dt><dd>{sourceText}</dd></div>
          <div><dt>État du flux DWI</dt><dd>{feedText}</dd></div>
          <div><dt>Zones collectées</dt><dd>{status ? `${status.zonesCount} / 7` : "—"}</dd></div>
          <div><dt>Dernière collecte modèle</dt><dd>{fmtDateUtc(EXTERNAL_DWI_API_URL && !usingFallback ? (extStatus?.lastCollectedAt ?? null) : (status?.lastCollectedAt ?? null))}</dd></div>
          <div><dt>Stations METAR actives</dt><dd>{stations.length ? stations.map((s) => s.icaoId).join(", ") : "Indisponible"}</dd></div>
          <div><dt>Dernière observation METAR</dt><dd>{fmtDateUtc(status?.metarLastObservedAt ?? stations[0]?.observedAt ?? null)}</dd></div>
          <div><dt>Stockage</dt><dd>{storageText}</dd></div>
          <div><dt>Actualisation cache</dt><dd>10 minutes (automatique)</dd></div>
        </dl>
      </section>
    </>
  );
}
