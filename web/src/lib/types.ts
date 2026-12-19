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

export interface ComfortIndicator {
  code: string;
  name: string;
  description: string;
  status: FeatureStatus;
  value: string;
  detail: string;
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
}
