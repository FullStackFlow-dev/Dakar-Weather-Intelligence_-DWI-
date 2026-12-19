"""Construit la réponse du tableau de bord à partir d'un JSON Open-Meteo.

Calcul pur (sans réseau ni base) : testable avec des données simulées. Les
valeurs manquantes ne sont JAMAIS inventées : un champ indispensable absent
lève UpstreamDataError ; un jour de prévision incomplet est ignoré.

« Maintenant » vient de current.time (heure locale renvoyée par Open-Meteo avec
timezone=Africa/Dakar), jamais de l'horloge du serveur : aucune hypothèse de fuseau.
"""

from __future__ import annotations

import math
from datetime import date, datetime
from typing import Any, Mapping

import numpy as np
import pandas as pd

from app.api.dashboard_schema import (
    ComfortIndicator,
    ComfortInsight,
    CurrentConditions,
    DashboardPayload,
    ForecastDay,
    HourlyPoint,
    PipelineStage,
    WeatherAlert,
)
from app.intelligence.comfort.apparent_temperature import apparent_temperature, kmh_to_ms
from app.intelligence.comfort.insights import nights_label, nocturnal_cooling_insight
from app.intelligence.comfort.nocturnal_cooling import detect_nocturnal_cooling, nightly_aggregate
from app.intelligence.comfort.thresholds import DEFAULT_THRESHOLDS, ComfortThresholds
from app.intelligence.weather.alert_thresholds import DEFAULT_ALERT_THRESHOLDS, AlertThresholds
from app.intelligence.weather.conditions import CONDITION_LABEL_FR, compass_fr, condition_from_wmo

LOCATION = "Dakar"
FORECAST_DAYS = 7
_DAY_LABELS = ("Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim.")

PIPELINE = (
    PipelineStage(name="Ingestion", subtitle="API météo", status="implemented"),
    PipelineStage(name="Bronze", subtitle="Instantanés PostgreSQL", status="implemented"),
    PipelineStage(name="Silver", subtitle="Données nettoyées et normalisées", status="implemented"),
    PipelineStage(name="Gold", subtitle="Agrégats météo journaliers", status="implemented"),
    PipelineStage(name="BI & Insights", subtitle="Tableaux de bord, alertes, rapports", status="planned"),
)


class UpstreamDataError(Exception):
    """Réponse Open-Meteo incomplète ou inattendue."""


def _require(mapping: Any, key: str) -> Any:
    try:
        value = mapping[key]
    except (KeyError, TypeError, IndexError):
        raise UpstreamDataError(f"Champ manquant dans la réponse météo : {key}") from None
    return value


