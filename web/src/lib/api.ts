import { getEngineDashboard } from "./dwi-engine";
import {
  EXTERNAL_DWI_API_URL,
  isTimestampStale,
  probeExternalApiStatus,
} from "./server-api";
import type { DashboardData } from "./types";

export async function getDashboard(): Promise<DashboardData | null> {
  if (EXTERNAL_DWI_API_URL) {
    try {
      const [extStatus, response, sharedEngine] = await Promise.all([
        probeExternalApiStatus(),
        fetch(`${EXTERNAL_DWI_API_URL}/dashboard`, {
          cache: "no-store",
          signal: AbortSignal.timeout(20000),
        }),
        getEngineDashboard().catch(() => null),
      ]);
      if (!response.ok) return sharedEngine;
      const data = (await response.json()) as Omit<DashboardData, "isDemo">;
      const externalTs = data.meta?.collectedAt ?? extStatus.lastCollectedAt;
      const externalStale = extStatus.stale || isTimestampStale(externalTs);

      // Si la collecte externe est figée (> 2 h), basculer intégralement vers le moteur temps réel.
      if (externalStale && sharedEngine) {
        return sharedEngine;
      }

      if (sharedEngine) {
        return {
          ...data,
          isDemo: false,
          comfortIndicators: sharedEngine.comfortIndicators,
          comfortInsight: sharedEngine.comfortInsight,
          meta: data.meta ?? sharedEngine.meta,
        };
      }
      return { ...data, isDemo: false };
    } catch {
      return getEngineDashboard().catch(() => null);
    }
  }
  return getEngineDashboard();
}
