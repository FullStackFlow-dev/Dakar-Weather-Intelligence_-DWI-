import type {
  ComfortIndicator,
  ConditionCode,
  DashboardData,
  ForecastDay,
  HourlyPoint,
  PipelineStage,
  WeatherAlert,
} from "./types";
import type { LocationReading } from "./locations";
import { CONDITION_LABEL } from "./format";
import {
  buildModelMetarComparisons,
  getMetarStations,
  refreshMetarStations,
  summarizeModelMetarComparisons,
  type MetarStation,
  type ModelMetarComparison,
} from "./stations";
import { getDakarClimatologyNormal, type ClimatologyNormal } from "./climatology";
import { computeComfortAssessment, compassFr as sharedCompassFr, kmhToMs } from "./comfort-engine";

export interface DwiLocation {
  key: string;
  name: string;
  latitude: number;
  longitude: number;
}

/** Coordonnées approximatives des zones interrogées dans Open-Meteo (app/ingestion/locations.py). */
export const DWI_LOCATIONS: DwiLocation[] = [
  { key: "dakar", name: "Dakar", latitude: 14.6937, longitude: -17.4441 },
  { key: "plateau", name: "Plateau", latitude: 14.671, longitude: -17.438 },
  { key: "almadies", name: "Almadies", latitude: 14.744, longitude: -17.524 },
  { key: "yoff", name: "Yoff", latitude: 14.733, longitude: -17.483 },
  { key: "guediawaye", name: "Guédiawaye", latitude: 14.769, longitude: -17.412 },
  { key: "pikine", name: "Pikine", latitude: 14.755, longitude: -17.391 },
  { key: "rufisque", name: "Rufisque", latitude: 14.717, longitude: -17.267 },
];

const LOCATION_BY_KEY = new Map(DWI_LOCATIONS.map((loc) => [loc.key, loc]));

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_WEATHER_FEED_URL =
  "https://raw.githubusercontent.com/FullStackFlow-dev/Dakar-Weather-Intelligence_-DWI-/codex/weather-public-feed/weather.json";
const MAX_FEED_AGE_MS = 2 * 60 * 60 * 1000;
const MAX_FEED_FUTURE_MS = 2 * 60 * 1000;
const MAX_FEED_BYTES = 4_000_000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MIN_REFRESH_INTERVAL_MS = 30 * 1000;
const MAX_HISTORY_PER_LOCATION = 500;
const FORECAST_DAYS = 7;

const DAY_LABELS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."];

// Seuils d'alerte locaux (les seuils de confort vivent désormais dans lib/comfort-engine.ts).

const ALERT_THRESHOLDS = {
  rainWatchMm: 5.0,
  rainWarningMm: 20.0,
  strongWindKmh: 35.0,
};

const PIPELINE: PipelineStage[] = [
  { name: "Ingestion", subtitle: "API météo & METAR", status: "implemented" },
  { name: "Bronze", subtitle: "Instantanés horodatés", status: "implemented" },
  { name: "Silver", subtitle: "Données nettoyées et normalisées", status: "implemented" },
  { name: "Gold", subtitle: "Agrégats météo journaliers", status: "implemented" },
  { name: "BI & Insights", subtitle: "Tableaux de bord, alertes, rapports", status: "implemented" },
];

export interface DailyForecastRow {
  valid_date: string;
  collected_at: string;
  hourly_points: number;
  temperature_mean_c: number | null;
  temperature_min_c: number | null;
  temperature_max_c: number | null;
  humidity_mean_pct: number | null;
  wind_max_ms: number | null;
  precipitation_sum_mm: number | null;
}

interface OpenMeteoPayload {
  current?: {
    time?: string;
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    apparent_temperature?: number | null;
    wind_speed_10m?: number | null;
    wind_direction_10m?: number | null;
    surface_pressure?: number | null;
    weather_code?: number | null;
    precipitation?: number | null;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: (number | null)[];
    relative_humidity_2m?: (number | null)[];
    wind_speed_10m?: (number | null)[];
    wind_direction_10m?: (number | null)[];
    surface_pressure?: (number | null)[];
    precipitation?: (number | null)[];
  };
  daily?: {
    time?: string[];
    weather_code?: (number | null)[];
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
    precipitation_sum?: (number | null)[];
  };
  location_id?: number;
}

interface StoredSnapshot {
  locationKey: string;
  collectedAt: string;
  payload: OpenMeteoPayload;
}

interface DwiMemoryStore {
  history: Map<string, StoredSnapshot[]>;
  retryNotBefore: number;
  inflight: Promise<StoredSnapshot[]> | null;
  lastCheckedAt: number;
  source: "github-feed" | "open-meteo-fallback" | null;
  feedCollectedAt: string | null;
  feedStatus: "fresh" | "stale" | "unavailable" | null;
}

const globalForDwi = globalThis as typeof globalThis & { __dwiMemoryStore?: DwiMemoryStore };

