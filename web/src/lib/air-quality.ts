export interface AirQualityHourlyPoint {
  time: string;
  europeanAqi: number | null;
  pm25: number | null;
  pm10: number | null;
  dust: number | null;
}

export interface AirQualityPayload {
  fetchedAt: string;
  observedTime: string | null;
  timezone: string;
  source: string;
  reference: "EAQI";
  current: {
    europeanAqi: number | null;
    usAqi: number | null;
    pm25: number | null;
    pm10: number | null;
    dust: number | null;
    ozone: number | null;
    no2: number | null;
    co: number | null;
  };
  hourly: AirQualityHourlyPoint[];
}

export interface AqiClassification {
  key: "good" | "fair" | "moderate" | "poor" | "verypoor" | "extreme" | "unavailable";
  label: string;
  color: string;
  description: string;
  recommendation: string;
}

const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";
const DAKAR_LAT = 14.6937;
const DAKAR_LON = -17.4441;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MIN_REFRESH_INTERVAL_MS = 30 * 1000;

interface OpenMeteoAirQualityRaw {
  timezone?: string;
  current?: {
    time?: string;
    european_aqi?: number | null;
    us_aqi?: number | null;
    pm2_5?: number | null;
    pm10?: number | null;
    dust?: number | null;
    ozone?: number | null;
    nitrogen_dioxide?: number | null;
    carbon_monoxide?: number | null;
  };
  hourly?: {
    time?: string[];
    european_aqi?: (number | null)[];
    pm2_5?: (number | null)[];
    pm10?: (number | null)[];
    dust?: (number | null)[];
  };
}

interface AirQualityCache {
  fetchedAt: number;
  payload: AirQualityPayload;
}

const globalForAq = globalThis as typeof globalThis & { __dwiAirQualityCache?: AirQualityCache };

function numOrNull(value: unknown, digits = 1): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const p = 10 ** digits;
  return Math.round(value * p) / p;
}

export function classifyEaqi(eaqi: number | null): AqiClassification {
  if (eaqi === null || !Number.isFinite(eaqi)) {
    return {
      key: "unavailable",
      label: "Données indisponibles",
      color: "#94a3b8",
      description: "L'indice européen de qualité de l'air n'est pas disponible pour le moment.",
      recommendation: "Réessayer ultérieurement ou consulter les bulletins locaux.",
    };
  }
  if (eaqi <= 20) {
    return {
      key: "good",
      label: "Bon",
      color: "#34d17a",
      description: "Air de bonne qualité modélisé sur Dakar, risque minimal pour la population.",
      recommendation: "Activités extérieures et ventilation habituelles possibles.",
    };
  }
  if (eaqi <= 40) {
    return {
      key: "fair",
      label: "Correct",
      color: "#84cc16",
      description: "Qualité de l'air globalement satisfaisante avec une faible présence de particules.",
      recommendation: "Aucune restriction particulière pour la majorité des personnes.",
    };
  }
  if (eaqi <= 60) {
    return {
      key: "moderate",
      label: "Moyen",
      color: "#facc15",
      description: "Concentration modérée en particules (fréquent lors des brises sèches ou épisodes poussiéreux).",
      recommendation: "Les personnes très sensibles devraient limiter les efforts intenses prolongés en extérieur.",
    };
  }
  if (eaqi <= 80) {
    return {
      key: "poor",
      label: "Mauvais",
      color: "#f97316",
      description: "Qualité de l'air dégradée sur le modèle régional, notamment liée aux particules en suspension.",
      recommendation: "Limiter les activités physiques intenses dehors, en particulier pour les personnes sensibles.",
    };
  }
  if (eaqi <= 100) {
    return {
      key: "verypoor",
      label: "Très mauvais",
      color: "#ef4444",
      description: "Niveau élevé de particules fines ou de poussières sahariennes modélisé sur Dakar.",
      recommendation: "Éviter les efforts prolongés en extérieur, fermer les ouvertures exposées à la poussière et privilégier les espaces intérieurs ventilés.",
    };
  }
  return {
    key: "extreme",
    label: "Extrêmement mauvais",
    color: "#a855f7",
    description: "Forte pollution particulaire modélisée (épisode intense de poussières ou particules fines).",
    recommendation: "Réduire nettement les sorties non indispensables, protéger les voies respiratoires en extérieur et limiter tout effort physique.",
  };
}

export async function getDakarAirQuality(force = false): Promise<AirQualityPayload> {
  const cache = globalForAq.__dwiAirQualityCache;
  const maxAge = force ? MIN_REFRESH_INTERVAL_MS : CACHE_TTL_MS;
  if (cache && Date.now() - cache.fetchedAt < maxAge) {
    return cache.payload;
  }

  const url = new URL(AIR_QUALITY_URL);
  url.searchParams.set("latitude", String(DAKAR_LAT));
  url.searchParams.set("longitude", String(DAKAR_LON));
  url.searchParams.set(
    "current",
    "european_aqi,us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone,dust",
  );
  url.searchParams.set("hourly", "european_aqi,pm10,pm2_5,dust");
  url.searchParams.set("past_days", "1");
  url.searchParams.set("forecast_days", "2");
  url.searchParams.set("timezone", "Africa/Dakar");

  try {
    const response = await fetch(url.toString(), {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      throw new Error(`Open-Meteo Air Quality HTTP ${response.status}`);
    }
    const raw = (await response.json()) as OpenMeteoAirQualityRaw;
    const hTimes = raw.hourly?.time ?? [];
    const hourly: AirQualityHourlyPoint[] = hTimes.map((time, idx) => ({
      time,
      europeanAqi: numOrNull(raw.hourly?.european_aqi?.[idx], 0),
      pm25: numOrNull(raw.hourly?.pm2_5?.[idx], 1),
      pm10: numOrNull(raw.hourly?.pm10?.[idx], 1),
      dust: numOrNull(raw.hourly?.dust?.[idx], 1),
    }));

    const payload: AirQualityPayload = {
      fetchedAt: new Date().toISOString(),
      observedTime: raw.current?.time ?? null,
      timezone: raw.timezone ?? "Africa/Dakar",
      source: "Open-Meteo Air Quality API (modèle CAMS)",
      reference: "EAQI",
      current: {
        europeanAqi: numOrNull(raw.current?.european_aqi, 0),
        usAqi: numOrNull(raw.current?.us_aqi, 0),
        pm25: numOrNull(raw.current?.pm2_5, 1),
        pm10: numOrNull(raw.current?.pm10, 1),
        dust: numOrNull(raw.current?.dust, 1),
        ozone: numOrNull(raw.current?.ozone, 1),
        no2: numOrNull(raw.current?.nitrogen_dioxide, 1),
        co: numOrNull(raw.current?.carbon_monoxide, 0),
      },
      hourly,
    };

    globalForAq.__dwiAirQualityCache = { fetchedAt: Date.now(), payload };
    return payload;
  } catch (err) {
    if (cache) return cache.payload;
    throw err;
  }
}
