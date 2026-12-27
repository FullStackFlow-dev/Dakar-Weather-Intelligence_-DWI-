export interface MetarStation {
  icaoId: string;
  label: string;
  name: string;
  latitude: number;
  longitude: number;
  observedAt: string;
  temperatureC: number | null;
  dewPointC: number | null;
  humidityPct: number | null;
  windKmh: number | null;
  windGustKmh: number | null;
  windDirection: string | null;
  pressureHpa: number | null;
  visibilityKm: number | null;
  visibilityLabel: string | null;
  observedWeather: string | null;
  rawOb: string | null;
}

interface RawMetar {
  icaoId?: string;
  name?: string;
  lat?: number;
  lon?: number;
  reportTime?: string;
  obsTime?: number;
  temp?: number | null;
  dewp?: number | null;
  wdir?: number | string | null;
  wspd?: number | null;
  wgst?: number | null;
  visib?: number | string | null;
  cover?: string | null;
  wxString?: string | null;
  altim?: number | null;
  rawOb?: string | null;
}

const METAR_URL = "https://aviationweather.gov/api/data/metar?ids=GOOY,GOBD&format=json";
const CACHE_TTL_MS = 10 * 60 * 1000;

const STATION_LABELS: Record<string, string> = {
  GOOY: "GOOY · Yoff-Senghor (côte)",
  GOBD: "GOBD · Blaise Diagne (intérieur)",
};

const COMPASS_FR = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO",
];

function compassFr(degrees: number): string {
  const normalized = ((degrees % 360) + 360) % 360;
  return COMPASS_FR[Math.round(normalized / 22.5) % 16];
}

function relativeHumidityPct(tempC: number, dewPointC: number): number {
  // Magnus-Tetens approximation from observed air temperature and dew point.
  const a = 17.27;
  const b = 237.7;
  const gammaDew = (a * dewPointC) / (b + dewPointC);
  const gammaTemp = (a * tempC) / (b + tempC);
  const rh = 100 * Math.exp(gammaDew - gammaTemp);
  return Math.max(0, Math.min(100, Math.round(rh)));
}

function parseVisibility(raw: number | string | null | undefined): { km: number | null; label: string | null } {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const km = Math.round(raw * 1.60934 * 10) / 10;
    return { km, label: `${km.toFixed(1).replace(".", ",")} km` };
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return { km: null, label: null };
    const plusMatch = trimmed.match(/^(\d+(?:\.\d+)?)\+$/);
    if (plusMatch) {
      const km = Math.round(Number(plusMatch[1]) * 1.60934);
      return { km, label: `≥ ${km} km` };
    }
    const num = Number(trimmed);
    if (Number.isFinite(num)) {
      const km = Math.round(num * 1.60934 * 10) / 10;
      return { km, label: `${km.toFixed(1).replace(".", ",")} km` };
    }
  }
  return { km: null, label: null };
}

function parseObservedWeather(wxString: string | null | undefined, cover: string | null | undefined): string | null {
  const parts: string[] = [];
  if (typeof wxString === "string" && wxString.trim()) {
    const wx = wxString.trim().toUpperCase();
    const tokens: [RegExp, string][] = [
      [/TS/, "Orage"],
      [/RA/, "Pluie"],
      [/DZ/, "Bruine"],
      [/FG/, "Brouillard"],
      [/BR/, "Brume"],
      [/HZ/, "Brume sèche"],
      [/DU/, "Poussière"],
      [/SA/, "Sable"],
    ];
    for (const [re, label] of tokens) {
      if (re.test(wx)) parts.push(label);
    }
  }
  if (!parts.length && typeof cover === "string" && cover.trim()) {
    const coverMap: Record<string, string> = {
      CLR: "Ciel dégagé",
      SKC: "Ciel dégagé",
      CAVOK: "Ciel dégagé",
      NSC: "Pas de nuages bas",
      FEW: "Peu nuageux",
      SCT: "Nuages épars",
      BKN: "Très nuageux",
      OVC: "Couvert",
    };
    const label = coverMap[cover.trim().toUpperCase()];
    if (label) parts.push(label);
  }
  return parts.length ? parts.join(", ") : null;
}

