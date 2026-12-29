"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Status = {
  database: string;
  lastCollectedAt: string | null;
  readOnly?: boolean;
  source?: "github-feed" | "open-meteo-fallback" | null;
  feedStatus?: "fresh" | "stale" | "unavailable" | null;
  externalLastCollectedAt?: string | null;
  zonesCount?: number;
  metarCount?: number;
  metarLastObservedAt?: string | null;
};

const STALE_AFTER_MS = 2 * 60 * 60 * 1000;

function isStale(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const ms = Date.parse(iso);
  return !Number.isNaN(ms) && Date.now() - ms > STALE_AFTER_MS;
}

function connectionLabel(status: Status | null, stale: boolean): string {
  if (!status) return "Source indisponible";
  if (status.database === "degraded") return "Collecte dégradée";
  if (stale) return "Collecte périmée";
  if (status.source === "github-feed") return "Flux DWI actif";
  if (status.source === "open-meteo-fallback") return "Open-Meteo en direct";
  return "Source connectée";
}

export function LiveControls() {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/dwi/system/status", { cache: "no-store" });
      setStatus(response.ok ? await response.json() : null);
    } catch { setStatus(null); }
  }, []);

  useEffect(() => {
    void loadStatus();
    const timer = window.setInterval(() => { void loadStatus(); router.refresh(); }, 60000);
    return () => window.clearInterval(timer);
  }, [loadStatus, router]);

  async function refresh() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/dwi/refresh", { method: "POST" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.detail ?? "Actualisation impossible");
      }
      const result = (await response.json().catch(() => null)) as
        | { zones?: number; metarStations?: number }
        | null;
      const details = result?.zones
        ? ` (${result.zones} zones${typeof result.metarStations === "number" ? `, ${result.metarStations} stations METAR` : ""})`
        : "";
      setMessage(`Collecte actualisée${details}.`);
      await loadStatus();
      router.refresh();
      window.dispatchEvent(new Event("dwi:updated"));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Actualisation impossible");
    } finally { setBusy(false); }
  }
  const stale = isStale(status?.lastCollectedAt);
  const ok = Boolean(status && status.database !== "degraded" && !stale);
  const usingFallbackAfterStale =
    status?.source === "open-meteo-fallback" &&
    (status.feedStatus === "stale" || Boolean(status.externalLastCollectedAt));
  return <div className="live-controls">
    <span className={`pill ${ok ? "connection-ok" : "connection-off"}`}>
      {connectionLabel(status, stale)}
    </span>
    {status?.lastCollectedAt && <span className="muted small">
      Modèle : {new Date(status.lastCollectedAt).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" })} UTC
    </span>}
    {status?.metarLastObservedAt && (
      <span className="muted small">
        METAR ({status.metarCount ?? 0}) : {new Date(status.metarLastObservedAt).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" })} UTC
      </span>
    )}
    {usingFallbackAfterStale && (
      <span className="muted small">
        (repli automatique : flux externe arrêté)
      </span>
    )}
    {status && !status.readOnly && <button className="action-button" onClick={refresh} disabled={busy}>
      {busy ? "Collecte en cours…" : "Actualiser les données"}
    </button>}
    <span className="small" role="status">{message}</span>
  </div>;
}
