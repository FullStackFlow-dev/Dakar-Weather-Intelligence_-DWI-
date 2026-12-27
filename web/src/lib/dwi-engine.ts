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
const COMPASS_FR = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO",
];

// Seuils provisoires (app/intelligence/comfort/thresholds.py & weather/alert_thresholds.py).
const COMFORT_THRESHOLDS = {
  nightStartHour: 0,
  defaultSunriseHour: 7.0,
  minObsPerNight: 4,
  minCoolingNights: 3,
  minTotalDropC: 1.0,
  windRiseRatio: 1.2,
  seaBreezeRatio: 1.2,
  comfortMinAtC: 22.0,
  comfortMaxAtC: 28.0,
  seasonalTempDeltaC: 0.8,
  seasonalHumidityDeltaPct: 5.0,
  anomalyZNotable: 1.5,
  anomalyZStrong: 2.5,
};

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

function nightsLabel(n: number): string {
  return n <= 1 ? `${n} nuit` : `${n} nuits`;
}

function kmhToMs(speedKmh: number): number {
  return speedKmh / 3.6;
}

function apparentTemperature(tempC: number, rhPct: number, windMs: number): number {
  const e = (rhPct / 100) * 6.105 * Math.exp((17.27 * tempC) / (237.7 + tempC));
  return tempC + 0.33 * e - 0.7 * windMs - 4.0;
}

function conditionFromWmo(code: number): ConditionCode {
  if (code === 0 || code === 1) return "sunny";
  if (code === 2) return "partly";
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rain";
  if ([95, 96, 99].includes(code)) return "storm";
  return "cloudy";
}

