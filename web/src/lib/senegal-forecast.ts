import type { ConditionCode } from "./types";

export type LocationTier = "dakar" | "senegal" | "neighbor" | "africa";

export interface ForecastLocationMeta {
  key: string;
  name: string;
  region: string;
  country: string;
  tier: LocationTier;
  /** Lower number = higher display priority when resolving overlaps. */
  priority: number;
  /** Minimum zoom level where this label can appear (0 = visible everywhere). */
  minZoom: number;
  lat: number;
  lon: number;
}

export const FORECAST_LOCATIONS: ForecastLocationMeta[] = [
  // ---------- 1. Dakar & agglomération (16 zones, priorité maximale) ----------
  { key: "dakar", name: "Dakar", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 1, minZoom: 0, lat: 14.6937, lon: -17.4441 },
  { key: "plateau", name: "Plateau", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 2, minZoom: 11.4, lat: 14.6708, lon: -17.4381 },
  { key: "medina", name: "Médina", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 4, minZoom: 12.1, lat: 14.6825, lon: -17.4519 },
  { key: "fann", name: "Fann", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 4, minZoom: 12.2, lat: 14.6948, lon: -17.4689 },
  { key: "ouakam", name: "Ouakam", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 3, minZoom: 11.5, lat: 14.7219, lon: -17.4936 },
  { key: "yoff", name: "Yoff", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 2, minZoom: 10.6, lat: 14.7495, lon: -17.4744 },
  { key: "ngor", name: "Ngor", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 4, minZoom: 12.0, lat: 14.7485, lon: -17.5152 },
  { key: "almadies", name: "Almadies", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 2, minZoom: 10.4, lat: 14.744, lon: -17.524 },
  { key: "parcelles-assainies", name: "Parcelles Assainies", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 3, minZoom: 11.4, lat: 14.7642, lon: -17.4455 },
  { key: "grand-yoff", name: "Grand Yoff", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 4, minZoom: 12.0, lat: 14.731, lon: -17.452 },
  { key: "pikine", name: "Pikine", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 2, minZoom: 10.2, lat: 14.755, lon: -17.391 },
  { key: "guediawaye", name: "Guédiawaye", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 3, minZoom: 11.0, lat: 14.7764, lon: -17.3982 },
  { key: "keur-massar", name: "Keur Massar", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 3, minZoom: 10.8, lat: 14.7828, lon: -17.3113 },
  { key: "rufisque", name: "Rufisque", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 2, minZoom: 9.5, lat: 14.7167, lon: -17.2667 },
  { key: "bargny", name: "Bargny", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 4, minZoom: 11.4, lat: 14.6956, lon: -17.2292 },
  { key: "diamniadio", name: "Diamniadio", region: "Dakar", country: "Sénégal", tier: "dakar", priority: 3, minZoom: 10.3, lat: 14.725, lon: -17.185 },

  // ---------- 2. Autres villes du Sénégal (20 villes) ----------
  { key: "thies", name: "Thiès", region: "Thiès", country: "Sénégal", tier: "senegal", priority: 5, minZoom: 7.4, lat: 14.791, lon: -16.9359 },
  { key: "mbour", name: "Mbour", region: "Thiès", country: "Sénégal", tier: "senegal", priority: 6, minZoom: 7.9, lat: 14.4167, lon: -16.9667 },
  { key: "saly", name: "Saly", region: "Thiès", country: "Sénégal", tier: "senegal", priority: 8, minZoom: 9.5, lat: 14.4472, lon: -17.0222 },
  { key: "tivaouane", name: "Tivaouane", region: "Thiès", country: "Sénégal", tier: "senegal", priority: 8, minZoom: 9.0, lat: 14.95, lon: -16.8167 },
  { key: "saint-louis", name: "Saint-Louis", region: "Saint-Louis", country: "Sénégal", tier: "senegal", priority: 5, minZoom: 5.5, lat: 16.0179, lon: -16.4896 },
  { key: "richard-toll", name: "Richard-Toll", region: "Saint-Louis", country: "Sénégal", tier: "senegal", priority: 8, minZoom: 7.8, lat: 16.4625, lon: -15.7008 },
  { key: "podor", name: "Podor", region: "Saint-Louis", country: "Sénégal", tier: "senegal", priority: 8, minZoom: 7.6, lat: 16.6528, lon: -14.9589 },
  { key: "louga", name: "Louga", region: "Louga", country: "Sénégal", tier: "senegal", priority: 7, minZoom: 7.3, lat: 15.6144, lon: -16.2287 },
  { key: "touba", name: "Touba", region: "Diourbel", country: "Sénégal", tier: "senegal", priority: 5, minZoom: 5.8, lat: 14.8653, lon: -15.8763 },
  { key: "diourbel", name: "Diourbel", region: "Diourbel", country: "Sénégal", tier: "senegal", priority: 7, minZoom: 7.8, lat: 14.655, lon: -16.2314 },
  { key: "kaolack", name: "Kaolack", region: "Kaolack", country: "Sénégal", tier: "senegal", priority: 5, minZoom: 5.8, lat: 14.152, lon: -16.0726 },
  { key: "fatick", name: "Fatick", region: "Fatick", country: "Sénégal", tier: "senegal", priority: 7, minZoom: 8.1, lat: 14.339, lon: -16.411 },
  { key: "kaffrine", name: "Kaffrine", region: "Kaffrine", country: "Sénégal", tier: "senegal", priority: 7, minZoom: 7.4, lat: 14.1059, lon: -15.5508 },
  { key: "matam", name: "Matam", region: "Matam", country: "Sénégal", tier: "senegal", priority: 6, minZoom: 6.4, lat: 15.6559, lon: -13.2554 },
  { key: "tambacounda", name: "Tambacounda", region: "Tambacounda", country: "Sénégal", tier: "senegal", priority: 5, minZoom: 5.6, lat: 13.7707, lon: -13.6673 },
  { key: "kedougou", name: "Kédougou", region: "Kédougou", country: "Sénégal", tier: "senegal", priority: 6, minZoom: 6.8, lat: 12.5605, lon: -12.1747 },
  { key: "kolda", name: "Kolda", region: "Kolda", country: "Sénégal", tier: "senegal", priority: 6, minZoom: 6.3, lat: 12.8939, lon: -14.9413 },
  { key: "sedhiou", name: "Sédhiou", region: "Sédhiou", country: "Sénégal", tier: "senegal", priority: 7, minZoom: 7.7, lat: 12.7081, lon: -15.5569 },
  { key: "ziguinchor", name: "Ziguinchor", region: "Ziguinchor", country: "Sénégal", tier: "senegal", priority: 5, minZoom: 5.7, lat: 12.5681, lon: -16.2719 },
  { key: "cap-skirring", name: "Cap Skirring", region: "Ziguinchor", country: "Sénégal", tier: "senegal", priority: 8, minZoom: 8.2, lat: 12.3931, lon: -16.7433 },

  // ---------- 3. Pays voisins (priorité inférieure au Sénégal) ----------
  { key: "serekunda", name: "Serekunda", region: "Banjul", country: "Gambie", tier: "neighbor", priority: 10, minZoom: 6.2, lat: 13.4383, lon: -16.6781 },
  { key: "nouakchott", name: "Nouakchott", region: "Nouakchott", country: "Mauritanie", tier: "neighbor", priority: 10, minZoom: 4.0, lat: 18.0735, lon: -15.9582 },
  { key: "kaedi", name: "Kaédi", region: "Gorgol", country: "Mauritanie", tier: "neighbor", priority: 11, minZoom: 6.0, lat: 16.1503, lon: -13.5037 },
  { key: "kayes", name: "Kayes", region: "Kayes", country: "Mali", tier: "neighbor", priority: 10, minZoom: 5.4, lat: 14.4469, lon: -11.4445 },
  { key: "bamako", name: "Bamako", region: "Bamako", country: "Mali", tier: "neighbor", priority: 11, minZoom: 3.5, lat: 12.6392, lon: -8.0029 },
  { key: "bissau", name: "Bissau", region: "Bissau", country: "Guinée-Bissau", tier: "neighbor", priority: 10, minZoom: 5.6, lat: 11.8817, lon: -15.6178 },
  { key: "conakry", name: "Conakry", region: "Conakry", country: "Guinée", tier: "neighbor", priority: 11, minZoom: 4.5, lat: 9.6412, lon: -13.5784 },

  // ---------- 4. Continent africain (visible au dézoom) ----------
  { key: "abidjan", name: "Abidjan", region: "Lagunes", country: "Côte d’Ivoire", tier: "africa", priority: 13, minZoom: 2.5, lat: 5.36, lon: -4.0083 },
  { key: "casablanca", name: "Casablanca", region: "Casablanca", country: "Maroc", tier: "africa", priority: 13, minZoom: 2.0, lat: 33.5731, lon: -7.5898 },
  { key: "lagos", name: "Lagos", region: "Lagos", country: "Nigeria", tier: "africa", priority: 13, minZoom: 2.0, lat: 6.5244, lon: 3.3792 },
];

