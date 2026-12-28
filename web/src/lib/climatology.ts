export interface ClimatologyNormal {
  /** Normale journalière moyenne (°C) sur la fenêtre calendaire autour du jour cible. */
  meanTempC: number;
  /** Écart-type climatologique journalier (°C) sur la même fenêtre historique. */
  stdTempC: number;
  /** Normale des températures minimales journalières (°C). */
  meanMinC: number | null;
  /** Normale des températures maximales journalières (°C). */
  meanMaxC: number | null;
  /** Précipitations moyennes journalières (mm/j). */
  meanPrecipMm: number | null;
  /** Nombre réel de journées historiques utilisées dans la fenêtre. */
  sampleCount: number;
  /** Années couvertes (ex. 1991–2020). */
  referencePeriod: string;
  /** Libellé de la fenêtre calendaire (ex. ±7 j autour du 28/12). */
  windowLabel: string;
  /** Source documentée des données historiques. */
  source: string;
}

interface ArchiveResponse {
  daily?: {
    time?: string[];
    temperature_2m_mean?: (number | null)[];
    temperature_2m_min?: (number | null)[];
    temperature_2m_max?: (number | null)[];
    precipitation_sum?: (number | null)[];
  };
}

interface CachedArchive {
  fetchedAt: number;
  byDoy: Map<number, { means: number[]; mins: number[]; maxs: number[]; precips: number[] }>;
}

const ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive";
const DAKAR_LAT = 14.6937;
const DAKAR_LON = -17.4441;
const REF_START = "1991-01-01";
const REF_END = "2020-12-31";
const REF_PERIOD_LABEL = "1991–2020 (normale OMM)";
const ARCHIVE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const ERROR_RETRY_COOLDOWN_MS = 10 * 60 * 1000;
const HALF_WINDOW_DAYS = 7;

const globalForClimo = globalThis as typeof globalThis & {
  __dwiDakarClimoV1?: CachedArchive;
  __dwiDakarClimoInFlightV1?: Promise<CachedArchive | null>;
  __dwiDakarClimoRetryAfter?: number;
};

function dayOfYear(month: number, day: number): number {
  const dt = new Date(Date.UTC(2020, month - 1, day));
  const start = Date.UTC(2020, 0, 1);
  return Math.floor((dt.getTime() - start) / 86_400_000) + 1;
}

function circularDoyDiff(a: number, b: number): number {
  const diff = Math.abs(a - b);
  return Math.min(diff, 366 - diff);
}

