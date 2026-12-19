"""Texte d'analyse (« Insight ») du refroidissement nocturne.

Gabarits déterministes en français : chaque phrase est tracée jusqu'aux chiffres
du résultat. Aucun conseil médical ; les seuils sous-jacents sont provisoires.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.intelligence.comfort.nocturnal_cooling import NocturnalCoolingResult
from app.intelligence.comfort.thresholds import DEFAULT_THRESHOLDS, ComfortThresholds


@dataclass(frozen=True)
class InsightText:
    title: str
    summary: str
    impact: str
    recommendation: str


def _fr(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


def nights_label(n: int) -> str:
    return f"{n} nuit" if n <= 1 else f"{n} nuits"


def nocturnal_cooling_insight(
    result: NocturnalCoolingResult, thresholds: ComfortThresholds = DEFAULT_THRESHOLDS
) -> InsightText:
    if result.latest_min_c is None:
        return InsightText(
            title="Données nocturnes insuffisantes",
            summary="Pas assez d'observations horaires pour évaluer les nuits récentes.",
            impact="Aucune conclusion possible sur le confort nocturne.",
            recommendation="Attendre davantage de données avant d'interpréter les températures minimales.",
        )

    if not result.detected:
        return InsightText(
            title="Pas de changement de confort nocturne détecté",
            summary=(
                "Les températures minimales nocturnes ne baissent pas progressivement sur "
                f"{thresholds.min_cooling_nights} nuits consécutives ou plus "
                f"(dernière minimale : {_fr(result.latest_min_c)} °C)."
            ),
            impact="Aucun impact de confort particulier lié à un refroidissement nocturne.",
            recommendation="Continuer à surveiller l'évolution des températures minimales.",
        )

    summary = (
        f"Les températures minimales nocturnes ont baissé de {_fr(result.total_drop_c)} °C "
        f"en {nights_label(result.cooling_nights)} consécutives "
        f"(dernière minimale : {_fr(result.latest_min_c)} °C)."
    )
    impact = "Confort réduit avec un ventilateur en fonctionnement et conditions plus fraîches la nuit et au petit matin"
    if result.wind_rising:
        summary += " Le vent nocturne est plus présent, ce qui pourrait accentuer la sensation de fraîcheur."
        impact += ", surtout dans les espaces exposés au vent"
    return InsightText(
        title="Changement de confort nocturne détecté à Dakar",
        summary=summary,
        impact=impact + ".",
        recommendation="Réduire la ventilation nocturne et surveiller l'évolution des températures minimales.",
    )