export type WeatherGlyph = "sunny" | "clear-night" | "partly" | "partly-night" | "cloudy" | "fog" | "rain" | "storm";

export interface HourlyForecastPoint {
  time: string;
  date: string;
  tempC: number | null;
  rhPct: number | null;
  precipMm: number | null;
  precipProbPct: number | null;
  code: number | null;
  condition: ConditionCode;
  glyph: WeatherGlyph;
  conditionLabel: string;
  isDay: boolean;
  cloudPct: number | null;
  windKmh: number | null;
  windGustsKmh: number | null;
  windDirDeg: number | null;
  windDirLabel: string | null;
  uv: number | null;
}

export interface DailyForecastItem {
  date: string;
  dayShort: string;
  dayLabel: string;
  dateTab: string;
  longLabel: string;
  code: number | null;
  condition: ConditionCode;
  glyph: WeatherGlyph;
  conditionLabel: string;
  maxC: number | null;
  minC: number | null;
  sunrise: string | null;
  sunset: string | null;
  sunshineHours: number | null;
  uvMax: number | null;
  rainMm: number | null;
  rainProbPct: number | null;
  windMaxKmh: number | null;
  windGustsMaxKmh: number | null;
  windDirDeg: number | null;
  windDirLabel: string | null;
}

export interface CitySummaryForecast extends ForecastLocationMeta {
  current: {
    time: string;
    tempC: number | null;
    feelsLikeC: number | null;
    rhPct: number | null;
    precipMm: number | null;
    code: number | null;
    condition: ConditionCode;
    glyph: WeatherGlyph;
    conditionLabel: string;
    isDay: boolean;
    cloudPct: number | null;
    pressureHpa: number | null;
    windKmh: number | null;
    windGustsKmh: number | null;
    windDirDeg: number | null;
    windDirLabel: string | null;
  };
  daily: DailyForecastItem[];
}

