import type {
  ComfortIndicator,
  ComfortInsight,
  ComfortMetric,
  ComfortStatus,
  WeatherAlert,
} from "./types.ts";
import type { ClimatologyNormal } from "./climatology.ts";

export interface ComfortThresholds {
  nightStartHour: number;
  defaultSunriseHour: number;
  eveningStartHour: number;
  eveningEndHour: number;
  minObsPerNight: number;
  minObsPerEvening: number;
  minCoolingNights: number;
  minTotalDropC: number;
  windRiseRatio: number;
  morningStartHour: number;
  morningEndHour: number;
  afternoonStartHour: number;
  afternoonEndHour: number;
  seaBreezeRatio: number;
  seaBreezeMinDeltaKmh: number;
  /** Secteur océanique (vent de mer) pour la presqu'île de Dakar, en degrés météo. */
  onshoreSectorMinDeg: number;
  onshoreSectorMaxDeg: number;
  comfortMinAtC: number;
  comfortMaxAtC: number;
  windChillMaxTempC: number;
  windChillMinWindKmh: number;
  heatIndexMinTempC: number;
  heatIndexMinRhPct: number;
  seasonalMinDays: number;
  seasonalTempDeltaC: number;
  seasonalHumidityDeltaPct: number;
  seasonalRainDeltaMm: number;
  anomalyMinSample: number;
  anomalyZNotable: number;
  anomalyZStrong: number;
}

/** Seuils provisoires locaux (non officiels, sans valeur médicale). */
export const COMFORT_THRESHOLDS: ComfortThresholds = {
  nightStartHour: 0,
  defaultSunriseHour: 7,
  eveningStartHour: 20,
  eveningEndHour: 23,
  minObsPerNight: 4,
  minObsPerEvening: 2,
  minCoolingNights: 3,
  minTotalDropC: 1.0,
  windRiseRatio: 1.2,
  morningStartHour: 6,
  morningEndHour: 11,
  afternoonStartHour: 13,
  afternoonEndHour: 19,
  seaBreezeRatio: 1.2,
  seaBreezeMinDeltaKmh: 5.0,
  onshoreSectorMinDeg: 195,
  onshoreSectorMaxDeg: 350,
  comfortMinAtC: 22.0,
  comfortMaxAtC: 28.0,
  windChillMaxTempC: 10.0,
  windChillMinWindKmh: 4.8,
  heatIndexMinTempC: 27.0,
  heatIndexMinRhPct: 40.0,
  seasonalMinDays: 6,
  seasonalTempDeltaC: 0.8,
  seasonalHumidityDeltaPct: 5.0,
  seasonalRainDeltaMm: 2.0,
  anomalyMinSample: 30,
  anomalyZNotable: 1.5,
  anomalyZStrong: 2.5,
};

const COMPASS_FR = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO",
];

export interface ComfortHourlySeries {
  time: string[];
  temperature_2m?: (number | null)[];
  relative_humidity_2m?: (number | null)[];
  wind_speed_10m?: (number | null)[];
  wind_direction_10m?: (number | null)[];
  precipitation?: (number | null)[];
}

export interface ComfortDailySeries {
  time?: string[];
  precipitation_sum?: (number | null)[];
  temperature_2m_min?: (number | null)[];
  temperature_2m_max?: (number | null)[];
}

export interface ComfortStationInput {
  icaoId: string;
  label: string;
  observedAt: string;
  temperatureC: number | null;
  humidityPct: number | null;
  windKmh: number | null;
  windDirection: string | null;
}

export interface ComfortAssessmentInput {
  currentTimeIso: string;
  tempC: number | null;
  humidityPct: number | null;
  windKmh: number | null;
  windDirDeg: number | null;
  openMeteoFeelsLikeC: number | null;
  hourly: ComfortHourlySeries | null;
  daily?: ComfortDailySeries | null;
  stations?: ComfortStationInput[];
  climatology?: ClimatologyNormal | null;
  sourceName?: string;
  thresholds?: ComfortThresholds;
  metarSummarySuffix?: string;
  metarBiasImpact?: string;
  hasNotableMetarBias?: boolean;
}

