export type ConditionCode = "sunny" | "partly" | "cloudy" | "rain" | "storm";

export interface CurrentConditions {
  location: string;
  temperatureC: number;
  feelsLikeC: number;
  humidityPct: number;
  windKmh: number;
  windDirection: string;
  pressureHpa: number;
  condition: ConditionCode;
  conditionLabel: string;
}

export interface ForecastDay {
  label: string;
  condition: ConditionCode;
  maxC: number;
  minC: number;
  rainMm: number;
}

export type AlertLevel = "info" | "watch" | "warning";

export interface WeatherAlert {
  id: string;
  level: AlertLevel;
  title: string;
  message: string;
  period: string;
}

export interface HourlyPoint {
  hour: string;
  temperatureC: number;
  windKmh: number;
}

export type FeatureStatus = "implemented" | "planned";
export type ComfortStatus = "available" | "insufficient_data" | "unavailable" | "error";

export interface ComfortMetric {
  label: string;
  value: string;
}

export interface ComfortIndicator {
  code: string;
  name: string;
  description: string;
  status: FeatureStatus | ComfortStatus;
  value: string;
  detail: string;
  method?: string;
  variables?: string;
  source?: string;
  referencePeriod?: string;
  limits?: string;
  metrics?: ComfortMetric[];
}

export interface ComfortInsight {
  title: string;
  summary: string;
  impact: string;
  recommendation: string;
}

export interface PipelineStage {
  name: string;
  subtitle: string;
  status: FeatureStatus;
}

export interface DashboardStationSummary {
  icaoId: string;
  label: string;
  observedAt: string;
  temperatureC: number | null;
  dewPointC: number | null;
  humidityPct: number | null;
  windKmh: number | null;
  windGustKmh: number | null;
  windDirection: string | null;
  pressureHpa: number | null;
  visibilityLabel: string | null;
  observedWeather: string | null;
  rawOb: string | null;
}

export interface DashboardMetarComparison {
  icaoId: string;
  stationLabel: string;
  observedAt: string;
  zoneName: string;
  tempModelC: number | null;
  tempMetarC: number | null;
  tempDeltaC: number | null;
  humidityModelPct: number | null;
  humidityMetarPct: number | null;
  humidityDeltaPct: number | null;
  windModelKmh: number | null;
  windMetarKmh: number | null;
  windDeltaKmh: number | null;
}

export interface DashboardMeta {
  collectedAt: string;
  source: "github-feed" | "open-meteo-fallback" | "external-api" | null;
  feedStatus: "fresh" | "stale" | "unavailable" | null;
  metarLastObservedAt: string | null;
  metarStations: DashboardStationSummary[];
  modelVsMetar: DashboardMetarComparison[];
}

export interface DashboardData {
  /** true quand les valeurs sont fictives (aucune API branchée). */
  isDemo: boolean;
  current: CurrentConditions;
  forecast: ForecastDay[];
  alerts: WeatherAlert[];
  hourly: HourlyPoint[];
  comfortIndicators: ComfortIndicator[];
  comfortInsight: ComfortInsight;
  pipeline: PipelineStage[];
  meta?: DashboardMeta;
}