export interface RadarFrame {
  time: number;
  path: string;
  kind: "past" | "nowcast";
}

export interface RadarMetadata {
  host: string;
  generated: number;
  frames: RadarFrame[];
}

export interface MoonInfo {
  phaseLabel: string;
  shortLabel: string;
  illuminationPct: number;
}

export interface ForecastMapPayload {
  fetchedAt: string;
  cities: CitySummaryForecast[];
  /** Prévisions horaires sur 10 jours préchargées pour Dakar (zéro latence à l'ouverture). */
  initialHourly: { cityKey: string; hourly: HourlyForecastPoint[] };
  radar: RadarMetadata | null;
  moon: MoonInfo;
}

interface OpenMeteoForecastItem {
  location_id?: number;
  current?: {
    time?: string;
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    apparent_temperature?: number | null;
    precipitation?: number | null;
    weather_code?: number | null;
    cloud_cover?: number | null;
    surface_pressure?: number | null;
    wind_speed_10m?: number | null;
    wind_gusts_10m?: number | null;
    wind_direction_10m?: number | null;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: (number | null)[];
    relative_humidity_2m?: (number | null)[];
    precipitation?: (number | null)[];
    precipitation_probability?: (number | null)[];
    weather_code?: (number | null)[];
    cloud_cover?: (number | null)[];
    wind_speed_10m?: (number | null)[];
    wind_gusts_10m?: (number | null)[];
    wind_direction_10m?: (number | null)[];
    uv_index?: (number | null)[];
  };
  daily?: {
    time?: string[];
    weather_code?: (number | null)[];
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
    sunrise?: (string | null)[];
    sunset?: (string | null)[];
    sunshine_duration?: (number | null)[];
    uv_index_max?: (number | null)[];
    precipitation_sum?: (number | null)[];
    precipitation_probability_max?: (number | null)[];
    wind_speed_10m_max?: (number | null)[];
    wind_gusts_10m_max?: (number | null)[];
    wind_direction_10m_dominant?: (number | null)[];
  };
}

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";
const RAINVIEWER_URL = "https://api.rainviewer.com/public/weather-maps.json";
const FORECAST_CACHE_TTL_MS = 15 * 60 * 1000;
const RADAR_CACHE_TTL_MS = 5 * 60 * 1000;
const COMPASS_FR = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO",
];
const DAY_SHORT_2 = ["DI", "LU", "MA", "ME", "JE", "VE", "SA"];
const DAY_SHORT_FR = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
const DAY_LONG_FR = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MONTH_LONG_FR = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