function meanOf(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function stdDevOf(values: number[], mean: number): number {
  if (values.length < 2) return 0;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

async function fetchDakarArchive(): Promise<CachedArchive | null> {
  const cached = globalForClimo.__dwiDakarClimoV1;
  if (cached && Date.now() - cached.fetchedAt < ARCHIVE_CACHE_TTL_MS) {
    return cached;
  }
  if (globalForClimo.__dwiDakarClimoRetryAfter && Date.now() < globalForClimo.__dwiDakarClimoRetryAfter) {
    return cached ?? null;
  }
  if (globalForClimo.__dwiDakarClimoInFlightV1) {
    return globalForClimo.__dwiDakarClimoInFlightV1;
  }

  const run = (async (): Promise<CachedArchive | null> => {
    try {
      const url = new URL(ARCHIVE_URL);
      url.searchParams.set("latitude", String(DAKAR_LAT));
      url.searchParams.set("longitude", String(DAKAR_LON));
      url.searchParams.set("start_date", REF_START);
      url.searchParams.set("end_date", REF_END);
      url.searchParams.set("daily", "temperature_2m_mean,temperature_2m_min,temperature_2m_max,precipitation_sum");
      url.searchParams.set("timezone", "Africa/Dakar");

      const res = await fetch(url.toString(), {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        globalForClimo.__dwiDakarClimoRetryAfter = Date.now() + ERROR_RETRY_COOLDOWN_MS;
        return cached ?? null;
      }

      const json = (await res.json()) as ArchiveResponse;
      const times = json.daily?.time ?? [];
      const means = json.daily?.temperature_2m_mean ?? [];
      const mins = json.daily?.temperature_2m_min ?? [];
      const maxs = json.daily?.temperature_2m_max ?? [];
      const precips = json.daily?.precipitation_sum ?? [];
      if (!times.length) {
        globalForClimo.__dwiDakarClimoRetryAfter = Date.now() + ERROR_RETRY_COOLDOWN_MS;
        return cached ?? null;
      }

      const byDoy = new Map<number, { means: number[]; mins: number[]; maxs: number[]; precips: number[] }>();
      for (let i = 0; i < times.length; i++) {
        const [, mStr, dStr] = times[i].split("-");
        const m = Number(mStr);
        const d = Number(dStr);
        if (!Number.isFinite(m) || !Number.isFinite(d)) continue;
        const doy = dayOfYear(m, d);
        let bucket = byDoy.get(doy);
        if (!bucket) {
          bucket = { means: [], mins: [], maxs: [], precips: [] };
          byDoy.set(doy, bucket);
        }
        const tMean = means[i];
        const tMin = mins[i];
        const tMax = maxs[i];
        const pSum = precips[i];
        if (typeof tMean === "number" && Number.isFinite(tMean)) bucket.means.push(tMean);
        if (typeof tMin === "number" && Number.isFinite(tMin)) bucket.mins.push(tMin);
        if (typeof tMax === "number" && Number.isFinite(tMax)) bucket.maxs.push(tMax);
        if (typeof pSum === "number" && Number.isFinite(pSum)) bucket.precips.push(pSum);
      }

      const entry: CachedArchive = { fetchedAt: Date.now(), byDoy };
      globalForClimo.__dwiDakarClimoV1 = entry;
      delete globalForClimo.__dwiDakarClimoRetryAfter;
      return entry;
    } catch {
      globalForClimo.__dwiDakarClimoRetryAfter = Date.now() + ERROR_RETRY_COOLDOWN_MS;
      return cached ?? null;
    }
  })();

  globalForClimo.__dwiDakarClimoInFlightV1 = run;
  try {
    return await run;
  } finally {
    if (globalForClimo.__dwiDakarClimoInFlightV1 === run) {
      delete globalForClimo.__dwiDakarClimoInFlightV1;
    }
  }
}

/** Retourne la normale climatologique réelle 1991–2020 pour la date ISO (YYYY-MM-DD) à Dakar. */
export async function getDakarClimatologyNormal(isoDate: string): Promise<ClimatologyNormal | null> {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.slice(0, 10));
  if (!match) return null;
  const archive = await fetchDakarArchive();
  if (!archive) return null;

  const month = Number(match[2]);
  const day = Number(match[3]);
  const targetDoy = dayOfYear(month, day);

  const means: number[] = [];
  const mins: number[] = [];
  const maxs: number[] = [];
  const precips: number[] = [];

  for (const [doy, bucket] of archive.byDoy) {
    if (circularDoyDiff(doy, targetDoy) <= HALF_WINDOW_DAYS) {
      means.push(...bucket.means);
      mins.push(...bucket.mins);
      maxs.push(...bucket.maxs);
      precips.push(...bucket.precips);
    }
  }

  if (means.length < 30) return null;
  const meanTemp = meanOf(means);
  if (meanTemp === null) return null;

  const dd = String(day).padStart(2, "0");
  const mm = String(month).padStart(2, "0");
  return {
    meanTempC: Math.round(meanTemp * 100) / 100,
    stdTempC: Math.round(stdDevOf(means, meanTemp) * 100) / 100,
    meanMinC: meanOf(mins) !== null ? Math.round(meanOf(mins)! * 100) / 100 : null,
    meanMaxC: meanOf(maxs) !== null ? Math.round(meanOf(maxs)! * 100) / 100 : null,
    meanPrecipMm: meanOf(precips) !== null ? Math.round(meanOf(precips)! * 100) / 100 : null,
    sampleCount: means.length,
    referencePeriod: REF_PERIOD_LABEL,
    windowLabel: `±${HALF_WINDOW_DAYS} j autour du ${dd}/${mm}`,
    source: "Open-Meteo Archive (réanalyse ERA5)",
  };
}