function parseMetarRows(data: unknown): MetarStation[] {
  if (!Array.isArray(data)) return [];
  const rows: MetarStation[] = [];
  for (const raw of data) {
    const item = raw as RawMetar;
    if (!item.icaoId || typeof item.lat !== "number" || typeof item.lon !== "number") continue;
    const tempC = typeof item.temp === "number" ? Math.round(item.temp * 10) / 10 : null;
    const dewC = typeof item.dewp === "number" ? Math.round(item.dewp * 10) / 10 : null;
    const humidityPct = tempC !== null && dewC !== null ? relativeHumidityPct(tempC, dewC) : null;
    const windKmh = typeof item.wspd === "number" ? Math.round(item.wspd * 1.852 * 10) / 10 : null;
    const windGustKmh = typeof item.wgst === "number" ? Math.round(item.wgst * 1.852 * 10) / 10 : null;
    const windDirection = typeof item.wdir === "number" ? compassFr(item.wdir) : null;
    const pressureHpa = typeof item.altim === "number" ? Math.round(item.altim) : null;
    const visib = parseVisibility(item.visib);
    const observedWeather = parseObservedWeather(item.wxString, item.cover);
    const observedAt =
      typeof item.reportTime === "string"
        ? item.reportTime
        : typeof item.obsTime === "number"
          ? new Date(item.obsTime * 1000).toISOString()
          : new Date().toISOString();

    rows.push({
      icaoId: item.icaoId,
      label: STATION_LABELS[item.icaoId] ?? item.name ?? item.icaoId,
      name: item.name ?? item.icaoId,
      latitude: item.lat,
      longitude: item.lon,
      observedAt,
      temperatureC: tempC,
      dewPointC: dewC,
      humidityPct,
      windKmh,
      windGustKmh,
      windDirection,
      pressureHpa,
      visibilityKm: visib.km,
      visibilityLabel: visib.label,
      observedWeather,
      rawOb: item.rawOb ?? null,
    });
  }
  return rows;
}

interface StationCache {
  version: number;
  fetchedAt: number;
  rows: MetarStation[];
}

const STATION_CACHE_VERSION = 2;

const globalForStations = globalThis as typeof globalThis & {
  __dwiStationsCache?: StationCache;
  __dwiStationHistoryCache?: StationCache;
};

const MIN_METAR_REFRESH_MS = 30 * 1000;

