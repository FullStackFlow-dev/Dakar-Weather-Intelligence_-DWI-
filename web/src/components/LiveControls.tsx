"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Status = { database: string; lastCollectedAt: string | null; readOnly?: boolean };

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
      setMessage("Collecte enregistrée.");
      await loadStatus();
      router.refresh();
      window.dispatchEvent(new Event("dwi:updated"));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Actualisation impossible");
    } finally { setBusy(false); }
  }
  return <div className="live-controls">
    <span className={`pill ${status ? "connection-ok" : "connection-off"}`}>
      {status ? "PostgreSQL connecté" : "PostgreSQL indisponible"}
    </span>
    {status?.lastCollectedAt && <span className="muted small">
      Collecté le {new Date(status.lastCollectedAt).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" })}
    </span>}
    {status && !status.readOnly && <button className="action-button" onClick={refresh} disabled={busy}>
      {busy ? "Collecte en cours…" : "Actualiser les données"}
    </button>}
    <span className="small" role="status">{message}</span>
  </div>;
}
