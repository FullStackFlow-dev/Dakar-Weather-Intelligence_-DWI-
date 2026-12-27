import { getEngineDailyForecast } from "./dwi-engine";
import { EXTERNAL_DWI_API_URL } from "./server-api";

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
      return response.ok ? await response.json() as DailyForecast[] : null;
    } catch {
      return null;
    }
  }
  return getEngineDailyForecast("dakar", 14);
}