function getStore(): DwiMemoryStore {
  if (!globalForDwi.__dwiMemoryStore) {
    globalForDwi.__dwiMemoryStore = {
      history: new Map(),
      retryNotBefore: 0,
      inflight: null,
      lastCheckedAt: 0,
      source: null,
      feedCollectedAt: null,
      feedStatus: null,
    };
  }
  return globalForDwi.__dwiMemoryStore;
}

function fr(value: number, digits = 1): string {
  return value.toFixed(digits).replace(".", ",");
}

function conditionFromWmo(code: number): ConditionCode {
  if (code === 0 || code === 1) return "sunny";
  if (code === 2) return "partly";
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rain";
  if ([95, 96, 99].includes(code)) return "storm";
  return "cloudy";
}

function compassFr(degrees: number): string {
  return sharedCompassFr(degrees);
}

function requireNumber(value: unknown, name: string): number {
  if (typeof value !== "number" || Number.isNaN(value) || !Number.isFinite(value)) {
    throw new Error(`Valeur absente ou invalide : ${name}`);
  }
  return value;
}

function dayLabelFromIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  // Convert JS Sunday=0..Saturday=6 to Python Monday=0..Sunday=6.
  return DAY_LABELS[(utcDay + 6) % 7];
}

function splitIsoLocal(iso: string): { date: string; hour: number; minute: number } {
  const [date, timePart = "00:00"] = iso.split("T");
  const [hStr = "0", mStr = "0"] = timePart.split(":");
  return { date, hour: Number(hStr), minute: Number(mStr) };
}

function buildForecast(daily: OpenMeteoPayload["daily"], todayDate: string): { isoDate: string; day: ForecastDay }[] {
  const times = daily?.time;
  const codes = daily?.weather_code;
  const maxes = daily?.temperature_2m_max;
  const mins = daily?.temperature_2m_min;
  const rains = daily?.precipitation_sum;
  if (!times || !codes || !maxes || !mins || !rains) {
    throw new Error("Données journalières incomplètes");
  }
  if ([codes, maxes, mins, rains].some((arr) => arr.length !== times.length)) {
    throw new Error("Tableaux journaliers de longueurs différentes");
  }
  const days: { isoDate: string; day: ForecastDay }[] = [];
  for (let i = 0; i < times.length; i++) {
    const isoDate = times[i];
    if (isoDate < todayDate) continue;
    const code = codes[i];
    const tmax = maxes[i];
    const tmin = mins[i];
    const rain = rains[i];
    if (code == null || tmax == null || tmin == null || rain == null) continue;
    days.push({
      isoDate,
      day: {
        label: dayLabelFromIsoDate(isoDate),
        condition: conditionFromWmo(Math.trunc(code)),
        maxC: Math.round(tmax),
        minC: Math.round(tmin),
        rainMm: Math.round(rain * 10) / 10,
      },
    });
    if (days.length === FORECAST_DAYS) break;
  }
  if (!days.length) throw new Error("Aucune prévision journalière exploitable");
  return days;
}

interface DashboardBuildContext {
  stations?: MetarStation[];
  comparisons?: ModelMetarComparison[];
  climatology?: ClimatologyNormal | null;
  sourceName?: string;
}

