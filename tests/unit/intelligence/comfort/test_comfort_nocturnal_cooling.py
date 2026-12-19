"""Vérifie l'agrégation des nuits et la détection d'un refroidissement progressif."""

from datetime import date, time

import numpy as np
import pandas as pd
import pytest

from app.intelligence.comfort.nocturnal_cooling import (
    detect_nocturnal_cooling,
    nightly_aggregate,
)


def _series(values, start="2026-12-01"):
    """Construit une série journalière indexée par date pour les tests de détection."""
    idx = pd.date_range(start, periods=len(values), freq="D")
    return pd.Series(values, index=idx, dtype=float)


# ---------- nightly_aggregate ----------


def _hourly_frame(days=3):
    """Construit des observations horaires où la journée est plus froide que la nuit."""
    idx = pd.date_range("2026-12-01", periods=24 * days, freq="h")
    # Nuit (00h-06h) = 20 °C ; journée = 18 °C (volontairement plus froide
    # que la nuit pour prouver que la fenêtre exclut la journée).
    temp = np.where(idx.hour < 7, 20.0, 18.0)
    return pd.DataFrame({"temperature_c": temp, "wind_ms": 3.0}, index=idx)


def test_nightly_min_only_uses_night_window():
    """L'agrégat nocturne ignore les valeurs diurnes, même si elles sont plus basses."""
    df = _hourly_frame()
    out = nightly_aggregate(df, "temperature_c", "min")
    assert len(out) == 3
    assert (out == 20.0).all()


def test_sunrise_override_changes_window():
    """Un lever personnalisé prolonge la fenêtre et inclut les observations suivantes."""
    df = _hourly_frame(days=1)
    df.loc[df.index.hour == 8, "temperature_c"] = 10.0
    default = nightly_aggregate(df, "temperature_c", "min")
    assert default.iloc[0] == 20.0
    late = nightly_aggregate(
        df, "temperature_c", "min", sunrise_by_date={date(2026, 12, 1): time(9, 0)}
    )
    assert late.iloc[0] == 10.0


def test_night_with_too_few_observations_is_nan():
    """Une nuit sous le minimum d'observations reste présente mais vaut NaN."""
    df = _hourly_frame(days=2)
    # Jour 1 : on ne garde que 2 heures de nuit.
    keep = ~((df.index.date == date(2026, 12, 1)) & (df.index.hour >= 2) & (df.index.hour < 7))
    out = nightly_aggregate(df[keep], "temperature_c", "min")
    assert np.isnan(out.iloc[0])
    assert out.iloc[1] == 20.0


def test_nightly_aggregate_validation():
    """Les noms d'agrégat, colonnes et index sont contrôlés avant le calcul."""
    df = _hourly_frame(days=1)
    with pytest.raises(ValueError):
        nightly_aggregate(df, "temperature_c", "median")
    with pytest.raises(KeyError):
        nightly_aggregate(df, "absent", "min")
    with pytest.raises(TypeError):
        nightly_aggregate(df.reset_index(drop=True), "temperature_c", "min")


def test_nightly_mean_wind():
    """L'agrégat moyen conserve une valeur de vent stable pour chaque nuit."""
    df = _hourly_frame(days=2)
    out = nightly_aggregate(df, "wind_ms", "mean")
    assert out.tolist() == pytest.approx([3.0, 3.0])


# ---------- detect_nocturnal_cooling ----------


def test_detects_progressive_cooling():
    """Une série de minima en baisse donne une détection et une baisse cumulée exactes."""
    res = detect_nocturnal_cooling(_series([21.0, 20.2, 19.6, 18.9, 18.0]))
    assert res.detected is True
    assert res.cooling_nights == 4
    assert res.total_drop_c == pytest.approx(3.0)
    assert res.mean_drop_c_per_night == pytest.approx(0.75)
    assert res.latest_min_c == pytest.approx(18.0)


def test_not_detected_when_run_is_too_short():
    """Une baisse trop courte pour le seuil minimal n'est pas déclarée détectée."""
    res = detect_nocturnal_cooling(_series([20.0, 21.0, 20.5, 20.0]))
    assert res.cooling_nights == 2
    assert res.detected is False


def test_not_detected_when_drop_is_too_small():
    """Une séquence assez longue échoue si sa baisse cumulée reste trop faible."""
    res = detect_nocturnal_cooling(_series([20.0, 19.9, 19.8, 19.7]))
    assert res.cooling_nights == 3
    assert res.total_drop_c == pytest.approx(0.3)
    assert res.detected is False


def test_equal_nights_break_the_run():
    """Deux minima égaux interrompent la suite de nuits strictement décroissantes."""
    res = detect_nocturnal_cooling(_series([22.0, 21.0, 21.0, 20.0]))
    assert res.cooling_nights == 1
    assert res.detected is False


