"""Mesure et classe l'écart d'une mesure à sa normale historique.

Le z-score exprime l'écart en nombre d'écarts-types. Ce module ne calcule pas
la normale historique : il reçoit sa moyenne et son écart-type en entrée.
"""

from __future__ import annotations

import math

from app.intelligence.comfort.thresholds import DEFAULT_THRESHOLDS, ComfortThresholds


def z_score(value: float, mean: float, std: float) -> float:
    """Calcule ``(valeur - moyenne) / écart-type``.

    Un z-score positif indique une valeur au-dessus de la normale, et un score
    négatif une valeur en dessous. L'écart-type doit être strictement positif,
    car une division par zéro ou une dispersion négative n'a pas de sens ici.
    """
    if std <= 0:
        raise ValueError("L'écart-type de la normale doit être strictement positif")
    return (value - mean) / std


def classify_anomaly(
    z: float, thresholds: ComfortThresholds = DEFAULT_THRESHOLDS
) -> str:
    """Associe une étiquette à un z-score selon les seuils configurés.

    Le signe indique si la valeur est basse ou haute; sa valeur absolue est
    comparée aux seuils notable puis strong. Les NaN deviennent ``unknown``.
    Les seuils restent provisoires et sont fournis par ``thresholds``.
    """
    # Une valeur inconnue ne doit pas être classée comme une anomalie réelle.
    if z is None or (isinstance(z, float) and math.isnan(z)):
        return "unknown"
    magnitude = abs(z)
    side = "low" if z < 0 else "high"
    # Tester d'abord le seuil fort évite qu'il soit absorbé par le seuil notable.
    if magnitude >= thresholds.anomaly_z_strong:
        return f"strong_{side}"
    if magnitude >= thresholds.anomaly_z_notable:
        return f"notable_{side}"
    return "normal"