export function buildDashboardFromPayload(
  raw: OpenMeteoPayload,
  context?: DashboardBuildContext,
): DashboardData {
  const cur = raw.current;
  if (!cur?.time) throw new Error("Champ manquant : current.time");
  const nowParts = splitIsoLocal(cur.time);

  const temp = requireNumber(cur.temperature_2m, "temperature_2m");
  const humidity = requireNumber(cur.relative_humidity_2m, "relative_humidity_2m");
  const wind = requireNumber(cur.wind_speed_10m, "wind_speed_10m");
  const windDeg = requireNumber(cur.wind_direction_10m, "wind_direction_10m");
  const pressure = requireNumber(cur.surface_pressure, "surface_pressure");
  const feels = requireNumber(cur.apparent_temperature, "apparent_temperature");
  const code = Math.trunc(requireNumber(cur.weather_code, "weather_code"));
  const condition = conditionFromWmo(code);

  const days = buildForecast(raw.daily, nowParts.date);
  const hTimes = raw.hourly?.time ?? [];
  const hTemps = raw.hourly?.temperature_2m ?? [];
  const hWinds = raw.hourly?.wind_speed_10m ?? [];

  const hourly: HourlyPoint[] = [];
  for (let i = 0; i < hTimes.length; i++) {
    const tStr = hTimes[i];
    const tVal = hTemps[i];
    const wVal = hWinds[i];
    const parts = splitIsoLocal(tStr);

    if (parts.date === nowParts.date && typeof tVal === "number" && typeof wVal === "number") {
      hourly.push({
        hour: `${String(parts.hour).padStart(2, "0")}h`,
        temperatureC: Math.round(tVal * 10) / 10,
        windKmh: Math.round(wVal),
      });
    }
  }

  const metarStations = context?.stations ?? [];
  const metarComparisons = context?.comparisons ?? [];
  const metarDiagnostic = summarizeModelMetarComparisons(metarStations, metarComparisons);
  const metarSummarySuffix = metarDiagnostic.coastalInlandNote
    ? ` Observations réelles (METAR) : ${metarDiagnostic.coastalInlandNote}`
    : "";
  const metarBiasImpact = metarDiagnostic.modelBiasNotes.length
    ? ` Écart modèle / réel relevé — ${metarDiagnostic.modelBiasNotes.join(" ")}`
    : "";

  const comfort = computeComfortAssessment({
    currentTimeIso: cur.time,
    tempC: temp,
    humidityPct: humidity,
    windKmh: wind,
    windDirDeg: windDeg,
    openMeteoFeelsLikeC: feels,
    hourly: raw.hourly?.time
      ? {
          time: raw.hourly.time,
          temperature_2m: raw.hourly.temperature_2m,
          relative_humidity_2m: raw.hourly.relative_humidity_2m,
          wind_speed_10m: raw.hourly.wind_speed_10m,
          wind_direction_10m: raw.hourly.wind_direction_10m,
          precipitation: raw.hourly.precipitation,
        }
      : null,
    daily: raw.daily ?? null,
    stations: metarStations.map((s) => ({
      icaoId: s.icaoId,
      label: s.label,
      observedAt: s.observedAt,
      temperatureC: s.temperatureC,
      humidityPct: s.humidityPct,
      windKmh: s.windKmh,
      windDirection: s.windDirection,
    })),
    climatology: context?.climatology ?? null,
    sourceName: context?.sourceName ?? "Open-Meteo (modèle horaire)",
    metarSummarySuffix,
    metarBiasImpact,
    hasNotableMetarBias: metarDiagnostic.hasNotableBias,
  });

  const comfortIndicators: ComfortIndicator[] = comfort.indicators;
  const insight = comfort.insight;

  const alerts: WeatherAlert[] = [];
  const todayRain = days[0].isoDate === nowParts.date ? days[0].day.rainMm : 0;
  if (todayRain >= ALERT_THRESHOLDS.rainWatchMm) {
    const warning = todayRain >= ALERT_THRESHOLDS.rainWarningMm;
    alerts.push({
      id: "rain",
      level: warning ? "warning" : "watch",
      title: warning ? "Alerte pluie" : "Risque de pluie",
      message: `Cumul de pluie prévu aujourd'hui à Dakar : ${fr(todayRain)} mm.`,
      period: "Aujourd'hui",
    });
  }
  const maxHourlyWind = hourly.length ? Math.max(...hourly.map((h) => h.windKmh)) : 0;
  if (maxHourlyWind >= ALERT_THRESHOLDS.strongWindKmh) {
    alerts.push({
      id: "wind",
      level: "info",
      title: "Vent soutenu",
      message: `Vent horaire prévu jusqu'à ${maxHourlyWind} km/h aujourd'hui.`,
      period: "Aujourd'hui",
    });
  }
  alerts.push(...comfort.alerts);

  return {
    isDemo: false,
    current: {
      location: "Dakar",
      temperatureC: Math.round(temp * 10) / 10,
      feelsLikeC: Math.round(feels * 10) / 10,
      humidityPct: Math.round(humidity),
      windKmh: Math.round(wind),
      windDirection: compassFr(windDeg),
      pressureHpa: Math.round(pressure),
      condition,
      conditionLabel: CONDITION_LABEL[condition],
    },
    forecast: days.map((entry) => entry.day),
    alerts,
    hourly,
    comfortIndicators,
    comfortInsight: insight,
    pipeline: PIPELINE,
  };
}

function buildDailyRowsFromSnapshot(snapshot: StoredSnapshot, limit = 14): DailyForecastRow[] {
  const times = snapshot.payload.hourly?.time ?? [];
  const temps = snapshot.payload.hourly?.temperature_2m ?? [];
  const hums = snapshot.payload.hourly?.relative_humidity_2m ?? [];
  const winds = snapshot.payload.hourly?.wind_speed_10m ?? [];
  const rains = snapshot.payload.hourly?.precipitation ?? [];

  const grouped = new Map<
    string,
    { temps: number[]; hums: number[]; windsMs: number[]; rains: number[]; count: number }
  >();

  for (let i = 0; i < times.length; i++) {
    const validDate = times[i].slice(0, 10);
    const bucket = grouped.get(validDate) ?? { temps: [], hums: [], windsMs: [], rains: [], count: 0 };
    bucket.count += 1;
    if (typeof temps[i] === "number") bucket.temps.push(temps[i]!);
    if (typeof hums[i] === "number") bucket.hums.push(hums[i]!);
    if (typeof winds[i] === "number") bucket.windsMs.push(kmhToMs(winds[i]!));
    if (typeof rains[i] === "number") bucket.rains.push(rains[i]!);
    grouped.set(validDate, bucket);
  }

  return Array.from(grouped.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, limit)
    .map(([validDate, b]) => ({
      valid_date: validDate,
      collected_at: snapshot.collectedAt,
      hourly_points: b.count,
      temperature_mean_c: b.temps.length ? b.temps.reduce((x, y) => x + y, 0) / b.temps.length : null,
      temperature_min_c: b.temps.length ? Math.min(...b.temps) : null,
      temperature_max_c: b.temps.length ? Math.max(...b.temps) : null,
      humidity_mean_pct: b.hums.length ? b.hums.reduce((x, y) => x + y, 0) / b.hums.length : null,
      wind_max_ms: b.windsMs.length ? Math.max(...b.windsMs) : null,
      precipitation_sum_mm: b.rains.length ? b.rains.reduce((x, y) => x + y, 0) : null,
    }));
}

