"""Seuils du module Comfort.

IMPORTANT : toutes les valeurs ci-dessous sont PROVISOIRES. Ce ne sont pas
des seuils officiels de santé ou de sécurité. Elles doivent être calibrées
sur des observations locales (Open-Meteo, ANACIM) avant tout usage réel.
Aucune autre partie du code ne doit coder un seuil « en dur » : tout passe
par ComfortThresholds.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class ComfortThresholds:
    """Regroupe les seuils configurables utilisés par les calculs Comfort.

    L'instance est immuable afin que les fonctions partagent une configuration
    stable; les valeurs par défaut restent provisoires et doivent être calibrées.
    """

    # Fenêtre nocturne : de night_start_hour (inclus) au lever du soleil (exclu).
    night_start_hour: int = 0
    # Heure de lever du soleil utilisée quand aucun lever réel n'est fourni.
    default_sunrise_hour: float = 7.0
    # Nombre minimal d'observations valides pour qu'une nuit soit exploitable.
    min_obs_per_night: int = 4

    # Refroidissement nocturne.
    min_cooling_nights: int = 3  # nuits consécutives, chacune plus froide que la précédente
    min_total_drop_c: float = 1.0  # baisse cumulée minimale sur la série, en °C
    wind_rise_ratio: float = 1.2  # vent nocturne final >= 1,2 x vent nocturne initial

    # Anomalies (z-score par rapport à la normale historique).
    anomaly_z_notable: float = 1.5
    anomaly_z_strong: float = 2.5

    def __post_init__(self) -> None:
        """Valide les bornes et relations nécessaires entre les seuils."""
        # Vérifier les heures avant que les fonctions d'agrégation ne les utilisent.
        if not 0 <= self.night_start_hour <= 23:
            raise ValueError("night_start_hour doit être compris entre 0 et 23")
        if not 0 <= self.default_sunrise_hour <= 12:
            raise ValueError("default_sunrise_hour doit être compris entre 0 et 12")
        if self.default_sunrise_hour <= self.night_start_hour:
            raise ValueError("Le lever du soleil doit suivre le début de la nuit")
        # Les seuils de détection doivent être positifs et cohérents entre eux.
        if self.min_obs_per_night < 1:
            raise ValueError("min_obs_per_night doit être >= 1")
        if self.min_cooling_nights < 1:
            raise ValueError("min_cooling_nights doit être >= 1")
        if self.min_total_drop_c < 0:
            raise ValueError("min_total_drop_c doit être >= 0")
        if self.wind_rise_ratio < 1:
            raise ValueError("wind_rise_ratio doit être >= 1")
        if not 0 < self.anomaly_z_notable < self.anomaly_z_strong:
            raise ValueError("Il faut 0 < anomaly_z_notable < anomaly_z_strong")


# Configuration partagée par défaut; les fonctions acceptent une instance dédiée.
DEFAULT_THRESHOLDS = ComfortThresholds()
