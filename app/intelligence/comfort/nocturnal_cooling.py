"""Agrège les observations de nuit et détecte un refroidissement progressif.

Deux étapes, volontairement séparées pour rester testables :

1. nightly_aggregate() : réduit des observations horaires à une valeur par
   nuit (minimum de température, vent moyen...) sur la fenêtre
   [night_start_hour, lever du soleil).
2. detect_nocturnal_cooling() : cherche, en fin de série, une suite de nuits
   consécutives où chaque minimale est plus basse que la précédente.

Les DataFrames doivent avoir un DatetimeIndex en HEURE LOCALE (Dakar est en
UTC+0, sans changement d'heure). Aucune fonction ici ne touche à la base de
données ni au réseau.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import time
from typing import Mapping, Optional

import numpy as np
import pandas as pd

from app.intelligence.comfort.anomaly import classify_anomaly, z_score
from app.intelligence.comfort.thresholds import DEFAULT_THRESHOLDS, ComfortThresholds

_ALLOWED_AGG = ("min", "mean", "max")


def _to_hour(t: time) -> float:
    """Convertit une heure en nombre décimal d'heures depuis minuit."""
    return t.hour + t.minute / 60.0


def nightly_aggregate(
    df: pd.DataFrame,
    column: str,
    agg: str = "min",
    sunrise_by_date: Optional[Mapping] = None,
    thresholds: ComfortThresholds = DEFAULT_THRESHOLDS,
) -> pd.Series:
    """Agrège `column` par nuit (index = date de la nuit, à minuit).

    - La nuit va de thresholds.night_start_hour au lever du soleil. Le lever
      vient de `sunrise_by_date` (dict {date: datetime.time}) ou, à défaut,
      de thresholds.default_sunrise_hour.
    - Une nuit avec moins de thresholds.min_obs_per_night observations
      valides vaut NaN (donnée jugée insuffisante).
    - Les nuits totalement absentes ne figurent pas dans le résultat.
    """
    if agg not in _ALLOWED_AGG:
        raise ValueError(f"agg doit être l'un de {_ALLOWED_AGG}")
    if not isinstance(df.index, pd.DatetimeIndex):
        raise TypeError("df doit avoir un DatetimeIndex (heure locale)")
    if column not in df.columns:
        raise KeyError(column)

    # Préparer l'heure locale et l'heure de lever associée à chaque observation.
    idx = df.index
    hours = np.asarray(idx.hour + idx.minute / 60.0, dtype=float)
    default = thresholds.default_sunrise_hour
    if sunrise_by_date:
        sunrise_h = np.array(
            [
                _to_hour(sunrise_by_date[d]) if d in sunrise_by_date else default
                for d in idx.date
            ],
            dtype=float,
        )
    else:
        sunrise_h = np.full(len(idx), default, dtype=float)

    # La borne de début est incluse et celle du lever est exclue.
    mask = (hours >= thresholds.night_start_hour) & (hours < sunrise_h)
    night = df.loc[mask, column].dropna()
    if night.empty:
        return pd.Series(dtype=float, name=column, index=pd.DatetimeIndex([]))

    # Regrouper par date locale, puis invalider les nuits trop peu observées.
    grouped = night.groupby(night.index.normalize())
    result = grouped.agg(agg)
    result = result.where(grouped.count() >= thresholds.min_obs_per_night)
    result.name = column
    return result.sort_index()


@dataclass(frozen=True)
class NocturnalCoolingResult:
    """Résultat immuable de l'analyse des minimales nocturnes."""

    detected: bool
    cooling_nights: int  # nuits consécutives (en fin de série) plus froides que la précédente
    total_drop_c: float  # baisse cumulée de la minimale sur cette suite
    mean_drop_c_per_night: float
    latest_min_c: Optional[float]
    wind_rising: Optional[bool]  # None si inconnu ou aucune suite
    anomaly_z: Optional[float]  # None si pas de normale fournie
    anomaly_label: Optional[str]


