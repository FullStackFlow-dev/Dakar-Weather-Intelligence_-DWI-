"""Température apparente (sensation thermique).

On n'utilise pas le wind chill classique : il n'est défini qu'en dessous
d'environ 10 °C, ce qui n'arrive pas à Dakar. On utilise une formule de
température apparente (type Steadman / BoM) valable aux températures
tropicales :

    e  = (HR / 100) * 6.105 * exp(17.27 * T / (237.7 + T))
    AT = T + 0.33 * e - 0.70 * vent - 4.00

avec T en °C, HR en %, vent en m/s et e en hPa.

ATTENTION aux unités : Open-Meteo renvoie le vent en km/h par défaut.
Convertir avec kmh_to_ms() avant d'appeler apparent_temperature().
"""

from __future__ import annotations

import numpy as np


def _finish(x):
    """Renvoie un float pour un scalaire, sinon le tableau tel quel."""
    return float(x) if np.ndim(x) == 0 else x


def kmh_to_ms(speed_kmh):
    """Convertit une vitesse de km/h en m/s (scalaire ou tableau)."""
    return _finish(np.asarray(speed_kmh, dtype=float) / 3.6)


def apparent_temperature(t_c, rh_pct, wind_ms):
    """Température apparente en °C.

    Accepte des scalaires, des tableaux NumPy ou des Series pandas.
    Les NaN sont propagés. Lève ValueError si HR hors [0, 100] ou vent < 0.
    """
    t = np.asarray(t_c, dtype=float)
    rh = np.asarray(rh_pct, dtype=float)
    wind = np.asarray(wind_ms, dtype=float)

    if np.any((rh < 0) | (rh > 100)):
        raise ValueError("L'humidité relative doit être comprise entre 0 et 100 %")
    if np.any(wind < 0):
        raise ValueError("La vitesse du vent ne peut pas être négative")

    e = (rh / 100.0) * 6.105 * np.exp(17.27 * t / (237.7 + t))
    return _finish(t + 0.33 * e - 0.70 * wind - 4.00)
