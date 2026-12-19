"""Seuils des alertes météo du tableau de bord.

IMPORTANT : valeurs PROVISOIRES, non officielles, à calibrer sur des observations
locales (Open-Meteo, ANACIM). Ce ne sont pas des seuils de santé ou de sécurité.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class AlertThresholds:
    rain_watch_mm: float = 5.0  # cumul prévu aujourd'hui -> vigilance
    rain_warning_mm: float = 20.0  # cumul prévu aujourd'hui -> alerte
    strong_wind_kmh: float = 35.0  # vent horaire maximal prévu aujourd'hui -> information

    def __post_init__(self) -> None:
        if not 0 < self.rain_watch_mm < self.rain_warning_mm:
            raise ValueError("Il faut 0 < rain_watch_mm < rain_warning_mm")
        if self.strong_wind_kmh <= 0:
            raise ValueError("strong_wind_kmh doit être > 0")


DEFAULT_ALERT_THRESHOLDS = AlertThresholds()
