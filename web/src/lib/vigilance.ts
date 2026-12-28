import type { DashboardData } from "./types";

export type VigilanceLevel = "normal" | "cool" | "watch" | "warning" | "danger" | "unavailable";

export type VigilanceCategoryKey = "cool" | "heat" | "wind" | "uv" | "rain" | "overall";

export interface VigilanceDetailRow {
  label: string;
  value: string;
}

export interface VigilanceItem {
  key: VigilanceCategoryKey;
  title: string;
  statusLabel: string;
  level: VigilanceLevel;
  value: string;
  summary: string;
  details: VigilanceDetailRow[];
  isGlobal?: boolean;
}

export interface DailyVigilanceExtra {
  date: string;
  longLabel: string;
  conditionLabel: string;
  sunrise: string | null;
  sunset: string | null;
  sunshineHours: number | null;
  uvMax: number | null;
  rainMm: number | null;
  rainProbPct: number | null;
  windMaxKmh: number | null;
  windGustsMaxKmh: number | null;
  windDirLabel: string | null;
  minC: number | null;
  maxC: number | null;
}

export interface DakarForecastExtras {
  uvMax: number | null;
  currentUv: number | null;
  rainProbPct: number | null;
  rainMm: number | null;
  windGustsKmh: number | null;
  windGustsMaxKmh: number | null;
  windMaxKmh: number | null;
  minC: number | null;
  maxC: number | null;
  fetchedAt: string | null;
  daily?: DailyVigilanceExtra[];
}

export interface VigilanceReport {
  city: string;
  periodLabel: string;
  isToday: boolean;
  updatedAt: string | null;
  hasMetar: boolean;
  hasExtras: boolean;
  overall: VigilanceItem;
  items: VigilanceItem[];
}

/**
 * Seuils locaux provisoires DWI adaptés au climat côtier sahélien de Dakar.
 * Non officiels : distincts des vigilances et bulletins émis par l'ANACIM.
 */
export const VIGILANCE_THRESHOLDS = {
  heat: {
    watchC: 33,
    warningC: 36,
    dangerC: 39,
  },
  rain: {
    watchMm: 5,
    watchProbPct: 60,
    watchProbMinMm: 2,
    warningMm: 20,
    dangerMm: 50,
  },
  wind: {
    watchKmh: 32,
    warningKmh: 45,
    dangerKmh: 60,
    watchGustKmh: 45,
    warningGustKmh: 60,
    dangerGustKmh: 80,
  },
  uv: {
    watch: 6,
    warning: 8,
    danger: 11,
  },
  cool: {
    // Fraîcheur saisonnière / nocturne propre à Dakar (jamais classée en danger rouge).
    nightCoolC: 20,
    nightMarkedCoolC: 17,
    dayCoolMaxC: 22,
    dropWatchC: 1.5,
  },
} as const;

const SEVERITY_RANK: Record<VigilanceLevel, number> = {
  unavailable: -1,
  normal: 0,
  cool: 0,
  watch: 1,
  warning: 2,
  danger: 3,
};

function fr(value: number, digits = 1): string {
  return value.toFixed(digits).replace(".", ",");
}

function uvCategory(uv: number): string {
  if (uv < 3) return "Faible";
  if (uv < 6) return "Modéré";
  if (uv < 8) return "Élevé";
  if (uv < 11) return "Très élevé";
  return "Extrême";
}

function statusText(level: VigilanceLevel): string {
  switch (level) {
    case "normal":
      return "Normal";
    case "cool":
      return "Fraîcheur";
    case "watch":
      return "À surveiller";
    case "warning":
      return "Vigilance";
    case "danger":
      return "Vigilance élevée";
    default:
      return "Données indisponibles";
  }
}