def test_calendar_gap_breaks_the_run():
    """Un jour absent coupe la suite; seules les dates adjacentes sont comparées."""
    s = _series([22.0, 21.0, 20.0, 19.0])
    s = s.drop(s.index[1])  # la nuit du 2 manque : reste les jours 1, 3, 4
    res = detect_nocturnal_cooling(s)
    # Seule la paire (jour 3, jour 4) est consécutive ; le trou du jour 2 coupe la suite.
    assert res.cooling_nights == 1
    assert res.detected is False


def test_nan_breaks_the_run():
    """Une minimale manquante arrête le comptage à rebours de la séquence."""
    res = detect_nocturnal_cooling(_series([22.0, float("nan"), 20.0, 19.0, 18.0]))
    assert res.cooling_nights == 2


def test_wind_rising_detected_and_not_detected():
    """Compare le vent final au vent initial et laisse le résultat inconnu sans série."""
    temps = _series([21.0, 20.0, 19.0, 18.0])
    rising = _series([2.0, 2.2, 2.6, 3.0])
    flat = _series([3.0, 3.0, 3.0, 3.0])
    assert detect_nocturnal_cooling(temps, nightly_wind=rising).wind_rising is True
    assert detect_nocturnal_cooling(temps, nightly_wind=flat).wind_rising is False
    assert detect_nocturnal_cooling(temps).wind_rising is None


def test_wind_from_zero_counts_as_rising():
    """Une hausse depuis zéro est reconnue sans dépendre d'un ratio impossible à calculer."""
    temps = _series([21.0, 20.0, 19.0, 18.0])
    wind = _series([0.0, 0.5, 1.0, 1.5])
    assert detect_nocturnal_cooling(temps, nightly_wind=wind).wind_rising is True


def test_anomaly_is_computed_only_with_a_normal():
    """L'anomalie n'existe qu'avec une normale et utilise la dernière minimale."""
    temps = _series([21.0, 20.0, 19.0, 18.0])
    plain = detect_nocturnal_cooling(temps)
    assert plain.anomaly_z is None and plain.anomaly_label is None
    res = detect_nocturnal_cooling(temps, latest_normal_mean=21.0, latest_normal_std=1.0)
    assert res.anomaly_z == pytest.approx(-3.0)
    assert res.anomaly_label == "strong_low"


def test_normal_mean_and_std_must_come_together():
    """La moyenne et l'écart-type de la normale doivent être fournis ensemble."""
    with pytest.raises(ValueError):
        detect_nocturnal_cooling(_series([20.0, 19.0]), latest_normal_mean=20.0)


def test_empty_and_single_night():
    """Les séries vide et d'une nuit retournent des résultats définis sans faux signal."""
    empty = detect_nocturnal_cooling(pd.Series(dtype=float, index=pd.DatetimeIndex([])))
    assert empty.detected is False and empty.latest_min_c is None
    single = detect_nocturnal_cooling(_series([20.0]))
    assert single.cooling_nights == 0 and single.latest_min_c == 20.0


def test_rejects_non_datetime_index_and_duplicates():
    """Les dates doivent être temporelles et uniques pour comparer des nuits."""
    with pytest.raises(TypeError):
        detect_nocturnal_cooling(pd.Series([20.0, 19.0]))
    dup = pd.Series([20.0, 19.0], index=pd.to_datetime(["2026-12-01", "2026-12-01"]))
    with pytest.raises(ValueError):
        detect_nocturnal_cooling(dup)


def test_end_to_end_from_hourly_data():
    """Relie l'agrégation horaire, la baisse des minima et la hausse du vent."""
    idx = pd.date_range("2026-12-01", periods=24 * 5, freq="h")
    night_min = {0: 21.0, 1: 20.4, 2: 19.7, 3: 19.0, 4: 18.2}
    day_index = np.arange(len(idx)) // 24
    # Associer à chaque heure sa minimale nocturne ou la température diurne de contrôle.
    temp = np.array([night_min[d] if h < 7 else 27.0 for d, h in zip(day_index, idx.hour)])
    df = pd.DataFrame({"temperature_c": temp, "wind_ms": 3.0 + 0.2 * day_index}, index=idx)

    mins = nightly_aggregate(df, "temperature_c", "min")
    winds = nightly_aggregate(df, "wind_ms", "mean")
    res = detect_nocturnal_cooling(mins, nightly_wind=winds)

    assert res.detected is True
    assert res.cooling_nights == 4
    assert res.total_drop_c == pytest.approx(2.8)
    assert res.wind_rising is True  # 3.0 -> 3.8 m/s : x1,27 >= seuil x1,2


def test_empty_aggregate_keeps_a_datetime_index_and_can_be_detected():
    df = _hourly_frame(days=1)
    df = df[df.index.hour >= 7]  # aucune heure de nuit
    mins = nightly_aggregate(df, "temperature_c", "min")
    assert mins.empty and isinstance(mins.index, pd.DatetimeIndex)
    assert detect_nocturnal_cooling(mins).detected is False