export interface ComfortAssessmentResult {
  indicators: ComfortIndicator[];
  insight: ComfortInsight;
  coolingDetected: boolean;
  coolingRunNights: number;
  coolingTotalDropC: number;
  alerts: WeatherAlert[];
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function fr(value: number, digits = 1): string {
  return value.toFixed(digits).replace(".", ",");
}

function signedFr(value: number, digits = 1): string {
  if (Math.abs(value) < 0.05 && digits === 1) return `0${digits > 0 ? ",0" : ""}`;
  if (Math.abs(value) < 0.5 && digits === 0) return "0";
  const sign = value > 0 ? "+" : "−";
  return `${sign}${fr(Math.abs(value), digits)}`;
}

function nightsLabel(n: number): string {
  return n <= 1 ? `${n} nuit` : `${n} nuits`;
}

export function kmhToMs(speedKmh: number): number {
  return speedKmh / 3.6;
}

/** Température apparente à l'ombre de Steadman (hors rayonnement solaire direct). */
export function apparentTemperatureSteadman(tempC: number, rhPct: number, windMs: number): number {
  const clampedRh = Math.max(0, Math.min(100, rhPct));
  const safeWind = Math.max(0, windMs);
  const vaporPressureHpa = (clampedRh / 100) * 6.105 * Math.exp((17.27 * tempC) / (237.7 + tempC));
  return tempC + 0.33 * vaporPressureHpa - 0.7 * safeWind - 4.0;
}

/** Indice de refroidissement éolien (JAG/TI), valide uniquement si T <= 10 °C et vent > 4,8 km/h. */
export function computeWindChillC(tempC: number, windKmh: number): number | null {
  if (
    !isFiniteNum(tempC) ||
    !isFiniteNum(windKmh) ||
    tempC > COMFORT_THRESHOLDS.windChillMaxTempC ||
    windKmh <= COMFORT_THRESHOLDS.windChillMinWindKmh
  ) {
    return null;
  }
  const vPow = windKmh ** 0.16;
  return 13.12 + 0.6215 * tempC - 11.37 * vPow + 0.3965 * tempC * vPow;
}

/** Indice de chaleur NOAA / Rothfusz, valide uniquement si T >= 27 °C et HR >= 40 %. */
export function computeHeatIndexC(tempC: number, rhPct: number): number | null {
  if (
    !isFiniteNum(tempC) ||
    !isFiniteNum(rhPct) ||
    tempC < COMFORT_THRESHOLDS.heatIndexMinTempC ||
    rhPct < COMFORT_THRESHOLDS.heatIndexMinRhPct
  ) {
    return null;
  }
  const rh = Math.max(0, Math.min(100, rhPct));
  const tf = (tempC * 9) / 5 + 32;
  let hiF =
    -42.379 +
    2.04901523 * tf +
    10.14333127 * rh -
    0.22475541 * tf * rh -
    0.00683783 * tf * tf -
    0.05481717 * rh * rh +
    0.00122874 * tf * tf * rh +
    0.00085282 * tf * rh * rh -
    0.00000199 * tf * tf * rh * rh;

  if (rh < 13 && tf >= 80 && tf <= 112) {
    hiF -= ((13 - rh) / 4) * Math.sqrt((17 - Math.abs(tf - 95)) / 17);
  } else if (rh > 85 && tf >= 80 && tf <= 87) {
    hiF += ((rh - 85) / 10) * ((87 - tf) / 5);
  }
  return ((hiF - 32) * 5) / 9;
}

export interface FeelsLikeSelection {
  valueC: number;
  formulaName: string;
  formulaKey: "wind_chill" | "heat_index" | "steadman_shade";
  reason: string;
}

/** Sélectionne la formule de température ressentie selon son domaine de validité strict. */
export function computeFeelsLikeDwi(tempC: number, rhPct: number, windKmh: number): FeelsLikeSelection {
  const wc = computeWindChillC(tempC, windKmh);
  if (wc !== null) {
    return {
      valueC: wc,
      formulaName: "Refroidissement éolien (JAG/TI)",
      formulaKey: "wind_chill",
      reason: "T ≤ 10 °C et vent > 4,8 km/h : domaine valide du refroidissement éolien.",
    };
  }
  const hi = computeHeatIndexC(tempC, rhPct);
  if (hi !== null) {
    return {
      valueC: hi,
      formulaName: "Indice de chaleur (NOAA / Rothfusz)",
      formulaKey: "heat_index",
      reason: "T ≥ 27 °C et HR ≥ 40 % : domaine valide de l'indice de chaleur (refroidissement éolien non applicable).",
    };
  }
  return {
    valueC: apparentTemperatureSteadman(tempC, rhPct, kmhToMs(windKmh)),
    formulaName: "Température apparente à l'ombre (Steadman)",
    formulaKey: "steadman_shade",
    reason: "Hors domaine du refroidissement éolien (T > 10 °C) et de l'indice de chaleur (T < 27 °C ou HR < 40 %).",
  };
}

export function compassFr(degrees: number): string {
  const normalized = ((degrees % 360) + 360) % 360;
  return COMPASS_FR[Math.round(normalized / 22.5) % 16];
}

export function circularMeanDeg(angles: number[]): number | null {
  const valid = angles.filter(isFiniteNum);
  if (!valid.length) return null;
  let sinSum = 0;
  let cosSum = 0;
  for (const deg of valid) {
    const rad = (deg * Math.PI) / 180;
    sinSum += Math.sin(rad);
    cosSum += Math.cos(rad);
  }
  if (Math.abs(sinSum) < 1e-6 && Math.abs(cosSum) < 1e-6) return null;
  const meanRad = Math.atan2(sinSum / valid.length, cosSum / valid.length);
  return ((meanRad * 180) / Math.PI + 360) % 360;
}

export function angularDiffDeg(a: number, b: number): number {
  const diff = Math.abs((((a - b) % 360) + 540) % 360 - 180);
  return diff;
}

function isOnshoreSector(deg: number, thresholds: ComfortThresholds): boolean {
  const n = ((deg % 360) + 360) % 360;
  return n >= thresholds.onshoreSectorMinDeg && n <= thresholds.onshoreSectorMaxDeg;
}

export function previousIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  return dt.toISOString().slice(0, 10);
}

function splitIsoLocal(iso: string): { date: string; hour: number; minute: number } {
  const [date, timePart = "00:00"] = iso.split("T");
  const [hStr = "0", mStr = "0"] = timePart.split(":");
  return { date, hour: Number(hStr), minute: Number(mStr) };
}

function dakarSeasonLabel(isoDate: string): string {
  const m = Number(isoDate.slice(5, 7));
  if (m >= 6 && m <= 10) return "Saison des pluies (hivernage, juin–oct.)";
  if (m >= 12 || m <= 4) return "Saison sèche fraîche (alizés, déc.–avr.)";
  return "Inter-saison (mai / nov.)";
}

function formatUtcRange(dates: string[]): string {
  if (!dates.length) return "Indisponible";
  const sorted = [...dates].sort();
  if (sorted.length === 1) return sorted[0];
  return `${sorted[0]} → ${sorted[sorted.length - 1]}`;
}