def detect_nocturnal_cooling(
    nightly_min: pd.Series,
    nightly_wind: Optional[pd.Series] = None,
    latest_normal_mean: Optional[float] = None,
    latest_normal_std: Optional[float] = None,
    thresholds: ComfortThresholds = DEFAULT_THRESHOLDS,
) -> NocturnalCoolingResult:
    """Détecte un refroidissement nocturne progressif en fin de série.

    `nightly_min` : minimale nocturne par nuit (sortie de nightly_aggregate).
    `nightly_wind` : vent nocturne moyen par nuit (même index), optionnel.
    `latest_normal_mean` / `latest_normal_std` : normale de la dernière nuit,
    à fournir ensemble, optionnels (sinon pas de calcul d'anomalie).

    La suite s'arrête dès qu'une nuit manque (trou de calendrier), qu'une
    valeur est NaN ou qu'une nuit n'est pas strictement plus froide que la
    précédente.
    """
    # Une normale n'est exploitable que si sa moyenne et sa dispersion sont toutes deux fournies.
    if (latest_normal_mean is None) != (latest_normal_std is None):
        raise ValueError(
            "latest_normal_mean et latest_normal_std vont ensemble (les deux ou aucun)"
        )
    if not isinstance(nightly_min.index, pd.DatetimeIndex):
        raise TypeError("nightly_min doit avoir un DatetimeIndex")
    if not nightly_min.index.is_unique:
        raise ValueError("nightly_min contient des dates en double")

    s = nightly_min.sort_index()
    if len(s) == 0:
        return NocturnalCoolingResult(False, 0, 0.0, 0.0, None, None, None, None)

    # Parcourir la série à rebours pour isoler la séquence de baisse la plus récente.
    values = s.to_numpy(dtype=float)
    idx = s.index
    last = len(s) - 1
    latest_min = None if np.isnan(values[last]) else float(values[last])

    run = 0
    i = last
    one_day = pd.Timedelta(days=1)
    while i >= 1:
        cur, prev = values[i], values[i - 1]
        # Une donnée manquante, un trou de date ou une hausse arrête la séquence.
        if np.isnan(cur) or np.isnan(prev):
            break
        if (idx[i] - idx[i - 1]) != one_day:
            break
        if not cur < prev:
            break
        run += 1
        i -= 1

    # Après la boucle, i est l'indice de la première nuit de la suite.
    # La différence entre la première et la dernière nuit donne la baisse cumulée.
    total_drop = float(values[i] - values[last]) if run else 0.0
    mean_drop = total_drop / run if run else 0.0
    detected = run >= thresholds.min_cooling_nights and total_drop >= thresholds.min_total_drop_c

    wind_rising: Optional[bool] = None
    if run > 0 and nightly_wind is not None:
        # Comparer le vent au début et à la fin de la séquence de refroidissement.
        w = nightly_wind.reindex([idx[i], idx[last]])
        w_start, w_end = w.iloc[0], w.iloc[1]
        if not (pd.isna(w_start) or pd.isna(w_end)):
            wind_rising = bool(
                w_end > w_start and w_end >= w_start * thresholds.wind_rise_ratio
            )

    anomaly_z: Optional[float] = None
    anomaly_label: Optional[str] = None
    if latest_normal_mean is not None and latest_min is not None:
        # Classer la dernière minimale uniquement si elle et la normale sont disponibles.
        anomaly_z = float(z_score(latest_min, latest_normal_mean, latest_normal_std))
        anomaly_label = classify_anomaly(anomaly_z, thresholds)

    return NocturnalCoolingResult(
        detected=bool(detected),
        cooling_nights=run,
        total_drop_c=total_drop,
        mean_drop_c_per_night=mean_drop,
        latest_min_c=latest_min,
        wind_rising=wind_rising,
        anomaly_z=anomaly_z,
        anomaly_label=anomaly_label,
    )