function snapshotToReading(snapshot: StoredSnapshot): LocationReading {
  const loc = LOCATION_BY_KEY.get(snapshot.locationKey)!;
  const cur = snapshot.payload.current ?? {};
  return {
    key: loc.key,
    name: loc.name,
    latitude: loc.latitude,
    longitude: loc.longitude,
    collectedAt: snapshot.collectedAt,
    temperatureC: typeof cur.temperature_2m === "number" ? cur.temperature_2m : null,
    humidityPct: typeof cur.relative_humidity_2m === "number" ? cur.relative_humidity_2m : null,
    windKmh: typeof cur.wind_speed_10m === "number" ? cur.wind_speed_10m : null,
    precipitationMm: typeof cur.precipitation === "number" ? cur.precipitation : null,
  };
}

function getLatestSnapshot(key: string): StoredSnapshot | null {
  const list = getStore().history.get(key);
  return list && list.length > 0 ? list[0] : null;
}

function saveSnapshots(snapshots: StoredSnapshot[]): void {
  const store = getStore();
  for (const snap of snapshots) {
    const existing = store.history.get(snap.locationKey) ?? [];
    if (existing[0]?.collectedAt === snap.collectedAt) continue;
    existing.unshift(snap);
    if (existing.length > MAX_HISTORY_PER_LOCATION) {
      existing.length = MAX_HISTORY_PER_LOCATION;
    }
    store.history.set(snap.locationKey, existing);
  }
}

interface WeatherFeedResponse {
  collectedAt?: string;
  locations?: Record<string, OpenMeteoPayload>;
}

async function fetchWeatherFeed(): Promise<{
  snapshots: StoredSnapshot[] | null;
  feedCollectedAt: string | null;
  status: "fresh" | "stale" | "unavailable";
}> {
  const feedUrl = (process.env.DWI_WEATHER_FEED_URL ?? DEFAULT_WEATHER_FEED_URL).trim();
  if (!feedUrl) return { snapshots: null, feedCollectedAt: null, status: "unavailable" };

  try {
    const response = await fetch(feedUrl, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return { snapshots: null, feedCollectedAt: null, status: "unavailable" };

    const rawText = await response.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_FEED_BYTES) {
      return { snapshots: null, feedCollectedAt: null, status: "unavailable" };
    }

    const feed = JSON.parse(rawText) as WeatherFeedResponse;
    if (typeof feed.collectedAt !== "string") {
      return { snapshots: null, feedCollectedAt: null, status: "unavailable" };
    }
    // Require explicit timezone offset (matching app/api/weather_feed.py).
    if (!/(Z|[+-]\d{2}:\d{2})$/.test(feed.collectedAt)) {
      return { snapshots: null, feedCollectedAt: feed.collectedAt, status: "unavailable" };
    }
    const collectedMs = Date.parse(feed.collectedAt);
    if (Number.isNaN(collectedMs)) {
      return { snapshots: null, feedCollectedAt: feed.collectedAt, status: "unavailable" };
    }
    const collectedIso = new Date(collectedMs).toISOString();

    const nowMs = Date.now();
    if (collectedMs < nowMs - MAX_FEED_AGE_MS || collectedMs > nowMs + MAX_FEED_FUTURE_MS) {
      return { snapshots: null, feedCollectedAt: collectedIso, status: "stale" };
    }

    const locations = feed.locations;
    if (!locations || typeof locations !== "object") {
      return { snapshots: null, feedCollectedAt: collectedIso, status: "unavailable" };
    }

    const expectedKeys = DWI_LOCATIONS.map((loc) => loc.key);
    if (
      Object.keys(locations).length !== expectedKeys.length ||
      !expectedKeys.every((key) => key in locations && locations[key] && typeof locations[key] === "object")
    ) {
      return { snapshots: null, feedCollectedAt: collectedIso, status: "unavailable" };
    }

    const snapshots: StoredSnapshot[] = DWI_LOCATIONS.map((loc) => ({
      locationKey: loc.key,
      collectedAt: collectedIso,
      payload: locations[loc.key],
    }));
    return { snapshots, feedCollectedAt: collectedIso, status: "fresh" };
  } catch {
    return { snapshots: null, feedCollectedAt: null, status: "unavailable" };
  }
}