function conditionFromWmo(code: number | null | undefined): ConditionCode {
  if (typeof code !== "number") return "partly";
  const c = Math.trunc(code);
  if (c === 0 || c === 1) return "sunny";
  if (c === 2) return "partly";
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(c)) return "rain";
  if ([95, 96, 99].includes(c)) return "storm";
  return "cloudy";
}

function wmoLabelFr(code: number | null | undefined): string {
  if (typeof code !== "number") return "Conditions indéterminées";
  const c = Math.trunc(code);
  if (c === 0) return "Ensoleillé";
  if (c === 1) return "Quelques rares nuages";
  if (c === 2) return "Partiellement nuageux";
  if (c === 3) return "Nuageux";
  if (c === 45 || c === 48) return "Brouillard";
  if (c >= 51 && c <= 57) return "Bruine";
  if (c === 61 || c === 66) return "Pluie faible";
  if (c === 63) return "Pluie modérée";
  if (c === 65 || c === 67) return "Forte pluie";
  if (c >= 80 && c <= 82) return "Averses";
  if (c >= 95) return "Orage";
  return "Nuageux";
}

function glyphFromWmo(code: number | null | undefined, isDay: boolean): WeatherGlyph {
  if (typeof code !== "number") return isDay ? "partly" : "partly-night";
  const c = Math.trunc(code);
  if (c === 0 || c === 1) return isDay ? "sunny" : "clear-night";
  if (c === 2) return isDay ? "partly" : "partly-night";
  if (c === 45 || c === 48) return "fog";
  if (c >= 95) return "storm";
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(c)) return "rain";
  return "cloudy";
}

function compassFr(degrees: number | null | undefined): string | null {
  if (typeof degrees !== "number" || !Number.isFinite(degrees)) return null;
  const normalized = ((degrees % 360) + 360) % 360;
  return COMPASS_FR[Math.round(normalized / 22.5) % 16];
}

function numOrNull(v: unknown, digits = 1): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  const factor = 10 ** digits;
  return Math.round(v * factor) / factor;
}

function isDayHour(isoTime: string, sunrise?: string | null, sunset?: string | null): boolean {
  const hhmm = isoTime.slice(11, 16);
  const rise = sunrise ? sunrise.slice(11, 16) : "07:00";
  const set = sunset ? sunset.slice(11, 16) : "19:00";
  return hhmm >= rise && hhmm < set;
}

function buildDateLabels(isoDate: string, idx: number): {
  dayShort: string;
  dayLabel: string;
  dateTab: string;
  longLabel: string;
} {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wd = dt.getUTCDay();
  const dd = String(d).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  return {
    dayShort: DAY_SHORT_2[wd],
    dayLabel: `${DAY_SHORT_FR[wd]} ${dd}.${mm}.`,
    dateTab: idx === 0 ? "Aujourd'hui" : idx === 1 ? "Demain" : `${dd}.${mm}.`,
    longLabel: `${DAY_LONG_FR[wd]} ${d} ${MONTH_LONG_FR[m - 1]}`,
  };
}

export function computeMoonPhase(date = new Date()): MoonInfo {
  const synodicMs = 29.53058867 * 86_400_000;
  const epochMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  const cycle = (((date.getTime() - epochMs) % synodicMs) + synodicMs) % synodicMs;
  const age = cycle / synodicMs;
  const illuminationPct = Math.round(((1 - Math.cos(age * 2 * Math.PI)) / 2) * 100);

  if (age < 0.03 || age >= 0.97) return { phaseLabel: "Nouvelle lune", shortLabel: "Nouvelle lune", illuminationPct };
  if (age < 0.22) return { phaseLabel: "Premier croissant", shortLabel: "Croissant", illuminationPct };
  if (age < 0.28) return { phaseLabel: "Premier quartier", shortLabel: "1er quartier", illuminationPct };
  if (age < 0.47) return { phaseLabel: "Gibbeuse croissante", shortLabel: "Croissante", illuminationPct };
  if (age < 0.53) return { phaseLabel: "Pleine lune", shortLabel: "Pleine lune", illuminationPct };
  if (age < 0.72) return { phaseLabel: "Gibbeuse décroissante", shortLabel: "Décroissante", illuminationPct };
  if (age < 0.78) return { phaseLabel: "Dernier quartier", shortLabel: "Dern. quartier", illuminationPct };
  return { phaseLabel: "Dernier croissant", shortLabel: "Décroissant", illuminationPct };
}

