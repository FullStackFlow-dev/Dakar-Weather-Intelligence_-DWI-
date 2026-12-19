import { demoDashboard } from "./demo-data";
import type { DashboardData } from "./types";

/**
 * Point d'entrée UNIQUE des données de l'interface.
 *
 * - Sans NEXT_PUBLIC_DWI_API_URL : données de démonstration (isDemo = true).
 * - Avec NEXT_PUBLIC_DWI_API_URL : appelle GET {url}/dashboard (FastAPI, `uvicorn app.main:app`).
 *   Le format est DashboardData (types.ts) sans isDemo. En cas d'échec (API éteinte,
 *   502 si Open-Meteo est injoignable), on retombe sur la démo, signalée à l'écran.
 */
const API_URL = process.env.NEXT_PUBLIC_DWI_API_URL?.replace(/\/$/, "");

export async function getDashboard(): Promise<DashboardData> {
  if (API_URL) {
    try {
      const res = await fetch(`${API_URL}/dashboard`, {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = (await res.json()) as Omit<DashboardData, "isDemo">;
        return { ...data, isDemo: false };
      }
    } catch {
      // API indisponible : on affiche la démo, clairement étiquetée.
    }
  }

  return demoDashboard;
}
