"""Conversion des codes météo WMO (Open-Meteo) et des directions du vent.

Calcul pur : aucun accès réseau ni base de données.
"""

from __future__ import annotations

CONDITION_LABEL_FR = {
    "sunny": "Ensoleillé",
    "partly": "Partiellement nuageux",
    "cloudy": "Nuageux",
    "rain": "Pluie",
    "storm": "Orage",
}

_COMPASS_FR = (
    "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
    "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO",
)


def condition_from_wmo(code: int) -> str:
    """Code WMO -> "sunny" | "partly" | "cloudy" | "rain" | "storm".

    Les codes de neige (absents sous le climat de Dakar) et les codes inconnus
    sont rangés dans "cloudy" plutôt que d'inventer une condition.
    """
    if code in (0, 1):
        return "sunny"
    if code == 2:
        return "partly"
    if code in (51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82):
        return "rain"
    if code in (95, 96, 99):
        return "storm"
    return "cloudy"


def compass_fr(degrees: float) -> str:
    """Direction d'où vient le vent, en rose de 16 points, notation française (O = ouest)."""
    return _COMPASS_FR[int(round((degrees % 360) / 22.5)) % 16]
