"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export interface PageRefreshButtonProps {
  /** Identifiant de la page pour le libellé d'accessibilité. */
  pageLabel?: string;
  /** Permet de déclencher une actualisation supplémentaire (ex: API locale ou cache). */
  extraEndpoints?: string[];
}

function formatClockDakar(date: Date): string {
  return date.toLocaleTimeString("fr-FR", {
    timeZone: "Africa/Dakar",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PageRefreshButton({
  pageLabel = "la page",
  extraEndpoints = [],
}: PageRefreshButtonProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [error, setError] = useState<string>("");

  useEffect(() => {
    setLastUpdated(formatClockDakar(new Date()));
    const onExternalUpdate = () => setLastUpdated(formatClockDakar(new Date()));
    window.addEventListener("dwi:updated", onExternalUpdate);
    return () => window.removeEventListener("dwi:updated", onExternalUpdate);
  }, []);

  const handleRefresh = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const refreshTasks: Promise<Response | null>[] = [
        fetch("/api/dwi/refresh", { method: "POST", cache: "no-store" }).catch(() => null),
        ...extraEndpoints.map((endpoint) => fetch(endpoint, { cache: "no-store" }).catch(() => null)),
      ];
      const results = await Promise.all(refreshTasks);
      const primary = results[0];
      if (primary && !primary.ok && primary.status !== 403) {
        const body = (await primary.json().catch(() => null)) as { detail?: string } | null;
        if (primary.status === 429) {
          setError("Limite API atteinte : réessayez dans un instant.");
        } else {
          setError(body?.detail ?? "Actualisation partielle (repli sur les données disponibles).");
        }
      }
      router.refresh();
      window.dispatchEvent(new Event("dwi:updated"));
      setLastUpdated(formatClockDakar(new Date()));
    } catch {
      setError("Impossible d'actualiser les données pour le moment.");
    } finally {
      setBusy(false);
    }
  }, [busy, extraEndpoints, router]);

  return (
    <div className="page-refresh">
      <button
        type="button"
        className={`action-button refresh-btn${busy ? " is-busy" : ""}`}
        onClick={() => void handleRefresh()}
        disabled={busy}
        aria-label={`Actualiser les données de ${pageLabel}`}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={busy ? "spin" : undefined}
          aria-hidden="true"
        >
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <path d="M21 3v6h-6" />
        </svg>
        <span>{busy ? "Actualisation…" : "Actualiser"}</span>
      </button>
      {lastUpdated && (
        <span className="muted small refresh-time" aria-live="polite">
          Actualisé à {lastUpdated}
        </span>
      )}
      {error && (
        <span className="refresh-error small" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