interface StoredSummaryBundle {
  fetchedAt: string;
  cities: CitySummaryForecast[];
  sunByKey: Map<string, Map<string, { rise: string | null; set: string | null }>>;
}

interface CacheEntry<T> {
  fetchedAt: number;
  data: T;
}

const LOCATION_BY_KEY = new Map(FORECAST_LOCATIONS.map((c) => [c.key, c]));
const SUMMARY_BATCH_SIZE = 23;
const OPEN_METEO_TIMEOUT_MS = 10_000;
const OPEN_METEO_MAX_ATTEMPTS = 2;

const globalForForecast = globalThis as typeof globalThis & {
  __dwiSummaryForecastCacheV2?: CacheEntry<StoredSummaryBundle>;
  __dwiSummaryInFlightV2?: Promise<StoredSummaryBundle>;
  __dwiCityHourlyCacheV2?: Map<string, CacheEntry<HourlyForecastPoint[]>>;
  __dwiCityHourlyInFlightV2?: Map<string, Promise<HourlyForecastPoint[]>>;
  __dwiRadarCacheV2?: CacheEntry<RadarMetadata | null>;
};

function getHourlyCacheMap(): Map<string, CacheEntry<HourlyForecastPoint[]>> {
  if (!globalForForecast.__dwiCityHourlyCacheV2) {
    globalForForecast.__dwiCityHourlyCacheV2 = new Map();
  }
  return globalForForecast.__dwiCityHourlyCacheV2;
}

function getHourlyInFlightMap(): Map<string, Promise<HourlyForecastPoint[]>> {
  if (!globalForForecast.__dwiCityHourlyInFlightV2) {
    globalForForecast.__dwiCityHourlyInFlightV2 = new Map();
  }
  return globalForForecast.__dwiCityHourlyInFlightV2;
}

function safeErrorLabel(err: unknown): string {
  if (err instanceof Error) return `${err.name}: ${err.message}`;
  return String(err);
}

function parseRetryAfterMs(headerVal: string | null): number {
  if (!headerVal) return 600;
  const secs = Number(headerVal);
  if (Number.isFinite(secs) && secs >= 0) {
    return Math.min(Math.max(Math.round(secs * 1000), 300), 2000);
  }
  return 600;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJsonWithRetry<T>(url: string, label: string): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= OPEN_METEO_MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(OPEN_METEO_TIMEOUT_MS),
      });
      if (res.ok) {
        return (await res.json()) as T;
      }
      lastError = new Error(`HTTP ${res.status}`);
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt === OPEN_METEO_MAX_ATTEMPTS) {
        throw lastError;
      }
      await sleep(parseRetryAfterMs(res.headers.get("retry-after")));
    } catch (err) {
      lastError = err;
      if (attempt === OPEN_METEO_MAX_ATTEMPTS) {
        console.error(`[DWI forecast-map] ${label} échec définitif: ${safeErrorLabel(err)}`);
        throw err;
      }
      await sleep(450 * attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`${label} échec`);
}

async function fetchRadarMetadata(force = false): Promise<RadarMetadata | null> {
  const cached = globalForForecast.__dwiRadarCacheV2;
  if (!force && cached && Date.now() - cached.fetchedAt < RADAR_CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const res = await fetch(RAINVIEWER_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return cached?.data ?? null;
    const json = (await res.json()) as {
      host?: string;
      generated?: number;
      radar?: {
        past?: { time: number; path: string }[];
        nowcast?: { time: number; path: string }[];
      };
    };
    if (!json.host || !json.radar) return cached?.data ?? null;
    const frames: RadarFrame[] = [
      ...(json.radar.past ?? []).slice(-6).map((f) => ({ time: f.time, path: f.path, kind: "past" as const })),
      ...(json.radar.nowcast ?? []).slice(0, 4).map((f) => ({ time: f.time, path: f.path, kind: "nowcast" as const })),
    ];
    const data: RadarMetadata = {
      host: json.host,
      generated: typeof json.generated === "number" ? json.generated : Math.floor(Date.now() / 1000),
      frames,
    };
    globalForForecast.__dwiRadarCacheV2 = { fetchedAt: Date.now(), data };
    return data;
  } catch {
    return cached?.data ?? null;
  }
}

function buildSummaryUrl(batch: ForecastLocationMeta[]): string {
  const url = new URL(OPEN_METEO_URL);
  url.searchParams.set("latitude", batch.map((c) => c.lat).join(","));
  url.searchParams.set("longitude", batch.map((c) => c.lon).join(","));
  url.searchParams.set(
    "current",
    "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m",
  );
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,sunshine_duration,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant",
  );
  url.searchParams.set("forecast_days", "10");
  url.searchParams.set("wind_speed_unit", "kmh");
  url.searchParams.set("timezone", "Africa/Dakar");
  return url.toString();
}

