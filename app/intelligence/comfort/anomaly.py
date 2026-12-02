"""Écart d'une valeur à la normale historique (z-score)."""

from __future__ import annotations

import math

from app.intelligence.comfort.thresholds import DEFAULT_THRESHOLDS, ComfortThresholds


def z_score(value: float, mean: float, std: float) -> float:
    """(valeur - moyenne) / écart-type. Lève ValueError si std <= 0."""
    if std <= 0:
        raise ValueError("L'écart-type de la normale doit être strictement positif")
    return (value - mean) / std


def classify_anomaly(
    z: float, thresholds: ComfortThresholds = DEFAULT_THRESHOLDS
) -> str:
    """Étiquette d'anomalie.

    Valeurs possibles : "unknown" (z est NaN), "normal", "notable_low",
    "notable_high", "strong_low", "strong_high".
    """
    if z is None or (isinstance(z, float) and math.isnan(z)):
        return "unknown"
    magnitude = abs(z)
    side = "low" if z < 0 else "high"
    if magnitude >= thresholds.anomaly_z_strong:
        return f"strong_{side}"
    if magnitude >= thresholds.anomaly_z_notable:
        return f"notable_{side}"
    return "normal"