export function computeComfortAssessment(input: ComfortAssessmentInput): ComfortAssessmentResult {
  const thresholds = input.thresholds ?? COMFORT_THRESHOLDS;
  const sourceName = input.sourceName ?? "Open-Meteo (modèle horaire)";
  const nowParts = splitIsoLocal(input.currentTimeIso);
  const nowHourFloat = nowParts.hour + nowParts.minute / 60;
  const hourly = input.hourly;
  const hTimes = hourly?.time ?? [];
  const hTemps = hourly?.temperature_2m ?? [];
  const hHumidities = hourly?.relative_humidity_2m ?? [];
  const hWinds = hourly?.wind_speed_10m ?? [];
  const hWindDirs = hourly?.wind_direction_10m ?? [];
  const hPrecips = hourly?.precipitation ?? [];

  const stations = input.stations ?? [];
  const gooyStation = stations.find((s) => s.icaoId === "GOOY") ?? null;
  const gobdStation = stations.find((s) => s.icaoId === "GOBD") ?? null;

  const nightSeriesByDate = new Map<string, { hour: number; temp: number }[]>();
  const nightWindsMs = new Map<string, number[]>();
  const eveningTempsByDate = new Map<string, number[]>();
  const morningWinds: number[] = [];
  const afternoonWinds: number[] = [];
  const morningDirs: number[] = [];
  const afternoonDirs: number[] = [];
  const todayApparentTemps: number[] = [];
  const dailyObsTemps = new Map<string, number[]>();
  const dailyObsHums = new Map<string, number[]>();
  const dailyObsPrecip = new Map<string, number>();
  const dailyForecastTemps = new Map<string, number[]>();
  const dailyForecastHums = new Map<string, number[]>();
  const dailyForecastPrecip = new Map<string, number>();

  for (let i = 0; i < hTimes.length; i++) {
    const tStr = hTimes[i];
    if (!tStr) continue;
    const parts = splitIsoLocal(tStr);
    const tVal = hTemps[i];
    const rhVal = hHumidities[i];
    const wVal = hWinds[i];
    const dVal = hWindDirs[i];
    const pVal = hPrecips[i];

    // Aujourd'hui : vent matin/après-midi et série horaire de confort à l'ombre.
    if (parts.date === nowParts.date) {
      if (isFiniteNum(wVal)) {
        if (parts.hour >= thresholds.morningStartHour && parts.hour <= thresholds.morningEndHour) {
          morningWinds.push(wVal);
          if (isFiniteNum(dVal)) morningDirs.push(dVal);
        }
        if (parts.hour >= thresholds.afternoonStartHour && parts.hour <= thresholds.afternoonEndHour) {
          afternoonWinds.push(wVal);
          if (isFiniteNum(dVal)) afternoonDirs.push(dVal);
        }
      }
      if (isFiniteNum(tVal) && isFiniteNum(rhVal) && isFiniteNum(wVal)) {
        todayApparentTemps.push(apparentTemperatureSteadman(tVal, rhVal, kmhToMs(wVal)));
      }
    }

    // Heures passées / observées (<= currentTimeIso)
    if (tStr <= input.currentTimeIso) {
      const skipTodayNight =
        nowHourFloat < thresholds.defaultSunriseHour && parts.date === nowParts.date;
      if (
        !skipTodayNight &&
        parts.hour >= thresholds.nightStartHour &&
        parts.hour < thresholds.defaultSunriseHour
      ) {
        if (isFiniteNum(tVal)) {
          const list = nightSeriesByDate.get(parts.date) ?? [];
          list.push({ hour: parts.hour, temp: tVal });
          nightSeriesByDate.set(parts.date, list);
        }
        if (isFiniteNum(wVal)) {
          const list = nightWindsMs.get(parts.date) ?? [];
          list.push(kmhToMs(wVal));
          nightWindsMs.set(parts.date, list);
        }
      }
      if (parts.hour >= thresholds.eveningStartHour && parts.hour <= thresholds.eveningEndHour) {
        if (isFiniteNum(tVal)) {
          const list = eveningTempsByDate.get(parts.date) ?? [];
          list.push(tVal);
          eveningTempsByDate.set(parts.date, list);
        }
      }
      if (isFiniteNum(tVal)) {
        const list = dailyObsTemps.get(parts.date) ?? [];
        list.push(tVal);
        dailyObsTemps.set(parts.date, list);
      }
      if (isFiniteNum(rhVal)) {
        const list = dailyObsHums.get(parts.date) ?? [];
        list.push(rhVal);
        dailyObsHums.set(parts.date, list);
      }
      if (isFiniteNum(pVal)) {
        dailyObsPrecip.set(parts.date, (dailyObsPrecip.get(parts.date) ?? 0) + pVal);
      }
    } else {
      // Heures futures (prévision) — séparées explicitement des heures passées !
      if (isFiniteNum(tVal)) {
        const list = dailyForecastTemps.get(parts.date) ?? [];
        list.push(tVal);
        dailyForecastTemps.set(parts.date, list);
      }
      if (isFiniteNum(rhVal)) {
        const list = dailyForecastHums.get(parts.date) ?? [];
        list.push(rhVal);
        dailyForecastHums.set(parts.date, list);
      }
      if (isFiniteNum(pVal)) {
        dailyForecastPrecip.set(parts.date, (dailyForecastPrecip.get(parts.date) ?? 0) + pVal);
      }
    }
  }

  // =========================================================================
  // 1. REFROIDISSEMENT NOCTURNE (intra-nuit VS inter-nuits strictement séparés)
  // =========================================================================
  const nightDates = Array.from(nightSeriesByDate.keys()).sort();
  const nightlyMin = new Map<string, number | null>();
  const nightlyWind = new Map<string, number | null>();
  for (const d of nightDates) {
    const pts = (nightSeriesByDate.get(d) ?? []).sort((a, b) => a.hour - b.hour);
    nightlyMin.set(d, pts.length >= thresholds.minObsPerNight ? Math.min(...pts.map((p) => p.temp)) : null);
    const ws = nightWindsMs.get(d) ?? [];
    nightlyWind.set(
      d,
      ws.length >= thresholds.minObsPerNight ? ws.reduce((a, b) => a + b, 0) / ws.length : null,
    );
  }

  let run = 0;
  let totalDrop = 0;
  let latestNightDate: string | null = null;
  let latestMin: number | null = null;
  let prevMinVal: number | null = null;
  let windRising: boolean | null = null;

  const completeNightDates = nightDates.filter((d) => nightlyMin.get(d) != null);
  if (completeNightDates.length > 0) {
    let idx = completeNightDates.length - 1;
    latestNightDate = completeNightDates[idx];
    latestMin = nightlyMin.get(latestNightDate) ?? null;
    if (idx >= 1 && previousIsoDate(completeNightDates[idx]) === completeNightDates[idx - 1]) {
      prevMinVal = nightlyMin.get(completeNightDates[idx - 1]) ?? null;
    }
    while (idx >= 1) {
      const curDate = completeNightDates[idx];
      const prevDate = completeNightDates[idx - 1];
      if (previousIsoDate(curDate) !== prevDate) break;
      const curMin = nightlyMin.get(curDate);
      const prevMin = nightlyMin.get(prevDate);
      if (curMin == null || prevMin == null || !(curMin < prevMin)) break;
      run += 1;
      idx -= 1;
    }
    if (run > 0) {
      const startDate = completeNightDates[idx];
      const endDate = completeNightDates[completeNightDates.length - 1];
      const startMin = nightlyMin.get(startDate);
      const endMin = nightlyMin.get(endDate);
      if (startMin != null && endMin != null) totalDrop = startMin - endMin;
      const wStart = nightlyWind.get(startDate);
      const wEnd = nightlyWind.get(endDate);
      if (wStart != null && wEnd != null && wStart > 0) {
        windRising = wEnd > wStart && wEnd >= wStart * thresholds.windRiseRatio;
      }
    }
  }

  // Calcul intra-nuit pour la dernière nuit complète (soir D-1 → min 00h–07h D)
  let intraEveningAvg: number | null = null;
  let intraNightDrop: number | null = null;
  let intraCoolingHours: number | null = null;
  if (latestNightDate && latestMin !== null) {
    const prevDate = previousIsoDate(latestNightDate);
    const evTemps = eveningTempsByDate.get(prevDate) ?? [];
    if (evTemps.length >= thresholds.minObsPerEvening) {
      intraEveningAvg = evTemps.reduce((a, b) => a + b, 0) / evTemps.length;
      intraNightDrop = intraEveningAvg - latestMin;
    }
    const pts = (nightSeriesByDate.get(latestNightDate) ?? []).sort((a, b) => a.hour - b.hour);
    let dropHours = 0;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].temp < pts[i - 1].temp) dropHours += 1;
    }
    intraCoolingHours = dropHours;
  }

  const coolingDetected =
    run >= thresholds.minCoolingNights && totalDrop >= thresholds.minTotalDropC;

  const coolingStatus: ComfortStatus = latestMin !== null ? "available" : "insufficient_data";
  const coolingValue =
    latestMin === null
      ? "—"
      : run > 0
        ? nightsLabel(run)
        : intraNightDrop !== null
          ? `−${fr(Math.max(0, intraNightDrop))} °C`
          : `${fr(latestMin)} °C`;

  const nightDelta = latestMin !== null && prevMinVal !== null ? latestMin - prevMinVal : null;
  const intraSentence =
    intraNightDrop !== null && intraEveningAvg !== null
      ? `Intra-nuit (${latestNightDate}) : baisse de ${fr(Math.max(0, intraNightDrop))} °C entre le soir (${fr(intraEveningAvg)} °C, 20h–23h) et la min. nocturne (${fr(latestMin!)} °C)` +
        (intraCoolingHours !== null ? ` · ${intraCoolingHours} h en refroidissement.` : ".")
      : latestMin !== null
        ? `Intra-nuit (${latestNightDate}) : soir (20h–23h) indisponible ; min. nocturne ${fr(latestMin)} °C` +
          (intraCoolingHours !== null ? ` (${intraCoolingHours} h en baisse entre 00h et 07h).` : ".")
        : "";
  const interSentence =
    latestMin === null
      ? "Pas assez de relevés horaires complets (min. 4 h entre 00h et 07h)."
      : run > 0
        ? coolingDetected
          ? `Inter-nuits : baisse de ${fr(totalDrop)} °C sur ${nightsLabel(run)} consécutives.`
          : `Inter-nuits : baisse de ${fr(totalDrop)} °C sur ${nightsLabel(run)} seulement (seuil : ${thresholds.minCoolingNights} nuits et ${fr(thresholds.minTotalDropC)} °C).`
        : nightDelta !== null
          ? `Inter-nuits : ${signedFr(nightDelta)} °C vs la veille (pas de série consécutive en baisse).`
          : "Inter-nuits : veille complète indisponible pour comparer plusieurs nuits.";

  const coolingMetrics: ComfortMetric[] = [];
  if (latestMin !== null) coolingMetrics.push({ label: "Min. dernière nuit", value: `${fr(latestMin)} °C` });
  if (intraNightDrop !== null) coolingMetrics.push({ label: "Chute soir → nuit", value: `−${fr(Math.max(0, intraNightDrop))} °C` });
  if (intraCoolingHours !== null) coolingMetrics.push({ label: "Heures en baisse (00h–07h)", value: `${intraCoolingHours} h` });
  coolingMetrics.push({ label: "Série inter-nuits", value: latestMin !== null ? nightsLabel(run) : "—" });

  const nocturnalIndicator: ComfortIndicator = {
    code: "nocturnal_cooling",
    name: "Refroidissement nocturne",
    description: "Refroidissement intra-nuit (soir → 00h–07h) distingué de la baisse inter-nuits des minimales.",
    status: coolingStatus,
    value: coolingValue,
    detail: latestMin === null ? interSentence : `${intraSentence} ${interSentence}`,
    method: "Double suivi : (1) écart soir 20h–23h → min. 00h–07h + heures en baisse ; (2) tendance des min. sur nuits consécutives complètes (≥ 4 relevés).",
    variables: "temperature_2m (°C), wind_speed_10m (km/h)",
    source: sourceName,
    referencePeriod: formatUtcRange(completeNightDates),
    limits: "Nuit en cours ignorée avant 07h00 UTC ; seuil de détection provisoire (3 nuits, −1,0 °C).",
    metrics: coolingMetrics,
  };

  // =========================================================================
  // 2. SENSATION DE FRAÎCHEUR (avec domaine de validité strict des formules)
  // =========================================================================
  let feelsIndicator: ComfortIndicator;
  if (isFiniteNum(input.tempC) && isFiniteNum(input.humidityPct) && isFiniteNum(input.windKmh)) {
    const selection = computeFeelsLikeDwi(input.tempC, input.humidityPct, input.windKmh);
    const gooyFeels =
      gooyStation &&
      isFiniteNum(gooyStation.temperatureC) &&
      isFiniteNum(gooyStation.humidityPct) &&
      isFiniteNum(gooyStation.windKmh)
        ? computeFeelsLikeDwi(gooyStation.temperatureC, gooyStation.humidityPct, gooyStation.windKmh)
        : null;
    const omDiff =
      isFiniteNum(input.openMeteoFeelsLikeC) ? selection.valueC - input.openMeteoFeelsLikeC : null;

    const feelsMetrics: ComfortMetric[] = [
      { label: "Calcul DWI", value: `${fr(selection.valueC)} °C` },
      { label: "Open-Meteo", value: isFiniteNum(input.openMeteoFeelsLikeC) ? `${fr(input.openMeteoFeelsLikeC)} °C` : "—" },
    ];
    if (omDiff !== null) feelsMetrics.push({ label: "Écart DWI − OM", value: `${signedFr(omDiff)} °C` });
    if (gooyFeels) feelsMetrics.push({ label: "Station GOOY", value: `${fr(gooyFeels.valueC)} °C` });

    feelsIndicator = {
      code: "apparent_temperature",
      name: "Sensation de fraîcheur",
      description: "Température ressentie calculée selon la formule adaptée à son domaine de validité.",
      status: "available",
      value: `${fr(selection.valueC, 0)} °C`,
      detail:
        `${selection.formulaName} : ${fr(selection.valueC)} °C (${fr(input.tempC)} °C, ${Math.round(input.humidityPct)} %, ${Math.round(input.windKmh)} km/h).` +
        (isFiniteNum(input.openMeteoFeelsLikeC)
          ? ` Open-Meteo : ${fr(input.openMeteoFeelsLikeC)} °C (écart ${signedFr(omDiff!)} °C).`
          : "") +
        (gooyFeels && gooyStation
          ? ` Observation METAR GOOY (${gooyStation.observedAt.slice(11, 16)} UTC) : ${fr(gooyFeels.valueC)} °C.`
          : ""),
      method: `${selection.formulaName}. ${selection.reason}`,
      variables: "temperature_2m (°C), relative_humidity_2m (%), wind_speed_10m (km/h → m/s)",
      source: gooyFeels ? `${sourceName} + METAR GOOY` : sourceName,
      referencePeriod: `Instantané ${input.currentTimeIso.replace("T", " ").slice(0, 16)} UTC`,
      limits: "Calcul à l'ombre sans rayonnement solaire direct ; ne remplace pas un ressenti individuel.",
      metrics: feelsMetrics,
    };
  } else {
    feelsIndicator = {
      code: "apparent_temperature",
      name: "Sensation de fraîcheur",
      description: "Température ressentie calculée selon la formule adaptée à son domaine de validité.",
      status: "insufficient_data",
      value: "—",
      detail: "Variables insuffisantes (température, humidité ou vent manquant).",
      method: "Sélection selon domaine : refroidissement éolien, indice de chaleur NOAA ou Steadman à l'ombre.",
      variables: "temperature_2m (°C), relative_humidity_2m (%), wind_speed_10m (km/h)",
      source: sourceName,
      referencePeriod: "Indisponible",
    };
  }

  // =========================================================================
  // 3. ANOMALIE MÉTÉOROLOGIQUE (UNIQUEMENT vs normale historique documentée)
  // =========================================================================
  const completePastDays = Array.from(dailyObsTemps.entries())
    .filter(([d, vals]) => d < nowParts.date && vals.length >= 18)
    .sort(([a], [b]) => a.localeCompare(b));
  const latestPastDay = completePastDays.length ? completePastDays[completePastDays.length - 1] : null;
  const latestPastMean = latestPastDay
    ? latestPastDay[1].reduce((a, b) => a + b, 0) / latestPastDay[1].length
    : null;

  let anomalyIndicator: ComfortIndicator;
  const climo = input.climatology ?? null;
  if (!climo || climo.sampleCount < thresholds.anomalyMinSample) {
    anomalyIndicator = {
      code: "anomaly",
      name: "Anomalie météorologique",
      description: "Écart par rapport aux normales climatologiques historiques (période OMM documentée).",
      status: "insufficient_data",
      value: "—",
      detail: "Données climatologiques insuffisantes : aucune normale historique validée n'est disponible pour calculer l'anomalie.",
      method: "Comparaison à la normale journalière historique (ΔT en °C et score z = ΔT / σ).",
      variables: "temperature_2m_mean (°C), normale 1991–2020 (°C)",
      source: "Open-Meteo Archive (ERA5) — indisponible",
      referencePeriod: "1991–2020 (non chargée)",
      limits: "Aucune anomalie n'est estimée à partir d'une fenêtre courte de 7 jours afin d'éviter un biais saisonnier.",
    };
  } else {
    const refTemp = latestPastMean !== null ? latestPastMean : input.tempC;
    const refBasis =
      latestPastMean !== null && latestPastDay
        ? `moy. journalière observée (${latestPastDay[0]})`
        : "température instantanée actuelle";
    if (!isFiniteNum(refTemp)) {
      anomalyIndicator = {
        code: "anomaly",
        name: "Anomalie météorologique",
        description: "Écart par rapport aux normales climatologiques historiques (période OMM documentée).",
        status: "insufficient_data",
        value: "—",
        detail: "Données climatologiques insuffisantes : température de référence manquante.",
        source: climo.source,
        referencePeriod: `${climo.referencePeriod} · ${climo.windowLabel}`,
      };
    } else {
      const deltaC = refTemp - climo.meanTempC;
      const z = climo.stdTempC > 0.1 ? deltaC / climo.stdTempC : null;
      const absZ = z !== null ? Math.abs(z) : 0;
      const qual =
        z === null
          ? "variabilité historique très faible"
          : absZ >= thresholds.anomalyZStrong
            ? deltaC > 0
              ? "nettement plus chaud que la normale"
              : "nettement plus frais que la normale"
            : absZ >= thresholds.anomalyZNotable
              ? deltaC > 0
                ? "plus chaud que la normale"
                : "plus frais que la normale"
              : "proche de la normale saisonnière";

      anomalyIndicator = {
        code: "anomaly",
        name: "Anomalie météorologique",
        description: "Écart par rapport aux normales climatologiques historiques (période OMM documentée).",
        status: "available",
        value: `${signedFr(deltaC)} °C`,
        detail:
          `${refBasis} : ${fr(refTemp)} °C vs normale ${climo.referencePeriod} ${fr(climo.meanTempC)} °C` +
          (z !== null ? ` (${signedFr(z)} σ)` : "") +
          ` — ${qual} (${climo.sampleCount} jours, ${climo.windowLabel}).`,
        method: "Écart ΔT = T_réf − T_normale et score standardisé z = ΔT / σ sur fenêtre calendaire ±7 j (1991–2020).",
        variables: "temperature_2m (°C), normale ERA5 1991–2020 (°C)",
        source: `${sourceName} · ${climo.source}`,
        referencePeriod: `${climo.referencePeriod} (${climo.windowLabel}, n=${climo.sampleCount})`,
        limits: "Réanalyse ERA5 maillée (~25 km) : représente le climat régional de Dakar, pas un thermomètre de quartier.",
        metrics: [
          { label: "Écart ΔT", value: `${signedFr(deltaC)} °C` },
          { label: "Normale OMM", value: `${fr(climo.meanTempC)} °C` },
          { label: "Score z", value: z !== null ? `${signedFr(z)} σ` : "—" },
          { label: "Échantillon", value: `${climo.sampleCount} j` },
        ],
      };
    }
  }

  // =========================================================================
  // 4. VENT DE L'APRÈS-MIDI (vitesse + direction circulaire + modèle vs METAR)
  // =========================================================================
  let seaBreezeIndicator: ComfortIndicator;
  if (morningWinds.length > 0 && afternoonWinds.length > 0) {
    const amAvg = morningWinds.reduce((a, b) => a + b, 0) / morningWinds.length;
    const pmAvg = afternoonWinds.reduce((a, b) => a + b, 0) / afternoonWinds.length;
    const pmMax = Math.max(...afternoonWinds);
    const delta = pmAvg - amAvg;
    const amDir = circularMeanDeg(morningDirs);
    const pmDir = circularMeanDeg(afternoonDirs);
    const pmOnshore = pmDir !== null && isOnshoreSector(pmDir, thresholds);
    const reinforced =
      (amAvg > 0 && pmAvg >= amAvg * thresholds.seaBreezeRatio) ||
      delta >= thresholds.seaBreezeMinDeltaKmh;
    const shiftDeg = amDir !== null && pmDir !== null ? angularDiffDeg(pmDir, amDir) : null;
    const seaBreezeConfirmed = reinforced && pmOnshore;

    const metarObsNote =
      gooyStation && isFiniteNum(gooyStation.windKmh)
        ? ` Obs. METAR GOOY (${gooyStation.observedAt.slice(11, 16)} UTC) : ${fr(gooyStation.windKmh, 0)} km/h${gooyStation.windDirection ? ` ${gooyStation.windDirection}` : ""}.`
        : "";
    const gobdNote =
      gobdStation && isFiniteNum(gobdStation.windKmh)
        ? ` GOBD : ${fr(gobdStation.windKmh, 0)} km/h${gobdStation.windDirection ? ` ${gobdStation.windDirection}` : ""}.`
        : "";

    const conclusion = seaBreezeConfirmed
      ? "Renforcement compatible avec une brise de mer (secteur océanique)."
      : reinforced && pmDir !== null && !pmOnshore
        ? `Renforcement l'après-midi mais secteur non océanique (${compassFr(pmDir)}) : brise marine non confirmée.`
        : reinforced && pmDir === null
          ? "Renforcement l'après-midi mais direction indisponible : impossible de confirmer une brise marine."
          : "Signature de brise maritime non confirmée (pas de renforcement significatif).";

    const windMetrics: ComfortMetric[] = [
      { label: "Matin (06h–11h)", value: `${fr(amAvg, 0)} km/h${amDir !== null ? ` ${compassFr(amDir)}` : ""}` },
      { label: "Après-midi (13h–19h)", value: `${fr(pmAvg, 0)} km/h${pmDir !== null ? ` ${compassFr(pmDir)}` : ""}` },
      { label: "Pointe après-midi", value: `${fr(pmMax, 0)} km/h` },
    ];
    if (shiftDeg !== null) windMetrics.push({ label: "Rotation dir.", value: `${Math.round(shiftDeg)}°` });

    seaBreezeIndicator = {
      code: "sea_breeze",
      name: "Vent de l'après-midi",
      description: "Évolution vitesse/direction entre matin (06h–11h) et après-midi (13h–19h), modèle vs METAR.",
      status: "available",
      value: `${signedFr(delta, 0)} km/h`,
      detail: `${conclusion} Modèle Open-Meteo : ${fr(pmAvg, 0)} km/h (pointe ${fr(pmMax, 0)} km/h) vs ${fr(amAvg, 0)} km/h le matin.${metarObsNote}${gobdNote}`,
      method: "Moyenne horaire des vitesses + moyenne circulaire des directions (atan2). Critère provisoire : ratio ≥ 1,2 ou Δ ≥ +5 km/h ET secteur océanique (195°–350°).",
      variables: "wind_speed_10m (km/h), wind_direction_10m (°)",
      source: gooyStation || gobdStation ? `${sourceName} (prévision) + METAR (observations)` : `${sourceName} (prévision)`,
      referencePeriod: `Journée du ${nowParts.date} (UTC+0)`,
      limits: "Une brise maritime réelle dépend aussi du gradient thermique terre-mer ; les valeurs modèle sont des prévisions, distinctes des relevés METAR.",
      metrics: windMetrics,
    };
  } else {
    seaBreezeIndicator = {
      code: "sea_breeze",
      name: "Vent de l'après-midi",
      description: "Évolution vitesse/direction entre matin (06h–11h) et après-midi (13h–19h), modèle vs METAR.",
      status: "insufficient_data",
      value: "—",
      detail: "Données horaires insuffisantes pour comparer le matin et l'après-midi.",
      source: sourceName,
      referencePeriod: nowParts.date,
    };
  }

  // =========================================================================
  // 5. TEMPÉRATURE DE CONFORT (estimation atmosphérique à l'ombre)
  // =========================================================================
  let comfortIndicator: ComfortIndicator;
  if (todayApparentTemps.length >= 12) {
    const coolHours = todayApparentTemps.filter((v) => v < thresholds.comfortMinAtC).length;
    const okHours = todayApparentTemps.filter(
      (v) => v >= thresholds.comfortMinAtC && v <= thresholds.comfortMaxAtC,
    ).length;
    const warmHours = todayApparentTemps.filter((v) => v > thresholds.comfortMaxAtC).length;
    const atMin = Math.min(...todayApparentTemps);
    const atMax = Math.max(...todayApparentTemps);
    const atMean = todayApparentTemps.reduce((a, b) => a + b, 0) / todayApparentTemps.length;
    const label =
      atMean < thresholds.comfortMinAtC
        ? "Dominante fraîche"
        : atMean > thresholds.comfortMaxAtC
          ? "Dominante chaude"
          : "Dominante confortable";

    comfortIndicator = {
      code: "comfort_temperature",
      name: "Température de confort",
      description: "Répartition horaire de la température apparente à l'ombre sur la journée (plage locale 22–28 °C).",
      status: "available",
      value: `${okHours} h`,
      detail: `${label} : ${coolHours} h fraîches (< 22 °C), ${okHours} h agréables (22–28 °C), ${warmHours} h chaudes (> 28 °C) · plage apparente ${fr(atMin, 0)}–${fr(atMax, 0)} °C.`,
      method: "Température apparente horaire de Steadman à l'ombre classée selon la plage provisoire locale 22–28 °C.",
      variables: "temperature_2m (°C), relative_humidity_2m (%), wind_speed_10m (km/h)",
      source: sourceName,
      referencePeriod: `Journée du ${nowParts.date} (${todayApparentTemps.length} h)`,
      limits: "Estimation météorologique agrégée à l'ombre, et non une mesure physiologique individuelle (hors soleil direct, activité et habillement).",
      metrics: [
        { label: "Fraîches (< 22 °C)", value: `${coolHours} h` },
        { label: "Confortables", value: `${okHours} h` },
        { label: "Chaudes (> 28 °C)", value: `${warmHours} h` },
        { label: "Plage apparente", value: `${fr(atMin, 0)}–${fr(atMax, 0)} °C` },
      ],
    };
  } else {
    comfortIndicator = {
      code: "comfort_temperature",
      name: "Température de confort",
      description: "Répartition horaire de la température apparente à l'ombre sur la journée (plage locale 22–28 °C).",
      status: "insufficient_data",
      value: "—",
      detail: "Données horaires insuffisantes pour qualifier la journée (minimum 12 heures requises).",
      source: sourceName,
      referencePeriod: nowParts.date,
    };
  }

  // =========================================================================
  // 6. TRANSITION SAISONNIÈRE (plusieurs journées : T, HR, pluie, saison)
  // =========================================================================
  const obsDayEntries = Array.from(dailyObsTemps.entries())
    .filter(([d, vals]) => d < nowParts.date && vals.length >= 12)
    .sort(([a], [b]) => a.localeCompare(b));
  const fcDayEntries = Array.from(dailyForecastTemps.entries())
    .filter(([d, vals]) => d > nowParts.date && vals.length >= 12)
    .sort(([a], [b]) => a.localeCompare(b));

  const combinedDays: {
    date: string;
    kind: "observed" | "forecast";
    tempMean: number;
    humMean: number | null;
    rainMm: number;
  }[] = [
    ...obsDayEntries.map(([date, vals]) => {
      const hums = dailyObsHums.get(date) ?? [];
      return {
        date,
        kind: "observed" as const,
        tempMean: vals.reduce((a, b) => a + b, 0) / vals.length,
        humMean: hums.length ? hums.reduce((a, b) => a + b, 0) / hums.length : null,
        rainMm: dailyObsPrecip.get(date) ?? 0,
      };
    }),
    ...fcDayEntries.map(([date, vals]) => {
      const hums = dailyForecastHums.get(date) ?? [];
      return {
        date,
        kind: "forecast" as const,
        tempMean: vals.reduce((a, b) => a + b, 0) / vals.length,
        humMean: hums.length ? hums.reduce((a, b) => a + b, 0) / hums.length : null,
        rainMm: dailyForecastPrecip.get(date) ?? 0,
      };
    }),
  ];

  let seasonalIndicator: ComfortIndicator;
  if (combinedDays.length >= thresholds.seasonalMinDays) {
    const split = Math.floor(combinedDays.length / 2);
    const earlier = combinedDays.slice(0, split);
    const recent = combinedDays.slice(split);

    const earlierTemp = earlier.reduce((s, d) => s + d.tempMean, 0) / earlier.length;
    const recentTemp = recent.reduce((s, d) => s + d.tempMean, 0) / recent.length;
    const dTemp = recentTemp - earlierTemp;

    const eHums = earlier.map((d) => d.humMean).filter(isFiniteNum);
    const rHums = recent.map((d) => d.humMean).filter(isFiniteNum);
    const dHum =
      eHums.length && rHums.length
        ? rHums.reduce((a, b) => a + b, 0) / rHums.length -
          eHums.reduce((a, b) => a + b, 0) / eHums.length
        : null;

    const eRain = earlier.reduce((s, d) => s + d.rainMm, 0);
    const rRain = recent.reduce((s, d) => s + d.rainMm, 0);
    const dRain = rRain - eRain;
    const totalRain = eRain + rRain;
    const rainyDays = combinedDays.filter((d) => d.rainMm >= 1.0).length;

    const tempTrend =
      dTemp <= -thresholds.seasonalTempDeltaC
        ? "plus fraîches"
        : dTemp >= thresholds.seasonalTempDeltaC
          ? "plus chaudes"
          : "stables";
    const humTrend =
      dHum === null
        ? null
        : dHum <= -thresholds.seasonalHumidityDeltaPct
          ? "plus sèches"
          : dHum >= thresholds.seasonalHumidityDeltaPct
            ? "plus humides"
            : null;
    const rainNote =
      Math.abs(dRain) >= thresholds.seasonalRainDeltaMm
        ? dRain > 0
          ? "hausse des pluies"
          : "baisse des pluies"
        : totalRain < 1.0
          ? "régime sec"
          : `${rainyDays} j avec pluie ≥ 1 mm`;

    const summaryTrend = humTrend
      ? `Vers des conditions ${tempTrend} et ${humTrend}`
      : `Conditions ${tempTrend}`;

    const seasonCtx = dakarSeasonLabel(nowParts.date);
    const obsCount = obsDayEntries.length;
    const fcCount = fcDayEntries.length;

    seasonalIndicator = {
      code: "seasonal_transition",
      name: "Transition saisonnière",
      description: "Évolution multi-jours (température, humidité, précipitations) mise en regard du cycle saisonnier de Dakar.",
      status: "available",
      value: `${signedFr(dTemp)} °C`,
      detail:
        `${summaryTrend} sur ${combinedDays.length} j (${obsCount} j passés${fcCount ? ` + ${fcCount} j prévus` : ""}) : ${fr(recentTemp)} vs ${fr(earlierTemp)} °C` +
        (dHum !== null ? `, HR ${signedFr(dHum, 0)} %` : "") +
        `, pluie ${fr(totalRain)} mm (${rainNote}). Contexte : ${seasonCtx}.`,
      method: "Comparaison première vs seconde moitié de la fenêtre multi-jours (température, humidité relative, cumul de précipitations).",
      variables: "temperature_2m (°C), relative_humidity_2m (%), precipitation (mm)",
      source: sourceName,
      referencePeriod: formatUtcRange(combinedDays.map((d) => d.date)),
      limits: "Tendance synoptique sur 1–2 semaines : ne suffit pas seule à confirmer un changement climatique de saison ; jamais déduite d'une seule observation.",
      metrics: [
        { label: "Tendance T°", value: `${signedFr(dTemp)} °C` },
        { label: "Tendance HR", value: dHum !== null ? `${signedFr(dHum, 0)} %` : "—" },
        { label: "Cumul pluie", value: `${fr(totalRain)} mm` },
        { label: "Jours analysés", value: `${obsCount} obs / ${fcCount} prév` },
      ],
    };
  } else {
    seasonalIndicator = {
      code: "seasonal_transition",
      name: "Transition saisonnière",
      description: "Évolution multi-jours (température, humidité, précipitations) mise en regard du cycle saisonnier de Dakar.",
      status: "insufficient_data",
      value: "—",
      detail: `Données multi-jours insuffisantes (${combinedDays.length} j disponibles, minimum ${thresholds.seasonalMinDays} j requis).`,
      source: sourceName,
      referencePeriod: formatUtcRange(combinedDays.map((d) => d.date)),
      limits: "Une transition saisonnière ne peut pas être déduite d'une seule observation ou d'une fenêtre trop courte.",
    };
  }

  // Synthèse cohérente (Dashboard + Analyses)
  const metarSuffix = input.metarSummarySuffix ?? "";
  const metarImpact = input.metarBiasImpact ?? "";
  const insight: ComfortInsight =
    latestMin === null
      ? {
          title: "Données nocturnes insuffisantes",
          summary: `Pas assez d'observations horaires pour évaluer les nuits récentes.${metarSuffix}`,
          impact: `Aucune conclusion possible sur le confort nocturne.${metarImpact}`,
          recommendation: "Attendre davantage de données avant d'interpréter les températures minimales.",
        }
      : !coolingDetected
        ? {
            title: "Pas de changement de confort nocturne détecté",
            summary:
              `Les températures minimales nocturnes ne baissent pas progressivement sur ${thresholds.minCoolingNights} nuits consécutives ou plus (dernière minimale : ${fr(latestMin)} °C` +
              (prevMinVal !== null ? ` vs ${fr(prevMinVal)} °C la veille` : "") +
              `).${intraNightDrop !== null ? ` Baisse intra-nuit : −${fr(Math.max(0, intraNightDrop))} °C.` : ""}${metarSuffix}`,
            impact: `Aucun impact de confort particulier lié à un refroidissement inter-nuits.${metarImpact}`,
            recommendation: input.hasNotableMetarBias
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
              metarSuffix,
            impact:
              "Confort réduit avec un ventilateur en fonctionnement et conditions plus fraîches la nuit et au petit matin" +
              (windRising ? ", surtout dans les espaces exposés au vent." : ".") +
              metarImpact,
            recommendation: "Réduire la ventilation nocturne et surveiller l'évolution des températures minimales.",
          };

  const alerts: WeatherAlert[] = [];
  if (coolingDetected) {
    alerts.push({
      id: "night-cooling",
      level: "info",
      title: "Nuits plus fraîches",
      message: `Les minimales nocturnes baissent progressivement (−${fr(totalDrop)} °C sur ${nightsLabel(run)} consécutives).`,
      period: `${run} dernières nuits`,
    });
  }

  return {
    indicators: [
      nocturnalIndicator,
      feelsIndicator,
      anomalyIndicator,
      seaBreezeIndicator,
      comfortIndicator,
      seasonalIndicator,
    ],
    insight,
    coolingDetected,
    coolingRunNights: run,
    coolingTotalDropC: totalDrop,
    alerts,
  };
}