function buildHourlyUrl(meta: ForecastLocationMeta): string {
  const url = new URL(OPEN_METEO_URL);
  url.searchParams.set("latitude", String(meta.lat));
  url.searchParams.set("longitude", String(meta.lon));
  url.searchParams.set(
    "hourly",
    "temperature_2m,relative_humidity_2m,precipitation,precipitation_probability,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index",
  );
  url.searchParams.set("daily", "sunrise,sunset");
  url.searchParams.set("forecast_days", "10");
  url.searchParams.set("wind_speed_unit", "kmh");
  url.searchParams.set("timezone", "Africa/Dakar");
  return url.toString();
}

function parseSummaryBatch(
  batch: ForecastLocationMeta[],
  rawJson: OpenMeteoForecastItem | OpenMeteoForecastItem[],
): {
  cities: CitySummaryForecast[];
  sunByKey: Map<string, Map<string, { rise: string | null; set: string | null }>>;
} {
  const list = Array.isArray(rawJson) ? rawJson : [rawJson];
  const indexed = new Map<number, OpenMeteoForecastItem>();
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    indexed.set(typeof item.location_id === "number" ? item.location_id : i, item);
  }

  const cities: CitySummaryForecast[] = [];
  const sunByKey = new Map<string, Map<string, { rise: string | null; set: string | null }>>();

  for (let i = 0; i < batch.length; i++) {
    const meta = batch[i];
    const item = indexed.get(i);
    const cur = item?.current;
    const curTime = cur?.time;
    if (!cur || !curTime) continue;

    const dTimes = item?.daily?.time ?? [];
    const daily: DailyForecastItem[] = [];
    const sunByDate = new Map<string, { rise: string | null; set: string | null }>();

    for (let d = 0; d < dTimes.length; d++) {
      const isoDate = dTimes[d];
      const labels = buildDateLabels(isoDate, d);
      const code = numOrNull(item?.daily?.weather_code?.[d], 0);
      const condition = conditionFromWmo(code);
      const rise = item?.daily?.sunrise?.[d] ?? null;
      const set = item?.daily?.sunset?.[d] ?? null;
      sunByDate.set(isoDate, { rise, set });
      const sunSec = item?.daily?.sunshine_duration?.[d];
      const windDir = numOrNull(item?.daily?.wind_direction_10m_dominant?.[d], 0);

      daily.push({
        date: isoDate,
        ...labels,
        code,
        condition,
        glyph: glyphFromWmo(code, true),
        conditionLabel: wmoLabelFr(code),
        maxC: numOrNull(item?.daily?.temperature_2m_max?.[d], 0),
        minC: numOrNull(item?.daily?.temperature_2m_min?.[d], 0),
        sunrise: rise,
        sunset: set,
        sunshineHours:
          typeof sunSec === "number" && Number.isFinite(sunSec)
            ? Math.round((sunSec / 3600) * 10) / 10
            : null,
        uvMax: numOrNull(item?.daily?.uv_index_max?.[d], 1),
        rainMm: numOrNull(item?.daily?.precipitation_sum?.[d], 1),
        rainProbPct: numOrNull(item?.daily?.precipitation_probability_max?.[d], 0),
        windMaxKmh: numOrNull(item?.daily?.wind_speed_10m_max?.[d], 0),
        windGustsMaxKmh: numOrNull(item?.daily?.wind_gusts_10m_max?.[d], 0),
        windDirDeg: windDir,
        windDirLabel: compassFr(windDir),
      });
    }

    sunByKey.set(meta.key, sunByDate);
    const todaySun = sunByDate.get(curTime.slice(0, 10));
    const curIsDay = isDayHour(curTime, todaySun?.rise, todaySun?.set);
    const curCode = numOrNull(cur.weather_code, 0);
    const curWindDir = numOrNull(cur.wind_direction_10m, 0);

    cities.push({
      ...meta,
      current: {
        time: curTime,
        tempC: numOrNull(cur.temperature_2m, 1),
        feelsLikeC: numOrNull(cur.apparent_temperature, 1),
        rhPct: numOrNull(cur.relative_humidity_2m, 0),
        precipMm: numOrNull(cur.precipitation, 1),
        code: curCode,
        condition: conditionFromWmo(curCode),
        glyph: glyphFromWmo(curCode, curIsDay),
        conditionLabel: wmoLabelFr(curCode),
        isDay: curIsDay,
        cloudPct: numOrNull(cur.cloud_cover, 0),
        pressureHpa: numOrNull(cur.surface_pressure, 0),
        windKmh: numOrNull(cur.wind_speed_10m, 0),
        windGustsKmh: numOrNull(cur.wind_gusts_10m, 0),
        windDirDeg: curWindDir,
        windDirLabel: compassFr(curWindDir),
      },
      daily,
    });
  }

  return { cities, sunByKey };
}

