"""Vérifie les unités, la formule et les validations de température apparente."""

import numpy as np
import pytest

from app.intelligence.comfort.apparent_temperature import (
    apparent_temperature,
    kmh_to_ms,
)


def test_dry_calm_air_is_four_degrees_below_air_temperature():
    """Avec humidité et vent nuls, la formule ramène la température de quatre degrés."""
    # HR = 0 -> e = 0 ; vent = 0 -> AT = T - 4
    assert apparent_temperature(25.0, 0.0, 0.0) == pytest.approx(21.0)


def test_more_wind_feels_cooler():
    """Le terme du vent réduit la température apparente de 0,70 °C par m/s."""
    calm = apparent_temperature(24.0, 70.0, 0.0)
    windy = apparent_temperature(24.0, 70.0, 6.0)
    assert windy < calm
    assert calm - windy == pytest.approx(0.70 * 6.0)


def test_more_humidity_feels_warmer():
    """À température et vent constants, plus d'humidité augmente la sensation calculée."""
    dry = apparent_temperature(28.0, 30.0, 2.0)
    humid = apparent_temperature(28.0, 90.0, 2.0)
    assert humid > dry


def test_scalar_in_scalar_out_and_array_in_array_out():
    """Préserve une sortie scalaire et traite les tableaux élément par élément."""
    assert isinstance(apparent_temperature(25.0, 50.0, 1.0), float)
    out = apparent_temperature(
        np.array([20.0, 25.0]), np.array([50.0, 50.0]), np.array([1.0, 1.0])
    )
    assert out.shape == (2,)
    assert out[1] > out[0]


def test_nan_is_propagated():
    """Une température manquante reste NaN au lieu d'être remplacée arbitrairement."""
    assert np.isnan(apparent_temperature(float("nan"), 50.0, 1.0))


@pytest.mark.parametrize("rh", [-1.0, 100.5])
def test_invalid_humidity_raises(rh):
    """L'humidité relative doit rester dans l'intervalle physique de 0 à 100 %."""
    with pytest.raises(ValueError):
        apparent_temperature(25.0, rh, 1.0)


def test_negative_wind_raises():
    """Une vitesse négative est invalide et ne peut pas entrer dans la formule."""
    with pytest.raises(ValueError):
        apparent_temperature(25.0, 50.0, -0.1)


def test_kmh_to_ms():
    """La conversion divise par 3,6 pour les vitesses scalaires et vectorielles."""
    assert kmh_to_ms(36.0) == pytest.approx(10.0)
    assert kmh_to_ms(np.array([0.0, 18.0])).tolist() == pytest.approx([0.0, 5.0])