async function fetchOpenMeteoSnapshots(): Promise<StoredSnapshot[]> {
  const store = getStore();
  if (Date.now() < store.retryNotBefore) {
    throw new Error("Délai de reprise Open-Meteo en cours");
  }

  const url = new URL(OPEN_METEO_URL);
  url.searchParams.set("latitude", DWI_LOCATIONS.map((l) => l.latitude).join(","));
  url.searchParams.set("longitude", DWI_LOCATIONS.map((l) => l.longitude).join(","));
  url.searchParams.set(
    "current",
    "temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,surface_pressure,weather_code,precipitation",
  );
  url.searchParams.set(
    "hourly",
    "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,surface_pressure,precipitation",
  );
  url.searchParams.set("daily", "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum");
  url.searchParams.set("past_days", "7");
  url.searchParams.set("forecast_days", "7");
  url.searchParams.set("wind_speed_unit", "kmh");
  url.searchParams.set("timezone", "Africa/Dakar");

  const response = await fetch(url.toString(), {
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 429) {
    const retryAfter = response.headers.get("Retry-After") ?? "";
    const seconds = /^\d+$/.test(retryAfter) ? Number(retryAfter) : 900;
    store.retryNotBefore = Date.now() + Math.max(seconds, 60) * 1000;
  }
  if (!response.ok) {
    throw new Error(`Open-Meteo HTTP ${response.status}`);
  }
  const json = (await response.json()) as OpenMeteoPayload | OpenMeteoPayload[];
  const rows = Array.isArray(json) ? json : [json];
  if (rows.length !== DWI_LOCATIONS.length) {
    throw new Error("Réponse multi-zones Open-Meteo inattendue");
  }

  const collectedAt = new Date().toISOString();
  const indexed = new Map<number, OpenMeteoPayload>();
  for (let i = 0; i < rows.length; i++) {
    const item = rows[i];
    const id = typeof item.location_id === "number" ? item.location_id : i;
    indexed.set(id, item);
  }

  const snapshots: StoredSnapshot[] = [];
  for (let i = 0; i < DWI_LOCATIONS.length; i++) {
    const payload = indexed.get(i);
    if (!payload) continue;
    snapshots.push({ locationKey: DWI_LOCATIONS[i].key, collectedAt, payload });
  }
  if (!snapshots.length) throw new Error("Aucune zone Open-Meteo exploitable");
  return snapshots;
}

export async function ensureFreshSnapshots(force = false): Promise<StoredSnapshot[]> {
  const store = getStore();
  const latestDakar = getLatestSnapshot("dakar");
  if (latestDakar && store.lastCheckedAt > 0) {
    const ageMs = Date.now() - store.lastCheckedAt;
    const limit = force ? MIN_REFRESH_INTERVAL_MS : CACHE_TTL_MS;
    if (ageMs >= 0 && ageMs < limit) {
      return DWI_LOCATIONS.map((loc) => getLatestSnapshot(loc.key)).filter(
        (s): s is StoredSnapshot => s !== null,
      );
    }
  }

  if (store.inflight) return store.inflight;

  const task = (async () => {
    const feedResult = await fetchWeatherFeed();
    store.feedCollectedAt = feedResult.feedCollectedAt;
    store.feedStatus = feedResult.status;

    if (feedResult.status === "fresh" && feedResult.snapshots) {
      saveSnapshots(feedResult.snapshots);
      store.source = "github-feed";
      store.lastCheckedAt = Date.now();
      return feedResult.snapshots;
    }

    if (feedResult.status === "stale") {
      console.warn(
        `[DWI] Flux GitHub périmé (collectedAt=${feedResult.feedCollectedAt ?? "inconnu"}) — repli vers Open-Meteo en direct.`,
      );
    } else {
      console.warn("[DWI] Flux GitHub indisponible — repli vers Open-Meteo en direct.");
    }

    const snapshots = await fetchOpenMeteoSnapshots();
    saveSnapshots(snapshots);
    store.source = "open-meteo-fallback";
    store.lastCheckedAt = Date.now();
    return snapshots;
  })();

  store.inflight = task;
  try {
    return await task;
  } catch (err) {
    if (latestDakar) {
      return DWI_LOCATIONS.map((loc) => getLatestSnapshot(loc.key)).filter(
        (s): s is StoredSnapshot => s !== null,
      );
    }
    throw err;
  } finally {
    store.inflight = null;
  }
}

export async function getEngineDashboard(): Promise<DashboardData | null> {
  try {
    const [, stations] = await Promise.all([
      ensureFreshSnapshots(false),
      getMetarStations().catch(() => [] as MetarStation[]),
    ]);
    const store = getStore();
    const dakar = getLatestSnapshot("dakar");
    if (!dakar) return null;
    const targetDate = dakar.payload.current?.time?.slice(0, 10) ?? new Date().toISOString().slice(0, 10);
    const climatology = await getDakarClimatologyNormal(targetDate).catch(() => null);
    const readings = DWI_LOCATIONS.map((loc) => getLatestSnapshot(loc.key))
      .filter((s): s is StoredSnapshot => s !== null)
      .map(snapshotToReading);
    const comparisons = buildModelMetarComparisons(stations, readings);
    const sourceName =
      store.source === "github-feed"
        ? "Flux public DWI (Open-Meteo)"
        : "Open-Meteo (modèle horaire)";
    const base = buildDashboardFromPayload(dakar.payload, {
      stations,
      comparisons,
      climatology,
      sourceName,
    });
    const metarLastObservedAt = stations.length
      ? stations.reduce(
          (max, s) => (s.observedAt > max ? s.observedAt : max),
          stations[0].observedAt,
        )
      : null;

    return {
      ...base,
      meta: {
        collectedAt: dakar.collectedAt,
        source: store.source,
        feedStatus: store.feedStatus,
        metarLastObservedAt,
        metarStations: stations.map((s) => ({
          icaoId: s.icaoId,
          label: s.label,
          observedAt: s.observedAt,
          temperatureC: s.temperatureC,
          dewPointC: s.dewPointC,
          humidityPct: s.humidityPct,
          windKmh: s.windKmh,
          windGustKmh: s.windGustKmh,
          windDirection: s.windDirection,
          pressureHpa: s.pressureHpa,
          visibilityLabel: s.visibilityLabel,
          observedWeather: s.observedWeather,
          rawOb: s.rawOb,
        })),
        modelVsMetar: comparisons.map((c) => ({
          icaoId: c.icaoId,
          stationLabel: c.stationLabel,
          observedAt: c.observedAt,
          zoneName: c.zoneName,
          tempModelC: c.tempModelC,
          tempMetarC: c.tempMetarC,
          tempDeltaC: c.tempDeltaC,
          humidityModelPct: c.humidityModelPct,
          humidityMetarPct: c.humidityMetarPct,
          humidityDeltaPct: c.humidityDeltaPct,
          windModelKmh: c.windModelKmh,
          windMetarKmh: c.windMetarKmh,
          windDeltaKmh: c.windDeltaKmh,
        })),
      },
    };
  } catch {
    return null;
  }
}

export async function getEngineDailyForecast(location = "dakar", limit = 14): Promise<DailyForecastRow[] | null> {
  if (!LOCATION_BY_KEY.has(location)) return null;
  try {
    await ensureFreshSnapshots(false);
    const snap = getLatestSnapshot(location);
    if (!snap) return null;
    return buildDailyRowsFromSnapshot(snap, Math.max(1, Math.min(31, limit)));
  } catch {
    return null;
  }
}

export async function getEngineLocations(): Promise<LocationReading[]> {
  await ensureFreshSnapshots(false);
  return DWI_LOCATIONS.map((loc) => getLatestSnapshot(loc.key))
    .filter((s): s is StoredSnapshot => s !== null)
    .map(snapshotToReading);
}

/**
 * Renvoie le relevé en direct suivi des points horaires modèle déjà écoulés
 * (strictement <= current.time), triés du plus récent au plus ancien.
 * Sert à assurer la continuité de /donnees sans inventer de valeurs lorsque
 * la collecte PostgreSQL externe est interrompue.
 */
export async function getEngineRecentReadings(
  location = "dakar",
  limit = 48,
): Promise<LocationReading[] | null> {
  const loc = LOCATION_BY_KEY.get(location);
  if (!loc) return null;
  await ensureFreshSnapshots(false);
  const snap = getLatestSnapshot(location);
  if (!snap) return [];

  const clamped = Math.max(1, Math.min(500, limit));
  const out: LocationReading[] = [snapshotToReading(snap)];
  const currentMs = Date.parse(snap.collectedAt);

  const times = snap.payload.hourly?.time ?? [];
  const temps = snap.payload.hourly?.temperature_2m ?? [];
  const hums = snap.payload.hourly?.relative_humidity_2m ?? [];
  const winds = snap.payload.hourly?.wind_speed_10m ?? [];
  const rains = snap.payload.hourly?.precipitation ?? [];

  const currentHourKey = snap.payload.current?.time?.slice(0, 13) ?? new Date().toISOString().slice(0, 13);

  for (let i = times.length - 1; i >= 0 && out.length < clamped; i--) {
    const t = times[i];
    if (!t || typeof t !== "string") continue;
    // Exclure les heures futures et l'heure courante déjà représentée par snapshotToReading.
    if (t.slice(0, 13) >= currentHourKey) continue;
    // Africa/Dakar est en UTC+0 toute l'année.
    const iso = `${t.slice(0, 16)}:00.000Z`;
    const ms = Date.parse(iso);
    if (Number.isNaN(ms) || ms >= currentMs) continue;
    out.push({
      key: loc.key,
      name: loc.name,
      latitude: loc.latitude,
      longitude: loc.longitude,
      collectedAt: iso,
      temperatureC: typeof temps[i] === "number" ? Math.round(temps[i]! * 10) / 10 : null,
      humidityPct: typeof hums[i] === "number" ? Math.round(hums[i]!) : null,
      windKmh: typeof winds[i] === "number" ? Math.round(winds[i]! * 10) / 10 : null,
      precipitationMm: typeof rains[i] === "number" ? Math.round(rains[i]! * 10) / 10 : null,
    });
  }
  return out;
}

export async function getEngineHistory(location = "dakar", limit = 48): Promise<LocationReading[] | null> {
  if (!LOCATION_BY_KEY.has(location)) return null;
  await ensureFreshSnapshots(false);
  const clamped = Math.max(1, Math.min(500, limit));
  const list = getStore().history.get(location) ?? [];
  const stored = list.slice(0, clamped).map(snapshotToReading);
  if (stored.length >= 2) return stored;
  return getEngineRecentReadings(location, clamped);
}

export async function getEngineStatus(): Promise<{
  database: string;
  readOnly: boolean;
  lastCollectedAt: string | null;
  serverTime: string;
  source: "github-feed" | "open-meteo-fallback" | null;
  feedStatus: "fresh" | "stale" | "unavailable" | null;
  feedCollectedAt: string | null;
  zonesCount: number;
  metarCount: number;
  metarLastObservedAt: string | null;
}> {
  const [, stations] = await Promise.all([
    ensureFreshSnapshots(false).catch(() => []),
    getMetarStations().catch(() => [] as MetarStation[]),
  ]);
  const store = getStore();
  const latest = getLatestSnapshot("dakar");
  const zonesCount = DWI_LOCATIONS.filter((loc) => getLatestSnapshot(loc.key) !== null).length;
  const metarLastObservedAt = stations.length
    ? stations.reduce(
        (max, s) => (s.observedAt > max ? s.observedAt : max),
        stations[0].observedAt,
      )
    : null;
  return {
    database: latest ? "connected" : "degraded",
    readOnly: process.env.DWI_READ_ONLY === "true",
    lastCollectedAt: latest ? latest.collectedAt : null,
    serverTime: new Date().toISOString(),
    source: store.source,
    feedStatus: store.feedStatus,
    feedCollectedAt: store.feedCollectedAt,
    zonesCount,
    metarCount: stations.length,
    metarLastObservedAt,
  };
}

export async function refreshEngine(): Promise<{
  collectedAt: string;
  zones: number;
  metarStations: number;
}> {
  const [snapshots, stations] = await Promise.all([
    ensureFreshSnapshots(true),
    refreshMetarStations().catch(() => [] as MetarStation[]),
  ]);
  const latestTs = snapshots.reduce(
    (max, s) => (s.collectedAt > max ? s.collectedAt : max),
    snapshots[0]?.collectedAt ?? new Date().toISOString(),
  );
  return { collectedAt: latestTs, zones: snapshots.length, metarStations: stations.length };
}

export interface ForecastVerificationRow {
  icaoId: string;
  stationLabel: string;
  zoneName: string;
  validAt: string;
  collectedAt: string;
  leadHours: number | null;
  kind: "forecast" | "estimate";
  tempModelC: number | null;
  tempObsC: number | null;
  tempErrorC: number | null;
  humidityModelPct: number | null;
  humidityObsPct: number | null;
  humidityErrorPct: number | null;
  windModelKmh: number | null;
  windObsKmh: number | null;
  windErrorKmh: number | null;
  rawOb: string | null;
}

export interface ForecastVerificationSummary {
  icaoId: string;
  stationLabel: string;
  zoneName: string;
  distanceNote: string;
  sampleCount: number;
  trueForecastCount: number;
  tempMaeC: number | null;
  tempBiasC: number | null;
  tempRmseC: number | null;
  humidityMaePct: number | null;
  humidityBiasPct: number | null;
  windMaeKmh: number | null;
  windBiasKmh: number | null;
  rows: ForecastVerificationRow[];
}

const VERIFICATION_PAIRS: { icaoId: string; zoneKey: string; distanceNote: string }[] = [
  { icaoId: "GOOY", zoneKey: "yoff", distanceNote: "Même secteur (~1 km)" },
  { icaoId: "GOBD", zoneKey: "rufisque", distanceNote: "Diass (~22 km à l’est de Rufisque)" },
];

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

function mae(values: number[]): number | null {
  if (!values.length) return null;
  return Math.round((values.reduce((a, b) => a + Math.abs(b), 0) / values.length) * 10) / 10;
}

function rmse(values: number[]): number | null {
  if (!values.length) return null;
  return Math.round(Math.sqrt(values.reduce((a, b) => a + b * b, 0) / values.length) * 10) / 10;
}

function roundDiff(model: number | null, obs: number | null): number | null {
  if (model === null || obs === null) return null;
  return Math.round((model - obs) * 10) / 10;
}

function toHourlyKeyUtc(iso: string): string {
  // Africa/Dakar is UTC+0 year-round, so Open-Meteo local hourly timestamps map directly to UTC YYYY-MM-DDTHH:00.
  return iso.slice(0, 13) + ":00";
}

function extractHourlyAt(
  snapshot: StoredSnapshot,
  hourKeyUtc: string,
): { temp: number | null; rh: number | null; wind: number | null } | null {
  const times = snapshot.payload.hourly?.time;
  if (!times) return null;
  const idx = times.findIndex((t) => t.slice(0, 13) + ":00" === hourKeyUtc);
  if (idx === -1) return null;
  const temp = snapshot.payload.hourly?.temperature_2m?.[idx];
  const rh = snapshot.payload.hourly?.relative_humidity_2m?.[idx];
  const wind = snapshot.payload.hourly?.wind_speed_10m?.[idx];
  return {
    temp: typeof temp === "number" ? Math.round(temp * 10) / 10 : null,
    rh: typeof rh === "number" ? Math.round(rh) : null,
    wind: typeof wind === "number" ? Math.round(wind * 10) / 10 : null,
  };
}

export async function getForecastVerification(
  observations: {
    icaoId: string;
    label: string;
    observedAt: string;
    temperatureC: number | null;
    humidityPct: number | null;
    windKmh: number | null;
    rawOb: string | null;
  }[],
): Promise<ForecastVerificationSummary[]> {
  await ensureFreshSnapshots(false);
  const store = getStore();
  const summaries: ForecastVerificationSummary[] = [];

  for (const pair of VERIFICATION_PAIRS) {
    const loc = LOCATION_BY_KEY.get(pair.zoneKey);
    const snapshots = store.history.get(pair.zoneKey) ?? [];
    if (!loc || !snapshots.length) continue;

    // Keep top-of-hour (:00) observations so validAt aligns exactly with Open-Meteo hourly steps.
    const hourlyObs = new Map<string, (typeof observations)[number]>();
    for (const obs of observations) {
      if (obs.icaoId !== pair.icaoId) continue;
      if (obs.observedAt.slice(14, 16) !== "00") continue;
      const key = toHourlyKeyUtc(obs.observedAt);
      if (!hourlyObs.has(key)) hourlyObs.set(key, obs);
    }

    const sortedKeys = Array.from(hourlyObs.keys()).sort((a, b) => b.localeCompare(a));
    const rows: ForecastVerificationRow[] = [];

    for (const hourKey of sortedKeys) {
      const obs = hourlyObs.get(hourKey)!;
      const validMs = Date.parse(obs.observedAt);

      // Prefer the earliest archived snapshot collected strictly BEFORE validAt (true forecast).
      const priorSnapshots = snapshots
        .filter((s) => Date.parse(s.collectedAt) < validMs)
        .sort((a, b) => Date.parse(a.collectedAt) - Date.parse(b.collectedAt));

      let chosen: StoredSnapshot | null = null;
      let values: { temp: number | null; rh: number | null; wind: number | null } | null = null;
      let kind: "forecast" | "estimate" = "estimate";

      for (const snap of priorSnapshots) {
        const extracted = extractHourlyAt(snap, hourKey);
        if (extracted) {
          chosen = snap;
          values = extracted;
          kind = "forecast";
          break;
        }
      }

      if (!chosen || !values) {
        const fallback = extractHourlyAt(snapshots[0], hourKey);
        if (!fallback) continue;
        chosen = snapshots[0];
        values = fallback;
        kind = "estimate";
      }

      const collectedMs = Date.parse(chosen.collectedAt);
      const leadHours =
        kind === "forecast" ? Math.max(0, Math.round((validMs - collectedMs) / 3_600_000)) : null;

      rows.push({
        icaoId: pair.icaoId,
        stationLabel: obs.label,
        zoneName: loc.name,
        validAt: obs.observedAt,
        collectedAt: chosen.collectedAt,
        leadHours,
        kind,
        tempModelC: values.temp,
        tempObsC: obs.temperatureC,
        tempErrorC: roundDiff(values.temp, obs.temperatureC),
        humidityModelPct: values.rh,
        humidityObsPct: obs.humidityPct,
        humidityErrorPct: roundDiff(values.rh, obs.humidityPct),
        windModelKmh: values.wind,
        windObsKmh: obs.windKmh,
        windErrorKmh: roundDiff(values.wind, obs.windKmh),
        rawOb: obs.rawOb,
      });
    }

    const tempErrs = rows.flatMap((r) => (r.tempErrorC === null ? [] : [r.tempErrorC]));
    const rhErrs = rows.flatMap((r) => (r.humidityErrorPct === null ? [] : [r.humidityErrorPct]));
    const windErrs = rows.flatMap((r) => (r.windErrorKmh === null ? [] : [r.windErrorKmh]));

    summaries.push({
      icaoId: pair.icaoId,
      stationLabel: rows[0]?.stationLabel ?? pair.icaoId,
      zoneName: loc.name,
      distanceNote: pair.distanceNote,
      sampleCount: rows.length,
      trueForecastCount: rows.filter((r) => r.kind === "forecast").length,
      tempMaeC: mae(tempErrs),
      tempBiasC: mean(tempErrs),
      tempRmseC: rmse(tempErrs),
      humidityMaePct: mae(rhErrs),
      humidityBiasPct: mean(rhErrs),
      windMaeKmh: mae(windErrs),
      windBiasKmh: mean(windErrs),
      rows,
    });
  }

  return summaries;
}
