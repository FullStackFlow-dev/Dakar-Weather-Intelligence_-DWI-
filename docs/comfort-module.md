# Weather Comfort & Microclimate Intelligence

Module de DWI qui transforme les variations météo en **analyses de confort
contextualisées** pour Dakar et sa banlieue (et pas seulement des prévisions
de température).

> Statut : calculs purs implémentés et premiers indicateurs intégrés au tableau de bord. La climatologie et le modèle analytique complet restent à construire. Les seuils sont provisoires et ne constituent pas des seuils officiels de santé.

## 1. Indicateurs

| Indicateur | Définition | État |
|---|---|---|
| Refroidissement nocturne | Minimale entre minuit et le lever du soleil, en baisse sur plusieurs nuits consécutives | **Implémenté** (`nocturnal_cooling.py`) |
| Sensation de fraîcheur | Température apparente à partir de T, HR et vent | **Implémenté** (`apparent_temperature.py`) |
| Anomalie météorologique | Écart (z-score) à la normale historique du même jour | **Implémenté** (`anomaly.py`), la normale reste à construire |
| Vent de l'après-midi / brise marine | Hausse du vent de 12h à 18h par rapport au matin, direction côté océan (secteur à régler par zone) | Prévu |
| Température de confort | Écart de la température apparente à une zone de confort configurable, avec tendance 24–72 h | Prévu |
| Transition saisonnière | Pente d'une moyenne mobile 14 j de Tmin et d'humidité | Prévu |

Pourquoi pas le wind chill : il n'est défini qu'en dessous d'environ 10 °C,
ce qui n'arrive pas à Dakar. On utilise une température apparente de type
Steadman/BoM, valable en climat tropical.

## 2. Trois niveaux de données

1. **Observations réelles** : température, humidité, vent, direction, pression (horaire).
2. **Prévisions** : à stocker avec l'heure de collecte **et** l'heure de validité
   (déjà prévu dans le README) pour mesurer l'erreur selon l'horizon.
3. **Ressenti des habitants** : « plus frais / normal / plus chaud », par zone
   grossière et moment de la journée, sans donnée personnelle.

## 3. Modèle de données cible pour le confort

`weather_observation`, `forecast_snapshot` (`collected_at` ≠ `valid_at`),
`comfort_climatology` (moyenne et écart-type par lieu, jour de l'année, heure),
`comfort_indicator`, `comfort_insight`, `comfort_report`. Création via modèles
SQLAlchemy 2 et migrations Alembic, dans une PR dédiée.

## 4. Sortie : l'« Insight »

Chaque détection produira un objet structuré (code, sévérité, titre, résumé,
impact potentiel, recommandation, preuves chiffrées, confiance), rendu en
français par des gabarits déterministes. Exemple : refroidissement nocturne
sur au moins 3 nuits + vent nocturne en hausse → analyse « Changement de
confort nocturne détecté » avec impact et recommandation, chiffres à l'appui.

## 5. Ce que contient cette branche

Code pur, sans base de données, sans réseau, **sans nouvelle dépendance**
(pandas et numpy sont déjà dans `requirements.txt`) :

```
app/intelligence/comfort/
  thresholds.py            seuils provisoires centralisés
  apparent_temperature.py  température apparente + kmh_to_ms()
  anomaly.py               z-score et classification
  nocturnal_cooling.py     agrégation nocturne + détection
tests/unit/intelligence/comfort/   tests pytest de chaque module
```

Exemple d'usage :

```python
from app.intelligence.comfort.nocturnal_cooling import (
    detect_nocturnal_cooling, nightly_aggregate,
)

mins = nightly_aggregate(df, "temperature_c", "min")    # df horaire, heure locale
winds = nightly_aggregate(df, "wind_ms", "mean")
result = detect_nocturnal_cooling(mins, nightly_wind=winds)
print(result.detected, result.cooling_nights, result.total_drop_c)
```

Vérification : `python -m pytest tests/unit/intelligence/comfort`.

## 6. Étapes suivantes (dépendent de la roadmap du README)

1. Connexion PostgreSQL vérifiée, modèles et migrations Alembic.
2. Ingestion horaire Open-Meteo (observations et prévisions) ; vérifier dans la
   documentation d'Open-Meteo les variables et API d'historique disponibles.
3. Climatologie multi-années, puis indicateur d'anomalie réel.
4. Moteur d'insights et endpoint `GET /comfort/insights`.
5. Brise marine, transition saisonnière, vérification des prévisions.
6. Vues SQL pour Power BI, puis rapports des habitants.