function compassFr(degrees: number): string {
  const normalized = ((degrees % 360) + 360) % 360;
  return COMPASS_FR[Math.round(normalized / 22.5) % 16];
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

function previousIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  return dt.toISOString().slice(0, 10);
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
  const nightTemps = new Map<string, number[]>();
  const nightWindsMs = new Map<string, number[]>();
  const nowHourFloat = nowParts.hour + nowParts.minute / 60;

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

    // Only observed hours (<= current.time), and skip incomplete current night before sunrise.
    if (tStr <= cur.time) {
      const hourFloat = parts.hour + parts.minute / 60;
      const skipTodayNight =
        nowHourFloat < COMFORT_THRESHOLDS.defaultSunriseHour && parts.date === nowParts.date;
      if (
        !skipTodayNight &&
        hourFloat >= COMFORT_THRESHOLDS.nightStartHour &&
        hourFloat < COMFORT_THRESHOLDS.defaultSunriseHour
      ) {
        if (typeof tVal === "number" && !Number.isNaN(tVal)) {
          const list = nightTemps.get(parts.date) ?? [];
          list.push(tVal);
          nightTemps.set(parts.date, list);
        }
        if (typeof wVal === "number" && !Number.isNaN(wVal)) {
          const list = nightWindsMs.get(parts.date) ?? [];
          list.push(kmhToMs(wVal));
          nightWindsMs.set(parts.date, list);
        }
      }
    }
  }

  const nightDates = Array.from(nightTemps.keys()).sort();
  const nightlyMin = new Map<string, number | null>();
  const nightlyWind = new Map<string, number | null>();
  for (const d of nightDates) {
    const ts = nightTemps.get(d) ?? [];
    nightlyMin.set(d, ts.length >= COMFORT_THRESHOLDS.minObsPerNight ? Math.min(...ts) : null);
    const ws = nightWindsMs.get(d) ?? [];
    nightlyWind.set(
      d,
      ws.length >= COMFORT_THRESHOLDS.minObsPerNight
        ? ws.reduce((a, b) => a + b, 0) / ws.length
        : null,
    );
  }

  let run = 0;
  let totalDrop = 0;
  let latestMin: number | null = null;
  let prevMinVal: number | null = null;
  let windRising: boolean | null = null;

  if (nightDates.length > 0) {
    let idx = nightDates.length - 1;
    latestMin = nightlyMin.get(nightDates[idx]) ?? null;
    if (idx >= 1) {
      prevMinVal = nightlyMin.get(nightDates[idx - 1]) ?? null;
    }
    while (idx >= 1) {
      const curDate = nightDates[idx];
      const prevDate = nightDates[idx - 1];
      const curMin = nightlyMin.get(curDate);
      const prevMin = nightlyMin.get(prevDate);
      if (curMin == null || prevMin == null) break;
      if (previousIsoDate(curDate) !== prevDate) break;
      if (!(curMin < prevMin)) break;
      run += 1;
      idx -= 1;
    }
    if (run > 0) {
      const startDate = nightDates[idx];
      const endDate = nightDates[nightDates.length - 1];
      const startMin = nightlyMin.get(startDate);
      const endMin = nightlyMin.get(endDate);
      if (startMin != null && endMin != null) totalDrop = startMin - endMin;
      const wStart = nightlyWind.get(startDate);
      const wEnd = nightlyWind.get(endDate);
      if (wStart != null && wEnd != null) {
        windRising = wEnd > wStart && wEnd >= wStart * COMFORT_THRESHOLDS.windRiseRatio;
      }
    }
  }

  const detected =
    run >= COMFORT_THRESHOLDS.minCoolingNights && totalDrop >= COMFORT_THRESHOLDS.minTotalDropC;

  const metarStations = context?.stations ?? [];
  const metarComparisons = context?.comparisons ?? [];
  const metarDiagnostic = summarizeModelMetarComparisons(metarStations, metarComparisons);
  const gooyStation = metarStations.find((s) => s.icaoId === "GOOY");
  const metarSummarySuffix = metarDiagnostic.coastalInlandNote
    ? ` Observations réelles (METAR) : ${metarDiagnostic.coastalInlandNote}`
    : "";
  const metarBiasImpact = metarDiagnostic.modelBiasNotes.length
    ? ` Écart modèle / réel relevé — ${metarDiagnostic.modelBiasNotes.join(" ")}`
    : "";

  const insight =
    latestMin === null
      ? {
          title: "Données nocturnes insuffisantes",
          summary: `Pas assez d'observations horaires pour évaluer les nuits récentes.${metarSummarySuffix}`,
          impact: `Aucune conclusion possible sur le confort nocturne.${metarBiasImpact}`,
          recommendation: "Attendre davantage de données avant d'interpréter les températures minimales.",
        }
      : !detected
        ? {
            title: "Pas de changement de confort nocturne détecté",
            summary:
              `Les températures minimales nocturnes ne baissent pas progressivement sur ${COMFORT_THRESHOLDS.minCoolingNights} nuits consécutives ou plus (dernière minimale : ${fr(latestMin)} °C` +
              (prevMinVal !== null ? ` vs ${fr(prevMinVal)} °C la veille` : "") +
              `).${metarSummarySuffix}`,
            impact: `Aucun impact de confort particulier lié à un refroidissement nocturne.${metarBiasImpact}`,
            recommendation: metarDiagnostic.hasNotableBias
              ? "Croiser la prévision Open-Meteo avec les stations réelles (GOOY / GOBD) avant de planifier une activité sensible."
              : "Continuer à surveiller l'évolution des températures minimales.",
          }
        : {
            title: "Changement de confort nocturne détecté à Dakar",
            summary:
              `Les températures minimales nocturnes ont baissé de ${fr(totalDrop)} °C en ${nightsLabel(run)} consécutives (dernière minimale : ${fr(latestMin)} °C).` +
              (windRising
                ? " Le vent nocturne est plus présent, ce qui pourrait accentuer la sensation de fraîcheur."
                : "") +
              metarSummarySuffix,
            impact:
              "Confort réduit avec un ventilateur en fonctionnement et conditions plus fraîches la nuit et au petit matin" +
              (windRising ? ", surtout dans les espaces exposés au vent." : ".") +
              metarBiasImpact,
            recommendation: "Réduire la ventilation nocturne et surveiller l'évolution des températures minimales.",
          };

  const ownAt = apparentTemperature(temp, humidity, kmhToMs(wind));
  const nightDelta = latestMin !== null && prevMinVal !== null ? latestMin - prevMinVal : null;
  const coolingValue =
    run > 0
      ? nightsLabel(run)
      : latestMin !== null
        ? `${fr(latestMin)} °C`
        : "—";
  const coolingDetail =
    run > 0
      ? detected
        ? `Minimale en baisse de ${fr(totalDrop)} °C sur ${nightsLabel(run)} consécutives (dernière : ${fr(latestMin ?? 0)} °C).`
        : `Baisse sur ${nightsLabel(run)} seulement (−${fr(totalDrop)} °C, sous le seuil de ${COMFORT_THRESHOLDS.minCoolingNights} nuits / ${fr(COMFORT_THRESHOLDS.minTotalDropC)} °C).`
      : latestMin !== null
        ? nightDelta !== null
          ? `Dernière minimale nocturne : ${fr(latestMin)} °C (${nightDelta > 0 ? "+" : nightDelta < 0 ? "−" : ""}${fr(Math.abs(nightDelta))} °C vs la veille).`
          : `Dernière minimale nocturne : ${fr(latestMin)} °C (veille indisponible).`
        : "Pas assez de relevés nocturnes complets.";

  // Calculs supplémentaires à partir des séries horaires réelles Open-Meteo.
  const hHumidities = raw.hourly?.relative_humidity_2m ?? [];
  const morningWinds: number[] = [];
  const afternoonWinds: number[] = [];
  const todayApparentTemps: number[] = [];
  const dailyObsTemps = new Map<string, number[]>();
  const dailyObsHums = new Map<string, number[]>();

  for (let i = 0; i < hTimes.length; i++) {
    const tStr = hTimes[i];
    const tVal = hTemps[i];
    const rhVal = hHumidities[i];
    const wVal = hWinds[i];
    const parts = splitIsoLocal(tStr);

    if (parts.date === nowParts.date) {
      if (typeof wVal === "number" && Number.isFinite(wVal)) {
        if (parts.hour >= 6 && parts.hour <= 11) morningWinds.push(wVal);
        if (parts.hour >= 13 && parts.hour <= 19) afternoonWinds.push(wVal);
      }
      if (
        typeof tVal === "number" &&
        typeof rhVal === "number" &&
        typeof wVal === "number" &&
        Number.isFinite(tVal) &&
        Number.isFinite(rhVal) &&
        Number.isFinite(wVal)
      ) {
        todayApparentTemps.push(apparentTemperature(tVal, rhVal, kmhToMs(wVal)));
      }
    }

    if (tStr <= cur.time) {
      if (typeof tVal === "number" && Number.isFinite(tVal)) {
        const list = dailyObsTemps.get(parts.date) ?? [];
        list.push(tVal);
        dailyObsTemps.set(parts.date, list);
      }
      if (typeof rhVal === "number" && Number.isFinite(rhVal)) {
        const list = dailyObsHums.get(parts.date) ?? [];
        list.push(rhVal);
        dailyObsHums.set(parts.date, list);
      }
    }
  }

  // 1. Anomalie (z-score provisoire sur les jours observés disponibles dans la fenêtre 7 j).
  const fullPastDays = Array.from(dailyObsTemps.entries())
    .filter(([d, vals]) => d < nowParts.date && vals.length >= 12)
    .sort(([a], [b]) => a.localeCompare(b));
  const dailyMeans = fullPastDays.map(([, vals]) => vals.reduce((a, b) => a + b, 0) / vals.length);
  const pastHums = fullPastDays.map(([d]) => {
    const vals = dailyObsHums.get(d) ?? [];
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  });

  let anomalyValue = "—";
  let anomalyDetail = "Historique insuffisant pour calculer l'écart.";
  if (dailyMeans.length >= 3) {
    const mu = dailyMeans.reduce((a, b) => a + b, 0) / dailyMeans.length;
    const variance =
      dailyMeans.reduce((sum, v) => sum + (v - mu) ** 2, 0) / dailyMeans.length;
    const sigma = Math.sqrt(variance);
    if (sigma > 0.05) {
      const z = (temp - mu) / sigma;
      const sign = z > 0 ? "+" : z < 0 ? "−" : "";
      anomalyValue = `${sign}${fr(Math.abs(z))} σ`;
      const absZ = Math.abs(z);
      const label =
        absZ >= COMFORT_THRESHOLDS.anomalyZStrong
          ? "écart marqué"
          : absZ >= COMFORT_THRESHOLDS.anomalyZNotable
            ? "écart notable"
            : "dans la moyenne";
      anomalyDetail = `Température actuelle vs moyenne ${dailyMeans.length} j (${fr(mu)} °C) : ${label}.`;
    } else {
      anomalyValue = "0,0 σ";
      anomalyDetail = `Températures très stables sur ${dailyMeans.length} j (moy. ${fr(mu)} °C).`;
    }
  }

  // 2. Vent de l'après-midi (brise maritime).
  let seaBreezeValue = "—";
  let seaBreezeDetail = "Données horaires insuffisantes pour comparer matin et après-midi.";
  if (morningWinds.length && afternoonWinds.length) {
    const amAvg = morningWinds.reduce((a, b) => a + b, 0) / morningWinds.length;
    const pmAvg = afternoonWinds.reduce((a, b) => a + b, 0) / afternoonWinds.length;
    const pmMax = Math.max(...afternoonWinds);
    const delta = pmAvg - amAvg;
    const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
    seaBreezeValue = `${sign}${fr(Math.abs(delta), 0)} km/h`;
    const reinforced = amAvg > 0 && pmAvg >= amAvg * COMFORT_THRESHOLDS.seaBreezeRatio;
    seaBreezeDetail = reinforced
      ? `Brise renforcée l'après-midi : ${fr(pmAvg, 0)} km/h moy. (pointe ${fr(pmMax, 0)} km/h) vs ${fr(amAvg, 0)} km/h le matin.`
      : `Vent régulier : ${fr(pmAvg, 0)} km/h l'après-midi vs ${fr(amAvg, 0)} km/h le matin (pointe ${fr(pmMax, 0)} km/h).`;
  }

  // 3. Température de confort (heures ressenties fraîches / agréables / chaudes aujourd'hui).
  let comfortValue = "—";
  let comfortDetail = "Données horaires insuffisantes pour évaluer la journée.";
  if (todayApparentTemps.length) {
    const coolHours = todayApparentTemps.filter((v) => v < COMFORT_THRESHOLDS.comfortMinAtC).length;
    const okHours = todayApparentTemps.filter(
      (v) => v >= COMFORT_THRESHOLDS.comfortMinAtC && v <= COMFORT_THRESHOLDS.comfortMaxAtC,
    ).length;
    const warmHours = todayApparentTemps.filter((v) => v > COMFORT_THRESHOLDS.comfortMaxAtC).length;
    const atMin = Math.min(...todayApparentTemps);
    const atMax = Math.max(...todayApparentTemps);
    comfortValue = `${okHours} h`;
    comfortDetail = `Aujourd'hui : ${coolHours} h fraîches (< 22 °C), ${okHours} h confortables, ${warmHours} h chaudes (> 28 °C) · ressenti ${fr(atMin, 0)}–${fr(atMax, 0)} °C.`;
  }

  // 4. Transition saisonnière (tendance température et humidité sur les 7 derniers jours).
  let seasonalValue = "—";
  let seasonalDetail = "Historique insuffisant sur les 7 derniers jours.";
  if (dailyMeans.length >= 6) {
    const split = Math.floor(dailyMeans.length / 2);
    const earlierTemp = dailyMeans.slice(0, split).reduce((a, b) => a + b, 0) / split;
    const recentTemp =
      dailyMeans.slice(split).reduce((a, b) => a + b, 0) / (dailyMeans.length - split);
    const dTemp = recentTemp - earlierTemp;
    const earlierHums = pastHums.slice(0, split).filter((v): v is number => v !== null);
    const recentHums = pastHums.slice(split).filter((v): v is number => v !== null);
    const dHum =
      earlierHums.length && recentHums.length
        ? recentHums.reduce((a, b) => a + b, 0) / recentHums.length -
          earlierHums.reduce((a, b) => a + b, 0) / earlierHums.length
        : null;
    const sign = dTemp > 0 ? "+" : dTemp < 0 ? "−" : "";
    seasonalValue = `${sign}${fr(Math.abs(dTemp))} °C`;
    const humNote =
      dHum !== null
        ? `, humidité ${dHum > 0 ? "+" : dHum < 0 ? "−" : ""}${fr(Math.abs(dHum), 0)} %`
        : "";
    const trend =
      dTemp <= -COMFORT_THRESHOLDS.seasonalTempDeltaC &&
      (dHum === null || dHum <= -COMFORT_THRESHOLDS.seasonalHumidityDeltaPct)
        ? "Vers des conditions plus fraîches et plus sèches."
        : dTemp <= -COMFORT_THRESHOLDS.seasonalTempDeltaC
          ? "Tendance au rafraîchissement."
          : dTemp >= COMFORT_THRESHOLDS.seasonalTempDeltaC
            ? "Tendance au réchauffement."
            : "Conditions globalement stables.";
    seasonalDetail = `Sur ${dailyMeans.length} j (${fr(recentTemp)} °C vs ${fr(earlierTemp)} °C${humNote}) : ${trend}`;
  }

  const comfortIndicators: ComfortIndicator[] = [
    {
      code: "nocturnal_cooling",
      name: "Refroidissement nocturne",
      description: "Baisse inhabituelle de la température entre minuit et le lever du soleil.",
      status: "implemented",
      value: coolingValue,
      detail: coolingDetail,
    },
    {
      code: "apparent_temperature",
      name: "Sensation de fraîcheur",
      description: "Effet combiné de la température, du vent et de l'humidité.",
      status: "implemented",
      value: `${fr(ownAt, 0)} °C`,
      detail:
        `Calcul DWI (modèle : ${fr(temp)} °C, ${Math.round(humidity)} %, ${Math.round(wind)} km/h) ; Open-Meteo : ${fr(feels, 0)} °C.` +
        (gooyStation &&
        gooyStation.temperatureC !== null &&
        gooyStation.humidityPct !== null &&
        gooyStation.windKmh !== null
          ? ` Ressenti station GOOY : ${fr(
              apparentTemperature(
                gooyStation.temperatureC,
                gooyStation.humidityPct,
                kmhToMs(gooyStation.windKmh),
              ),
              0,
            )} °C.`
          : ""),
    },
    {
      code: "anomaly",
      name: "Anomalie météorologique",
      description: "Écart entre les conditions actuelles et la moyenne récente.",
      status: "implemented",
      value: anomalyValue,
      detail: anomalyDetail,
    },
    {
      code: "sea_breeze",
      name: "Vent de l'après-midi",
      description: "Apparition ou renforcement des brises maritimes.",
      status: "implemented",
      value: seaBreezeValue,
      detail: seaBreezeDetail,
    },
    {
      code: "comfort_temperature",
      name: "Température de confort",
      description: "Périodes où la température ressentie devient plus fraîche ou plus chaude.",
      status: "implemented",
      value: comfortValue,
      detail: comfortDetail,
    },
    {
      code: "seasonal_transition",
      name: "Transition saisonnière",
      description: "Passage progressif vers des conditions plus fraîches et sèches.",
      status: "implemented",
      value: seasonalValue,
      detail: seasonalDetail,
    },
  ];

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
  if (detected) {
    alerts.push({
      id: "night-cooling",
      level: "info",
      title: "Nuits plus fraîches",
      message: "Les minimales nocturnes baissent progressivement depuis plusieurs nuits.",
      period: `${run} dernières nuits`,
    });
  }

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
    const readings = DWI_LOCATIONS.map((loc) => getLatestSnapshot(loc.key))
      .filter((s): s is StoredSnapshot => s !== null)
      .map(snapshotToReading);
    const comparisons = buildModelMetarComparisons(stations, readings);
    const base = buildDashboardFromPayload(dakar.payload, { stations, comparisons });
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

export async function getEngineHistory(location = "dakar", limit = 48): Promise<LocationReading[] | null> {
  if (!LOCATION_BY_KEY.has(location)) return null;
  await ensureFreshSnapshots(false);
  const clamped = Math.max(1, Math.min(500, limit));
  const list = getStore().history.get(location) ?? [];
  return list.slice(0, clamped).map(snapshotToReading);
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
