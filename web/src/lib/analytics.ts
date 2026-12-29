import { getEngineDailyForecast } from "./dwi-engine";
import { EXTERNAL_DWI_API_URL, isTimestampStale } from "./server-api";

export type DailyForecast = {
  valid_date: string; collected_at: string; hourly_points: number;
  temperature_min_c: number | null; temperature_max_c: number | null;
  humidity_mean_pct: number | null; wind_max_ms: number | null; precipitation_sum_mm: number | null;
};

export async function getDailyForecast(): Promise<DailyForecast[] | null> {
  if (EXTERNAL_DWI_API_URL) {
    try {
      const response = await fetch(`${EXTERNAL_DWI_API_URL}/analytics/daily?location=dakar`, {
        cache: "no-store", signal: AbortSignal.timeout(10000),
      });
      if (response.ok) {
        const rows = (await response.json()) as DailyForecast[];
        const latestCollected = rows.reduce<string | null>(
          (max, r) => (!max || (r.collected_at && r.collected_at > max) ? r.collected_at : max),
          null,
        );
        if (rows.length > 0 && !isTimestampStale(latestCollected)) {
          return rows;
        }
      }
    } catch {
      // Repli ci-dessous vers le moteur local temps réel.
    }
  }
  return getEngineDailyForecast("dakar", 14);
}