def _number(value: Any, name: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or math.isnan(value):
        raise UpstreamDataError(f"Valeur absente ou invalide : {name}")
    return float(value)


def _fr(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


def _iso(value: Any, name: str) -> datetime:
    try:
        return datetime.fromisoformat(str(value))
    except ValueError:
        raise UpstreamDataError(f"Horodatage invalide : {name}") from None


def _forecast(daily: Mapping, today: date) -> list[tuple[date, ForecastDay]]:
    times = _require(daily, "time")
    cols = {k: _require(daily, k) for k in ("weather_code", "temperature_2m_max", "temperature_2m_min", "precipitation_sum")}
    if any(len(c) != len(times) for c in cols.values()):
        raise UpstreamDataError("Tableaux journaliers de longueurs différentes")
    days: list[tuple[date, ForecastDay]] = []
    for i, t in enumerate(times):
        d = date.fromisoformat(str(t))
        if d < today:
            continue
        vals = [cols[k][i] for k in cols]
        if any(v is None for v in vals):
            continue  # jour incomplet : ignoré, jamais complété
        code, tmax, tmin, rain = vals
        days.append(
            (
                d,
                ForecastDay(
                    label=_DAY_LABELS[d.weekday()],
                    condition=condition_from_wmo(int(code)),
                    max_c=round(float(tmax)),
                    min_c=round(float(tmin)),
                    rain_mm=round(float(rain), 1),
                ),
            )
        )
        if len(days) == FORECAST_DAYS:
            break
    if not days:
        raise UpstreamDataError("Aucune prévision journalière exploitable")
    return days


def _hourly_frame(hourly: Mapping) -> tuple[list[datetime], pd.DataFrame]:
    times = [_iso(t, "hourly.time") for t in _require(hourly, "time")]
    cols = {k: _require(hourly, k) for k in ("temperature_2m", "relative_humidity_2m", "wind_speed_10m")}
    if any(len(c) != len(times) for c in cols.values()):
        raise UpstreamDataError("Tableaux horaires de longueurs différentes")

    def arr(values: list) -> np.ndarray:
        return np.array([np.nan if v is None else v for v in values], dtype=float)

    df = pd.DataFrame(
        {
            "temperature_c": arr(cols["temperature_2m"]),
            "humidity_pct": arr(cols["relative_humidity_2m"]),
            "wind_kmh": arr(cols["wind_speed_10m"]),
        },
        index=pd.DatetimeIndex(times),
    )
    df["wind_ms"] = kmh_to_ms(df["wind_kmh"].to_numpy())
    return times, df


def build_dashboard(
    raw: Mapping,
    comfort: ComfortThresholds = DEFAULT_THRESHOLDS,
    alerts_cfg: AlertThresholds = DEFAULT_ALERT_THRESHOLDS,
) -> DashboardPayload:
    cur = _require(raw, "current")
    now = _iso(_require(cur, "time"), "current.time")

    temp = _number(_require(cur, "temperature_2m"), "temperature_2m")
    humidity = _number(_require(cur, "relative_humidity_2m"), "relative_humidity_2m")
    wind = _number(_require(cur, "wind_speed_10m"), "wind_speed_10m")
    wind_deg = _number(_require(cur, "wind_direction_10m"), "wind_direction_10m")
    pressure = _number(_require(cur, "surface_pressure"), "surface_pressure")
    feels = _number(_require(cur, "apparent_temperature"), "apparent_temperature")
    code = int(_number(_require(cur, "weather_code"), "weather_code"))
    condition = condition_from_wmo(code)

    current = CurrentConditions(
        location=LOCATION,
        temperature_c=round(temp, 1),
        feels_like_c=round(feels, 1),
        humidity_pct=round(humidity),
        wind_kmh=round(wind),
        wind_direction=compass_fr(wind_deg),
        pressure_hpa=round(pressure),
        condition=condition,
        condition_label=CONDITION_LABEL_FR[condition],
    )

    days = _forecast(_require(raw, "daily"), now.date())
    times, df = _hourly_frame(_require(raw, "hourly"))

    # Courbe des 24 h du jour courant (observé + prévu), points incomplets ignorés.
    hourly = [
        HourlyPoint(hour=f"{t.hour:02d}h", temperature_c=round(float(r.temperature_c), 1), wind_kmh=round(float(r.wind_kmh)))
        for t, r in zip(times, df.itertuples())
        if t.date() == now.date() and not (math.isnan(r.temperature_c) or math.isnan(r.wind_kmh))
    ]

    # Refroidissement nocturne : uniquement sur l'observé, et jamais sur une nuit en cours.
    observed = df[df.index <= pd.Timestamp(now)]
    mins = nightly_aggregate(observed, "temperature_c", "min", thresholds=comfort)
    winds = nightly_aggregate(observed, "wind_ms", "mean", thresholds=comfort)
    if now.hour + now.minute / 60 < comfort.default_sunrise_hour:
        today_night = pd.Timestamp(now.date())
        mins = mins.drop(index=today_night, errors="ignore")
        winds = winds.drop(index=today_night, errors="ignore")
    cooling = detect_nocturnal_cooling(mins, nightly_wind=winds, thresholds=comfort)
    insight = nocturnal_cooling_insight(cooling, comfort)

    try:
        own_at = apparent_temperature(temp, humidity, kmh_to_ms(wind))
    except ValueError as exc:
        raise UpstreamDataError(str(exc)) from exc

    if cooling.cooling_nights > 0:
        cooling_value = nights_label(cooling.cooling_nights)
        cooling_detail = (
            f"Minimale en baisse de {_fr(cooling.total_drop_c)} °C sur {nights_label(cooling.cooling_nights)} consécutives."
            if cooling.detected
            else f"Baisse sur {nights_label(cooling.cooling_nights)} seulement : en dessous du seuil de "
            f"{comfort.min_cooling_nights} nuits ou de {_fr(comfort.min_total_drop_c)} °C."
        )
    else:
        cooling_value = "—"
        cooling_detail = "Pas de baisse progressive sur les dernières nuits (ou données insuffisantes)."

    indicators = [
        ComfortIndicator(
            code="nocturnal_cooling",
            name="Refroidissement nocturne",
            description="Baisse inhabituelle de la température entre minuit et le lever du soleil.",
            status="implemented",
            value=cooling_value,
            detail=cooling_detail,
        ),
        ComfortIndicator(
            code="apparent_temperature",
            name="Sensation de fraîcheur",
            description="Effet combiné de la température, du vent et de l'humidité.",
            status="implemented",
            value=f"{_fr(own_at, 0)} °C",
            detail=f"Calcul DWI (température apparente) ; Open-Meteo indique {_fr(feels, 0)} °C.",
        ),
        ComfortIndicator(
            code="anomaly",
            name="Anomalie météorologique",
            description="Écart entre les conditions actuelles et les normales historiques.",
            status="implemented",
            value="—",
            detail="Calcul prêt ; la normale historique n'est pas encore disponible.",
        ),
        ComfortIndicator(
            code="sea_breeze", name="Vent de l'après-midi",
            description="Apparition ou renforcement des brises maritimes.",
            status="planned", value="—", detail="Indicateur prévu.",
        ),
        ComfortIndicator(
            code="comfort_temperature", name="Température de confort",
            description="Périodes où la température ressentie devient plus fraîche ou plus chaude.",
            status="planned", value="—", detail="Indicateur prévu.",
        ),
        ComfortIndicator(
            code="seasonal_transition", name="Transition saisonnière",
            description="Passage progressif vers des conditions plus fraîches et sèches.",
            status="planned", value="—", detail="Indicateur prévu.",
        ),
    ]

    # Alertes : règles simples, seuils provisoires (alert_thresholds.py).
    alerts: list[WeatherAlert] = []
    today_rain = days[0][1].rain_mm if days[0][0] == now.date() else 0.0
    if today_rain >= alerts_cfg.rain_watch_mm:
        warning = today_rain >= alerts_cfg.rain_warning_mm
        alerts.append(
            WeatherAlert(
                id="rain",
                level="warning" if warning else "watch",
                title="Alerte pluie" if warning else "Risque de pluie",
                message=f"Cumul de pluie prévu aujourd'hui à Dakar : {_fr(today_rain)} mm.",
                period="Aujourd'hui",
            )
        )
    if hourly and max(p.wind_kmh for p in hourly) >= alerts_cfg.strong_wind_kmh:
        alerts.append(
            WeatherAlert(
                id="wind",
                level="info",
                title="Vent soutenu",
                message=f"Vent horaire prévu jusqu'à {max(p.wind_kmh for p in hourly)} km/h aujourd'hui.",
                period="Aujourd'hui",
            )
        )
    if cooling.detected:
        alerts.append(
            WeatherAlert(
                id="night-cooling",
                level="info",
                title="Nuits plus fraîches",
                message="Les minimales nocturnes baissent progressivement depuis plusieurs nuits.",
                period=f"{cooling.cooling_nights} dernières nuits",
            )
        )

    return DashboardPayload(
        current=current,
        forecast=[d for _, d in days],
        alerts=alerts,
        hourly=hourly,
        comfort_indicators=indicators,
        comfort_insight=ComfortInsight(
            title=insight.title, summary=insight.summary, impact=insight.impact, recommendation=insight.recommendation
        ),
        pipeline=list(PIPELINE),
    )