function parseHourlyItem(
  item: OpenMeteoForecastItem,
  fallbackSun?: Map<string, { rise: string | null; set: string | null }>,
): HourlyForecastPoint[] {
  const sunByDate = new Map<string, { rise: string | null; set: string | null }>(fallbackSun);
  const dTimes = item.daily?.time ?? [];
  for (let d = 0; d < dTimes.length; d++) {
    sunByDate.set(dTimes[d], {
      rise: item.daily?.sunrise?.[d] ?? null,
      set: item.daily?.sunset?.[d] ?? null,
    });
  }

  const hTimes = item.hourly?.time ?? [];
  const hourly: HourlyForecastPoint[] = [];
  for (let h = 0; h < hTimes.length; h++) {
    const t = hTimes[h];
    const date = t.slice(0, 10);
    const sun = sunByDate.get(date);
    const isDay = isDayHour(t, sun?.rise, sun?.set);
    const code = numOrNull(item.hourly?.weather_code?.[h], 0);
    const dirDeg = numOrNull(item.hourly?.wind_direction_10m?.[h], 0);
    hourly.push({
      time: t,
      date,
      tempC: numOrNull(item.hourly?.temperature_2m?.[h], 1),
      rhPct: numOrNull(item.hourly?.relative_humidity_2m?.[h], 0),
      precipMm: numOrNull(item.hourly?.precipitation?.[h], 1),
      precipProbPct: numOrNull(item.hourly?.precipitation_probability?.[h], 0),
      code,
      condition: conditionFromWmo(code),
      glyph: glyphFromWmo(code, isDay),
      conditionLabel: wmoLabelFr(code),
      isDay,
      cloudPct: numOrNull(item.hourly?.cloud_cover?.[h], 0),
      windKmh: numOrNull(item.hourly?.wind_speed_10m?.[h], 0),
      windGustsKmh: numOrNull(item.hourly?.wind_gusts_10m?.[h], 0),
      windDirDeg: dirDeg,
      windDirLabel: compassFr(dirDeg),
      uv: numOrNull(item.hourly?.uv_index?.[h], 1),
    });
  }
  return hourly;
}

