import { getEngineDashboard } from "./dwi-engine";
import { EXTERNAL_DWI_API_URL } from "./server-api";
import type { DashboardData } from "./types";

export async function getDashboard(): Promise<DashboardData | null> {
  if (EXTERNAL_DWI_API_URL) {
    try {
      const response = await fetch(`${EXTERNAL_DWI_API_URL}/dashboard`, {
        cache: "no-store", signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) return null;
      const data = await response.json() as Omit<DashboardData, "isDemo">;
      return { ...data, isDemo: false };
    } catch {
      return null;
    }
  }
  return getEngineDashboard();
}