export function buildDakarVigilanceReportForDay(
  dashboard: DashboardData,
  dayIndex: number,
  extras?: DakarForecastExtras | null,
): VigilanceReport {
  const { current, forecast, comfortIndicators, meta } = dashboard;
  const safeIdx = Math.max(0, Math.min(Math.max(0, forecast.length - 1), dayIndex));
  const isToday = safeIdx === 0;
  const selectedDay = forecast[safeIdx] ?? null;
  const nextDay = forecast[safeIdx + 1] ?? null;
  const dailyExtra = extras?.daily?.[safeIdx] ?? null;
  const periodLabel = isToday
    ? "Aujourd'hui"
    : dailyExtra?.longLabel ?? selectedDay?.label ?? `J+${safeIdx}`;

  // N'associer les observations réelles METAR qu'à la journée actuelle (jamais aux jours futurs).
  const metarStations = isToday ? (meta?.metarStations ?? []) : [];
  const gooy = metarStations.find((s) => s.icaoId === "GOOY") ?? null;
  const gobd = metarStations.find((s) => s.icaoId === "GOBD") ?? null;
  const coolingInd = isToday
    ? (comfortIndicators.find((i) => i.code === "nocturnal_cooling") ?? null)
    : null;

  const modelSourceTag = isToday
    ? "Open-Meteo (actuel + jour) + METAR"
    : `Open-Meteo (prévision — ${periodLabel})`;

  // 1. FRAÎCHEUR (adaptée au climat local de Dakar — bleu, jamais confondue avec un danger)
  const minVal = selectedDay?.minC ?? dailyExtra?.minC ?? null;
  const maxVal = selectedDay?.maxC ?? dailyExtra?.maxC ?? null;
  const weekMin = forecast.length ? Math.min(...forecast.map((d) => d.minC)) : null;
  const dropMatch =
    coolingInd?.detail.match(/Inter-nuits : baisse de ([\d,]+) °C/) ??
    coolingInd?.detail.match(/baisse de ([\d,]+) °C/);
  const dropC = dropMatch ? Number(dropMatch[1].replace(",", ".")) : null;
  const metarTempList = metarStations
    .map((s) => s.temperatureC)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const metarTempText = metarTempList.length
    ? [
        gooy?.temperatureC != null ? `GOOY ${fr(gooy.temperatureC, 1)} °C` : "",
        gobd?.temperatureC != null ? `GOBD ${fr(gobd.temperatureC, 1)} °C` : "",
      ].filter(Boolean).join(" · ")
    : "Indisponible";

  const isMarkedCool =
    (minVal !== null && minVal <= VIGILANCE_THRESHOLDS.cool.nightMarkedCoolC) ||
    (isToday && dropC !== null && dropC >= VIGILANCE_THRESHOLDS.cool.dropWatchC && minVal !== null && minVal <= VIGILANCE_THRESHOLDS.cool.nightCoolC);
  const isSeasonalCool =
    (minVal !== null && minVal <= VIGILANCE_THRESHOLDS.cool.nightCoolC) ||
    (maxVal !== null && maxVal <= VIGILANCE_THRESHOLDS.cool.dayCoolMaxC) ||
    (isToday && dropC !== null && dropC >= VIGILANCE_THRESHOLDS.cool.dropWatchC);

  const coolLevel: VigilanceLevel =
    minVal === null && weekMin === null
      ? "unavailable"
      : isMarkedCool || isSeasonalCool
        ? "cool"
        : "normal";

  const coolDetails: VigilanceDetailRow[] = [
    { label: "Période", value: periodLabel },
    { label: "Minimale prévue", value: minVal !== null ? `${fr(minVal, 0)} °C` : "Indisponible" },
    ...(nextDay ? [{ label: "Lendemain (min.)", value: `${nextDay.minC} °C` }] : []),
    ...(isToday && coolingInd ? [{ label: "Évolution nocturne", value: coolingInd.detail }] : []),
    ...(isToday ? [{ label: "Observations METAR", value: metarTempText }] : []),
    {
      label: "Seuils locaux (Dakar)",
      value: `≤ ${VIGILANCE_THRESHOLDS.cool.nightCoolC} °C (fraîcheur saisonnière) · ≤ ${VIGILANCE_THRESHOLDS.cool.nightMarkedCoolC} °C (marquée)`,
    },
    { label: "Source", value: isToday && metarTempList.length ? modelSourceTag : "Open-Meteo (prévision)" },
  ];

  const coolItem: VigilanceItem = {
    key: "cool",
    title: "Fraîcheur",
    statusLabel: coolLevel === "cool" ? (isMarkedCool ? "Fraîcheur marquée" : "Fraîcheur") : statusText(coolLevel),
    level: coolLevel,
    value: minVal !== null ? `Min ${fr(minVal, 0)} °C` : "—",
    summary:
      coolLevel === "unavailable"
        ? "Minimales nocturnes indisponibles."
        : isMarkedCool
          ? `Nuit sensiblement fraîche (${periodLabel.toLowerCase()} : min. ${fr(minVal ?? 0, 0)} °C).`
          : isSeasonalCool
            ? `Fraîcheur saisonnière normale à Dakar (min. ${fr(minVal ?? weekMin ?? 0, 0)} °C).`
            : `Minimale douce (${minVal !== null ? `${fr(minVal, 0)} °C` : "—"}), sans baisse marquée.`,
    details: coolDetails,
  };

  // 2. FORTES CHALEURS
  const heatCandidates: number[] = [];
  if (maxVal !== null) heatCandidates.push(maxVal);
  if (isToday) {
    if (Number.isFinite(current.temperatureC)) heatCandidates.push(current.temperatureC);
    if (Number.isFinite(current.feelsLikeC)) heatCandidates.push(current.feelsLikeC);
    if (metarTempList.length) heatCandidates.push(Math.max(...metarTempList));
  }
  const peakHeat = heatCandidates.length ? Math.max(...heatCandidates) : null;
  const heatLevel: VigilanceLevel =
    peakHeat === null
      ? "unavailable"
      : peakHeat >= VIGILANCE_THRESHOLDS.heat.dangerC
        ? "danger"
        : peakHeat >= VIGILANCE_THRESHOLDS.heat.warningC
          ? "warning"
          : peakHeat >= VIGILANCE_THRESHOLDS.heat.watchC
            ? "watch"
            : "normal";

  const heatItem: VigilanceItem = {
    key: "heat",
    title: "Fortes chaleurs",
    statusLabel: statusText(heatLevel),
    level: heatLevel,
    value: isToday
      ? `${Math.round(current.temperatureC)} °C`
      : maxVal !== null
        ? `Max ${fr(maxVal, 0)} °C`
        : "—",
    summary:
      heatLevel === "unavailable"
        ? "Températures indisponibles."
        : heatLevel === "normal"
          ? `Sous le seuil de surveillance (${VIGILANCE_THRESHOLDS.heat.watchC} °C).`
          : `Pic jusqu'à ${fr(peakHeat ?? 0, 0)} °C (${periodLabel.toLowerCase()}).`,
    details: [
      { label: "Période", value: periodLabel },
      ...(isToday
        ? [{ label: "Modèle Open-Meteo", value: `${fr(current.temperatureC, 1)} °C (ressenti ${fr(current.feelsLikeC, 1)} °C)` }]
        : []),
      { label: "Max prévue", value: maxVal !== null ? `${fr(maxVal, 0)} °C` : "Indisponible" },
      ...(isToday ? [{ label: "Observations METAR", value: metarTempText }] : []),
      {
        label: "Seuils applicables",
        value: `Jaune ${VIGILANCE_THRESHOLDS.heat.watchC} °C · Orange ${VIGILANCE_THRESHOLDS.heat.warningC} °C · Rouge ${VIGILANCE_THRESHOLDS.heat.dangerC} °C`,
      },
      { label: "Source", value: isToday && metarTempList.length ? modelSourceTag : "Open-Meteo (prévision)" },
    ],
  };

  // 3. VENTS FORTS
  const metarWindList = metarStations
    .map((s) => s.windKmh)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const metarGustList = metarStations
    .map((s) => s.windGustKmh)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const metarMaxWind = metarWindList.length ? Math.max(...metarWindList) : null;
  const metarMaxGust = metarGustList.length ? Math.max(...metarGustList) : null;

  const avgWindMax = Math.max(
    isToday ? current.windKmh : 0,
    dailyExtra?.windMaxKmh ?? (isToday ? (extras?.windMaxKmh ?? 0) : 0),
    metarMaxWind ?? 0,
  );
  const gustRef = isToday
    ? Math.max(
        dailyExtra?.windGustsMaxKmh ?? extras?.windGustsMaxKmh ?? -1,
        extras?.windGustsKmh ?? -1,
        metarMaxGust ?? -1,
      )
    : (dailyExtra?.windGustsMaxKmh ?? -1);
  const maxGust = gustRef >= 0 ? gustRef : null;

  const hasWindData = isToday || dailyExtra?.windMaxKmh != null || maxGust !== null;
  let windLevel: VigilanceLevel = hasWindData ? "normal" : "unavailable";
  if (hasWindData) {
    if (
      avgWindMax >= VIGILANCE_THRESHOLDS.wind.dangerKmh ||
      (maxGust !== null && maxGust >= VIGILANCE_THRESHOLDS.wind.dangerGustKmh)
    ) {
      windLevel = "danger";
    } else if (
      avgWindMax >= VIGILANCE_THRESHOLDS.wind.warningKmh ||
      (maxGust !== null && maxGust >= VIGILANCE_THRESHOLDS.wind.warningGustKmh)
    ) {
      windLevel = "warning";
    } else if (
      avgWindMax >= VIGILANCE_THRESHOLDS.wind.watchKmh ||
      (maxGust !== null && maxGust >= VIGILANCE_THRESHOLDS.wind.watchGustKmh)
    ) {
      windLevel = "watch";
    }
  }

  const displayWindValue = isToday
    ? `${Math.round(current.windKmh)} km/h`
    : dailyExtra?.windMaxKmh != null
      ? `Max ${Math.round(dailyExtra.windMaxKmh)} km/h`
      : "—";

  const windDir = isToday ? current.windDirection : (dailyExtra?.windDirLabel ?? null);

  const windItem: VigilanceItem = {
    key: "wind",
    title: "Vents forts",
    statusLabel: statusText(windLevel),
    level: windLevel,
    value: displayWindValue,
    summary:
      windLevel === "unavailable"
        ? "Prévisions de vent indisponibles."
        : windLevel === "normal"
          ? maxGust !== null
            ? `Vent modéré (rafales max ${Math.round(maxGust)} km/h).`
            : `Vent calme à modéré${windDir ? ` (${windDir})` : ""}.`
          : maxGust !== null
            ? `Vent jusqu'à ${Math.round(avgWindMax)} km/h · rafales ${Math.round(maxGust)} km/h.`
            : `Vent soutenu jusqu'à ${Math.round(avgWindMax)} km/h.`,
    details: [
      { label: "Période", value: periodLabel },
      ...(isToday
        ? [{ label: "Vent actuel (modèle)", value: `${Math.round(current.windKmh)} km/h (${current.windDirection})` }]
        : []),
      {
        label: "Vent max prévu",
        value: dailyExtra?.windMaxKmh != null
          ? `${Math.round(dailyExtra.windMaxKmh)} km/h${dailyExtra.windDirLabel ? ` (${dailyExtra.windDirLabel})` : ""}`
          : "Indisponible",
      },
      { label: "Rafales prévues", value: maxGust !== null ? `${Math.round(maxGust)} km/h` : "Indisponible" },
      ...(isToday
        ? [{
            label: "Observations METAR",
            value: metarMaxWind !== null
              ? [
                  gooy?.windKmh != null ? `GOOY ${fr(gooy.windKmh, 1)} km/h${gooy.windGustKmh != null ? ` (raf. ${fr(gooy.windGustKmh, 0)})` : ""}` : "",
                  gobd?.windKmh != null ? `GOBD ${fr(gobd.windKmh, 1)} km/h${gobd.windGustKmh != null ? ` (raf. ${fr(gobd.windGustKmh, 0)})` : ""}` : "",
                ].filter(Boolean).join(" · ")
              : "Indisponible",
          }]
        : []),
      {
        label: "Seuils applicables",
        value: `Moy. ${VIGILANCE_THRESHOLDS.wind.watchKmh}/${VIGILANCE_THRESHOLDS.wind.warningKmh}/${VIGILANCE_THRESHOLDS.wind.dangerKmh} · Raf. ${VIGILANCE_THRESHOLDS.wind.watchGustKmh}/${VIGILANCE_THRESHOLDS.wind.warningGustKmh}/${VIGILANCE_THRESHOLDS.wind.dangerGustKmh} km/h`,
      },
      { label: "Source", value: isToday && metarMaxWind !== null ? modelSourceTag : "Open-Meteo (prévision)" },
    ],
  };

  // 4. EXPOSITION UV ÉLEVÉE
  const uvMax = dailyExtra?.uvMax ?? (isToday ? (extras?.uvMax ?? null) : null);
  const currentUv = isToday ? (extras?.currentUv ?? null) : null;
  const uvRef = uvMax !== null ? uvMax : currentUv;
  const uvLevel: VigilanceLevel =
    uvRef === null
      ? "unavailable"
      : uvRef >= VIGILANCE_THRESHOLDS.uv.danger
        ? "danger"
        : uvRef >= VIGILANCE_THRESHOLDS.uv.warning
          ? "warning"
          : uvRef >= VIGILANCE_THRESHOLDS.uv.watch
            ? "watch"
            : "normal";

  const uvItem: VigilanceItem = {
    key: "uv",
    title: "Exposition UV élevée",
    statusLabel: statusText(uvLevel),
    level: uvLevel,
    value: uvMax !== null ? `UV ${fr(uvMax, 1)}` : currentUv !== null ? `UV ${fr(currentUv, 1)}` : "Indisponible",
    summary:
      uvRef === null
        ? "Indice UV momentanément indisponible."
        : `Niveau ${uvCategory(uvRef).toLowerCase()} prévu (${periodLabel.toLowerCase()})${currentUv !== null ? ` · actuel ${fr(currentUv, 1)}` : ""}.`,
    details: [
      { label: "Période", value: periodLabel },
      ...(isToday
        ? [{ label: "Indice UV actuel", value: currentUv !== null ? `${fr(currentUv, 1)} (${uvCategory(currentUv)})` : "Indisponible" }]
        : []),
      { label: "Indice UV max prévu", value: uvMax !== null ? `${fr(uvMax, 1)} (${uvCategory(uvMax)})` : "Indisponible" },
      {
        label: "Seuils applicables",
        value: `Élevé ≥ ${VIGILANCE_THRESHOLDS.uv.watch} · Très élevé ≥ ${VIGILANCE_THRESHOLDS.uv.warning} · Extrême ≥ ${VIGILANCE_THRESHOLDS.uv.danger}`,
      },
      { label: "Source", value: "Open-Meteo (modèle solaire)" },
    ],
  };

  // 5. FORTES PRÉCIPITATIONS
  const rainMm = selectedDay ? selectedDay.rainMm : (dailyExtra?.rainMm ?? null);
  const rainProbPct = dailyExtra?.rainProbPct ?? (isToday ? (extras?.rainProbPct ?? null) : null);
  const weekMaxRain = forecast.length ? Math.max(...forecast.map((d) => d.rainMm)) : null;

  const rainLevel: VigilanceLevel =
    rainMm === null
      ? "unavailable"
      : rainMm >= VIGILANCE_THRESHOLDS.rain.dangerMm
        ? "danger"
        : rainMm >= VIGILANCE_THRESHOLDS.rain.warningMm
          ? "warning"
          : rainMm >= VIGILANCE_THRESHOLDS.rain.watchMm ||
              (rainProbPct !== null &&
                rainProbPct >= VIGILANCE_THRESHOLDS.rain.watchProbPct &&
                rainMm >= VIGILANCE_THRESHOLDS.rain.watchProbMinMm)
            ? "watch"
            : "normal";

  const rainItem: VigilanceItem = {
    key: "rain",
    title: "Fortes précipitations",
    statusLabel: statusText(rainLevel),
    level: rainLevel,
    value: rainMm !== null ? `${fr(rainMm, 1)} mm` : "—",
    summary:
      rainMm === null
        ? "Prévisions de pluie indisponibles."
        : rainLevel === "normal"
          ? rainProbPct !== null
            ? `Risque faible (${Math.round(rainProbPct)} %).`
            : "Aucun risque de pluie importante prévu."
          : `Cumul prévu : ${fr(rainMm, 1)} mm${rainProbPct !== null ? ` (${Math.round(rainProbPct)} %)` : ""}.`,
    details: [
      { label: "Période", value: periodLabel },
      { label: "Cumul prévu", value: rainMm !== null ? `${fr(rainMm, 1)} mm` : "Indisponible" },
      { label: "Probabilité de pluie", value: rainProbPct !== null ? `${Math.round(rainProbPct)} %` : "Indisponible" },
      { label: "Pic prévu sur 7 jours", value: weekMaxRain !== null ? `${fr(weekMaxRain, 1)} mm` : "Indisponible" },
      {
        label: "Seuils applicables",
        value: `Jaune ${VIGILANCE_THRESHOLDS.rain.watchMm} mm · Orange ${VIGILANCE_THRESHOLDS.rain.warningMm} mm · Rouge ${VIGILANCE_THRESHOLDS.rain.dangerMm} mm`,
      },
      { label: "Source", value: "Open-Meteo (prévision)" },
    ],
  };

  // 6. SITUATION GÉNÉRALE (état global calculé à partir des seuils de vigilance, pas une alerte supplémentaire)
  const alertIndicators = [heatItem, windItem, uvItem, rainItem];
  const triggered = alertIndicators.filter(
    (item) => item.level === "watch" || item.level === "warning" || item.level === "danger",
  );
  const highestAlert = triggered.reduce<VigilanceLevel>(
    (acc, item) => (SEVERITY_RANK[item.level] > SEVERITY_RANK[acc] ? item.level : acc),
    "normal",
  );
  const allUnavailable = [...alertIndicators, coolItem].every((i) => i.level === "unavailable");

  const overallLevel: VigilanceLevel = allUnavailable
    ? "unavailable"
    : triggered.length > 0
      ? highestAlert
      : "normal";

  const overallTitle =
    overallLevel === "normal"
      ? "Situation normale"
      : overallLevel === "unavailable"
        ? "État global indisponible"
        : `Vigilance active (${triggered.length})`;

  const overallSummary =
    overallLevel === "normal"
      ? coolLevel === "cool"
        ? "Aucun seuil de vigilance dépassé (fraîcheur saisonnière suivie)."
        : `Aucun seuil de vigilance dépassé (${periodLabel.toLowerCase()}).`
      : overallLevel === "unavailable"
        ? "Données insuffisantes pour établir l'état global."
        : `Points actifs : ${triggered.map((t) => t.title).join(", ")}.`;

  const overallItem: VigilanceItem = {
    key: "overall",
    title: overallTitle,
    statusLabel: statusText(overallLevel),
    level: overallLevel,
    value: overallLevel === "normal" ? "RAS" : triggered.length > 0 ? `${triggered.length} point${triggered.length > 1 ? "s" : ""}` : "—",
    summary: overallSummary,
    isGlobal: true,
    details: [
      { label: "Période", value: periodLabel },
      { label: "Nature", value: "Synthèse globale (ne constitue pas une alerte supplémentaire)" },
      {
        label: "Seuils dépassés",
        value: triggered.length > 0 ? triggered.map((t) => `${t.title} (${t.statusLabel})`).join(" · ") : "Aucun",
      },
      {
        label: "Fraîcheur locale",
        value: coolLevel === "cool" ? "Fraîcheur saisonnière suivie séparément (non dangereuse)" : "Non marquée",
      },
      {
        label: "Sources utilisées",
        value: `Open-Meteo${extras ? " + UV/rafales" : ""}${metarStations.length ? ` + ${metarStations.length} METAR` : ""}`,
      },
    ],
  };

  return {
    city: current.location || "Dakar",
    periodLabel,
    isToday,
    updatedAt: meta?.collectedAt ?? extras?.fetchedAt ?? null,
    hasMetar: metarStations.length > 0,
    hasExtras: Boolean(extras),
    overall: overallItem,
    items: [coolItem, heatItem, windItem, uvItem, rainItem, overallItem],
  };
}

export function buildDakarVigilanceReport(
  dashboard: DashboardData,
  extras?: DakarForecastExtras | null,
): VigilanceReport {
  return buildDakarVigilanceReportForDay(dashboard, 0, extras);
}
