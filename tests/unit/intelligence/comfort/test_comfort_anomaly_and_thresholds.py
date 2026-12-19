"""Vérifie le calcul des z-scores et la validation des seuils Comfort."""

import pytest

from app.intelligence.comfort.anomaly import classify_anomaly, z_score
from app.intelligence.comfort.thresholds import DEFAULT_THRESHOLDS, ComfortThresholds


def test_z_score_basic():
    """Le signe du z-score indique le côté de la moyenne et sa taille l'écart normalisé."""
    assert z_score(12.0, 10.0, 2.0) == pytest.approx(1.0)
    assert z_score(8.0, 10.0, 2.0) == pytest.approx(-1.0)


@pytest.mark.parametrize("std", [0.0, -1.0])
def test_z_score_rejects_non_positive_std(std):
    """Un écart-type nul ou négatif doit être refusé avant la division."""
    with pytest.raises(ValueError):
        z_score(1.0, 0.0, std)


@pytest.mark.parametrize(
    "z, expected",
    [
        (0.0, "normal"),
        (1.49, "normal"),
        (-1.5, "notable_low"),
        (1.5, "notable_high"),
        (-2.5, "strong_low"),
        (3.0, "strong_high"),
        (float("nan"), "unknown"),
    ],
)
def test_classify_anomaly(z, expected):
    """Chaque plage de z-score reçoit l'étiquette normale, notable ou forte attendue."""
    assert classify_anomaly(z) == expected


def test_default_thresholds_are_valid():
    """Les valeurs par défaut exposent bien les seuils de détection documentés."""
    assert DEFAULT_THRESHOLDS.min_cooling_nights == 3


@pytest.mark.parametrize(
    "kwargs",
    [
        {"night_start_hour": 24},
        {"default_sunrise_hour": 0.0},
        {"min_obs_per_night": 0},
        {"min_cooling_nights": 0},
        {"min_total_drop_c": -0.1},
        {"wind_rise_ratio": 0.9},
        {"anomaly_z_notable": 3.0, "anomaly_z_strong": 2.0},
    ],
)
def test_invalid_thresholds_raise(kwargs):
    """Les heures et seuils incohérents sont rejetés lors de la création de l'objet."""
    with pytest.raises(ValueError):
        ComfortThresholds(**kwargs)