async function fetchSummaryBundle(force = false): Promise<StoredSummaryBundle> {
  const cached = globalForForecast.__dwiSummaryForecastCacheV2;
  if (!force && cached && Date.now() - cached.fetchedAt < FORECAST_CACHE_TTL_MS) {
    return cached.data;
  }
  if (!force && globalForForecast.__dwiSummaryInFlightV2) {
    return globalForForecast.__dwiSummaryInFlightV2;
  }

  const run = (async (): Promise<StoredSummaryBundle> => {
    const batches: ForecastLocationMeta[][] = [];
    for (let i = 0; i < FORECAST_LOCATIONS.length; i += SUMMARY_BATCH_SIZE) {
      batches.push(FORECAST_LOCATIONS.slice(i, i + SUMMARY_BATCH_SIZE));
    }

    const settled = await Promise.allSettled(
      batches.map((batch, idx) =>
        fetchJsonWithRetry<OpenMeteoForecastItem | OpenMeteoForecastItem[]>(
          buildSummaryUrl(batch),
          `summary-batch-${idx + 1}`,
        ).then((json) => parseSummaryBatch(batch, json)),
      ),
    );

    const byKey = new Map<string, CitySummaryForecast>();
    const sunByKey = new Map<string, Map<string, { rise: string | null; set: string | null }>>();
    let freshCitiesCount = 0;

    for (const res of settled) {
      if (res.status === "fulfilled") {
        freshCitiesCount += res.value.cities.length;
        for (const c of res.value.cities) byKey.set(c.key, c);
        for (const [k, v] of res.value.sunByKey) sunByKey.set(k, v);
      }
    }

    if (freshCitiesCount === 0) {
      if (cached) return cached.data;
      const firstErr = settled.find((s): s is PromiseRejectedResult => s.status === "rejected");
      throw firstErr?.reason ?? new Error("Open-Meteo indisponible");
    }

    // Preserve any previously cached cities if one batch partially failed.
    if (cached && byKey.size < FORECAST_LOCATIONS.length) {
      for (const prevCity of cached.data.cities) {
        if (!byKey.has(prevCity.key)) byKey.set(prevCity.key, prevCity);
      }
      for (const [k, v] of cached.data.sunByKey) {
        if (!sunByKey.has(k)) sunByKey.set(k, v);
      }
    }

    const orderedCities: CitySummaryForecast[] = [];
    for (const meta of FORECAST_LOCATIONS) {
      const found = byKey.get(meta.key);
      if (found) orderedCities.push(found);
    }

    const data: StoredSummaryBundle = {
      fetchedAt: new Date().toISOString(),
      cities: orderedCities,
      sunByKey,
    };

    // Only extend full TTL when all batches succeeded; otherwise keep short-lived cache for retry.
    const allOk = settled.every((s) => s.status === "fulfilled");
    globalForForecast.__dwiSummaryForecastCacheV2 = {
      fetchedAt: allOk ? Date.now() : Date.now() - FORECAST_CACHE_TTL_MS + 60_000,
      data,
    };
    return data;
  })();

  globalForForecast.__dwiSummaryInFlightV2 = run;
  try {
    return await run;
  } finally {
    if (globalForForecast.__dwiSummaryInFlightV2 === run) {
      delete globalForForecast.__dwiSummaryInFlightV2;
    }
  }
}

async function fetchCityHourly(cityKey: string, force = false): Promise<HourlyForecastPoint[]> {
  const meta = LOCATION_BY_KEY.get(cityKey);
  if (!meta) return [];

  const cacheMap = getHourlyCacheMap();
  const cached = cacheMap.get(cityKey);
  if (!force && cached && Date.now() - cached.fetchedAt < FORECAST_CACHE_TTL_MS) {
    return cached.data;
  }

  const inFlightMap = getHourlyInFlightMap();
  const existing = inFlightMap.get(cityKey);
  if (!force && existing) {
    return existing;
  }

  const run = (async (): Promise<HourlyForecastPoint[]> => {
    try {
      const raw = await fetchJsonWithRetry<OpenMeteoForecastItem>(
        buildHourlyUrl(meta),
        `hourly-${cityKey}`,
      );
      const fallbackSun = globalForForecast.__dwiSummaryForecastCacheV2?.data.sunByKey.get(cityKey);
      const hourly = parseHourlyItem(raw, fallbackSun);
      cacheMap.set(cityKey, { fetchedAt: Date.now(), data: hourly });
      return hourly;
    } catch (err) {
      if (cached) return cached.data;
      throw err;
    }
  })();

  inFlightMap.set(cityKey, run);
  try {
    return await run;
  } finally {
    if (inFlightMap.get(cityKey) === run) {
      inFlightMap.delete(cityKey);
    }
  }
}

export async function getForecastMapPayload(force = false): Promise<ForecastMapPayload> {
  const [summary, dakarHourly, radar] = await Promise.all([
    fetchSummaryBundle(force),
    fetchCityHourly("dakar", force).catch(() => [] as HourlyForecastPoint[]),
    fetchRadarMetadata(force),
  ]);
  return {
    fetchedAt: summary.fetchedAt,
    cities: summary.cities,
    initialHourly: {
      cityKey: "dakar",
      hourly: dakarHourly,
    },
    radar,
    moon: computeMoonPhase(),
  };
}

export async function getCityHourlyForecast(cityKey: string, force = false): Promise<HourlyForecastPoint[] | null> {
  if (!LOCATION_BY_KEY.has(cityKey)) return null;
  return fetchCityHourly(cityKey, force);
}
