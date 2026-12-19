"""Contrat JSON de GET /dashboard.

Les noms sérialisés sont en camelCase et DOIVENT rester identiques aux types
TypeScript de l'interface (web/src/lib/types.ts, interface DashboardData, sans le
champ isDemo que l'interface ajoute elle-même).
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

ConditionCode = Literal["sunny", "partly", "cloudy", "rain", "storm"]
AlertLevel = Literal["info", "watch", "warning"]
FeatureStatus = Literal["implemented", "planned"]


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class CurrentConditions(CamelModel):
    location: str
    temperature_c: float
    feels_like_c: float
    humidity_pct: int
    wind_kmh: int
    wind_direction: str
    pressure_hpa: int
    condition: ConditionCode
    condition_label: str


class ForecastDay(CamelModel):
    label: str
    condition: ConditionCode
    max_c: int
    min_c: int
    rain_mm: float


class WeatherAlert(CamelModel):
    id: str
    level: AlertLevel
    title: str
    message: str
    period: str


class HourlyPoint(CamelModel):
    hour: str
    temperature_c: float
    wind_kmh: int


class ComfortIndicator(CamelModel):
    code: str
    name: str
    description: str
    status: FeatureStatus
    value: str
    detail: str


class ComfortInsight(CamelModel):
    title: str
    summary: str
    impact: str
    recommendation: str


class PipelineStage(CamelModel):
    name: str
    subtitle: str
    status: FeatureStatus


class DashboardPayload(CamelModel):
    current: CurrentConditions
    forecast: list[ForecastDay]
    alerts: list[WeatherAlert]
    hourly: list[HourlyPoint]
    comfort_indicators: list[ComfortIndicator]
    comfort_insight: ComfortInsight
    pipeline: list[PipelineStage]
