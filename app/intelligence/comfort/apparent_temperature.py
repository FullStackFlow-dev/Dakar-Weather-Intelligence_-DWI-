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
    """Garde une sortie simple pour un scalaire et un tableau pour plusieurs valeurs."""
    return float(x) if np.ndim(x) == 0 else x


def kmh_to_ms(speed_kmh):
    """Convertit le vent de km/h en m/s, pour un scalaire ou un tableau."""
    return _finish(np.asarray(speed_kmh, dtype=float) / 3.6)


def apparent_temperature(t_c, rh_pct, wind_ms):
    """Calcule la température apparente en °C à partir de trois mesures.

    ``t_c`` est la température de l'air, ``rh_pct`` l'humidité relative et
    ``wind_ms`` la vitesse du vent en m/s. Les entrées peuvent être des
    scalaires, des tableaux NumPy ou des Series pandas. NumPy applique les
    opérations élément par élément; les NaN sont propagés.

    Lève ``ValueError`` si l'humidité sort de [0, 100] ou si le vent est
    négatif. Le vent doit être converti depuis km/h avec ``kmh_to_ms`` au
    préalable si nécessaire.
    """
    # Les tableaux typés en float permettent les mêmes opérations sur toutes
    # les formes d'entrée et la diffusion NumPy aligne les dimensions compatibles.
    t = np.asarray(t_c, dtype=float)
    rh = np.asarray(rh_pct, dtype=float)
    wind = np.asarray(wind_ms, dtype=float)

    # Rejeter les données hors domaine avant d'appliquer la formule physique.
    if np.any((rh < 0) | (rh > 100)):
        raise ValueError("L'humidité relative doit être comprise entre 0 et 100 %")
    if np.any(wind < 0):
        raise ValueError("La vitesse du vent ne peut pas être négative")

    # Estimer la pression de vapeur e (hPa), puis corriger T avec humidité et vent.
    e = (rh / 100.0) * 6.105 * np.exp(17.27 * t / (237.7 + t))
    return _finish(t + 0.33 * e - 0.70 * wind - 4.00)