export async function getMetarStations(force = false): Promise<MetarStation[]> {
  const cache = globalForStations.__dwiStationsCache;
  const maxAge = force ? MIN_METAR_REFRESH_MS : CACHE_TTL_MS;
  if (cache && cache.version === STATION_CACHE_VERSION && Date.now() - cache.fetchedAt < maxAge) {
    return cache.rows;
  }

  try {
    const response = await fetch(METAR_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return cache?.rows ?? [];
    const rows = parseMetarRows(await response.json());
    globalForStations.__dwiStationsCache = { version: STATION_CACHE_VERSION, fetchedAt: Date.now(), rows };
    return rows;
  } catch {
    return cache?.rows ?? [];
  }
}

export async function getMetarStationHistory(hours = 24, force = false): Promise<MetarStation[]> {
  const cache = globalForStations.__dwiStationHistoryCache;
  const maxAge = force ? MIN_METAR_REFRESH_MS : CACHE_TTL_MS;
  if (cache && cache.version === STATION_CACHE_VERSION && Date.now() - cache.fetchedAt < maxAge) {
    return cache.rows;
  }

  const clampedHours = Math.max(1, Math.min(48, Math.round(hours)));
  try {
    const response = await fetch(`${METAR_URL}&hours=${clampedHours}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return cache?.rows ?? [];
    const rows = parseMetarRows(await response.json());
    globalForStations.__dwiStationHistoryCache = { version: STATION_CACHE_VERSION, fetchedAt: Date.now(), rows };
    return rows;
  } catch {
    return cache?.rows ?? [];
  }
}

export async function refreshMetarStations(): Promise<MetarStation[]> {
  const [latest] = await Promise.all([getMetarStations(true), getMetarStationHistory(24, true)]);
  return latest;
}

export interface ModelMetarComparison {
  icaoId: string;
  stationLabel: string;
  observedAt: string;
  zoneName: string;
  distanceNote: string;
  tempModelC: number | null;
  tempMetarC: number | null;
  tempDeltaC: number | null;
  humidityModelPct: number | null;
  humidityMetarPct: number | null;
  humidityDeltaPct: number | null;
  windModelKmh: number | null;
  windMetarKmh: number | null;
  windDeltaKmh: number | null;
  rawOb: string | null;
}

const COMPARISON_PAIRS: { icaoId: string; zoneKey: string; distanceNote: string }[] = [
  { icaoId: "GOOY", zoneKey: "yoff", distanceNote: "Même secteur (~1 km)" },
  { icaoId: "GOBD", zoneKey: "rufisque", distanceNote: "Diass (~22 km à l’est de Rufisque)" },
];

function diff(model: number | null, metar: number | null): number | null {
  if (model === null || metar === null) return null;
  return Math.round((model - metar) * 10) / 10;
}

export function buildModelMetarComparisons(
  stations: MetarStation[],
  readings: {
    key: string;
    name: string;
    temperatureC: number | null;
    humidityPct: number | null;
    windKmh: number | null;
  }[],
): ModelMetarComparison[] {
  const stationById = new Map(stations.map((s) => [s.icaoId, s]));
  const readingByKey = new Map(readings.map((r) => [r.key, r]));

  const rows: ModelMetarComparison[] = [];
  for (const pair of COMPARISON_PAIRS) {
    const station = stationById.get(pair.icaoId);
    const reading = readingByKey.get(pair.zoneKey);
    if (!station || !reading) continue;
    rows.push({
      icaoId: station.icaoId,
      stationLabel: station.label,
      observedAt: station.observedAt,
      zoneName: reading.name,
      distanceNote: pair.distanceNote,
      tempModelC: reading.temperatureC,
      tempMetarC: station.temperatureC,
      tempDeltaC: diff(reading.temperatureC, station.temperatureC),
      humidityModelPct: reading.humidityPct,
      humidityMetarPct: station.humidityPct,
      humidityDeltaPct: diff(reading.humidityPct, station.humidityPct),
      windModelKmh: reading.windKmh,
      windMetarKmh: station.windKmh,
      windDeltaKmh: diff(reading.windKmh, station.windKmh),
      rawOb: station.rawOb,
    });
  }
  return rows;
}

function fmtFr(value: number, digits = 1): string {
  return value.toFixed(digits).replace(".", ",");
}

function fmtSignedFr(value: number, digits = 1): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(digits).replace(".", ",")}`;
}

export interface MetarDiagnosticSummary {
  coastalInlandNote: string | null;
  modelBiasNotes: string[];
  hasNotableBias: boolean;
}

export function summarizeModelMetarComparisons(
  stations: MetarStation[],
  comparisons: ModelMetarComparison[],
): MetarDiagnosticSummary {
  const gooy = stations.find((s) => s.icaoId === "GOOY");
  const gobd = stations.find((s) => s.icaoId === "GOBD");

  let coastalInlandNote: string | null = null;
  if (
    gooy &&
    gobd &&
    gooy.temperatureC !== null &&
    gobd.temperatureC !== null
  ) {
    const dt = Math.round((gooy.temperatureC - gobd.temperatureC) * 10) / 10;
    const tempPhrase =
      Math.abs(dt) < 0.5
        ? `Température similaire entre côte (GOOY ${fmtFr(gooy.temperatureC)} °C) et intérieur (GOBD ${fmtFr(gobd.temperatureC)} °C).`
        : dt > 0
          ? `Côte plus douce que l’intérieur : GOOY ${fmtFr(gooy.temperatureC)} °C contre GOBD ${fmtFr(gobd.temperatureC)} °C (+${fmtFr(dt)} °C sur la côte).`
          : `Côte plus fraîche que l’intérieur : GOOY ${fmtFr(gooy.temperatureC)} °C contre GOBD ${fmtFr(gobd.temperatureC)} °C (${fmtSignedFr(dt)} °C sur la côte).`;
    const humPhrase =
      gooy.humidityPct !== null && gobd.humidityPct !== null
        ? ` Humidité mesurée : ${gooy.humidityPct} % à GOOY vs ${gobd.humidityPct} % à GOBD.`
        : "";
    coastalInlandNote = `${tempPhrase}${humPhrase}`;
  }

  const modelBiasNotes: string[] = [];
  let hasNotableBias = false;
  for (const row of comparisons) {
    const parts: string[] = [];
    if (row.tempDeltaC !== null) {
      if (Math.abs(row.tempDeltaC) >= 1.5) {
        hasNotableBias = true;
        parts.push(
          `température ${row.tempDeltaC > 0 ? "surestimée" : "sous-estimée"} de ${fmtFr(Math.abs(row.tempDeltaC))} °C`,
        );
      } else {
        parts.push(`température proche (${fmtSignedFr(row.tempDeltaC)} °C)`);
      }
    }
    if (row.humidityDeltaPct !== null) {
      if (Math.abs(row.humidityDeltaPct) >= 15) {
        hasNotableBias = true;
        parts.push(
          `humidité ${row.humidityDeltaPct > 0 ? "surestimée" : "sous-estimée"} de ${fmtFr(Math.abs(row.humidityDeltaPct), 0)} %`,
        );
      }
    }
    if (row.windDeltaKmh !== null && Math.abs(row.windDeltaKmh) >= 5) {
      hasNotableBias = true;
      parts.push(
        `vent ${row.windDeltaKmh > 0 ? "surestimé" : "sous-estimé"} de ${fmtFr(Math.abs(row.windDeltaKmh))} km/h`,
      );
    }
    if (parts.length) {
      modelBiasNotes.push(`${row.zoneName} vs ${row.icaoId} : ${parts.join(", ")}.`);
    }
  }

  return { coastalInlandNote, modelBiasNotes, hasNotableBias };
}
