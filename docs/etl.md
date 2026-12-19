# Chaîne météo Bronze, Silver et Gold

## Parcours

1. FastAPI collecte Open-Meteo au démarrage puis toutes les dix minutes.
2. Bronze conserve chaque réponse JSON dans dwi.weather_snapshots avec collected_at en UTC.
3. Silver transforme chaque instantané dans dwi.weather_measurements. Les zones sont dans dwi.weather_locations.
4. Gold expose la vue dwi.weather_daily_forecast pour les agrégats journaliers des prévisions.
5. FastAPI expose GET /analytics/daily?location=dakar. La page Analyses affiche ces agrégats. Power BI peut lire la vue SQL.

## Dates et unités

collected_at est l’heure de collecte UTC. valid_at est l’heure de validité fournie par le modèle, convertie en UTC. Le type current désigne une estimation courante Open-Meteo. Le type forecast désigne une échéance future du modèle. Les valeurs passées du modèle ne sont pas des observations de stations.

Les températures sont en °C, le vent en m/s, la pression en hPa, l’humidité en % et les précipitations en mm. Le vent Open-Meteo est converti depuis les km/h. Une valeur manquante reste NULL. La vue Gold regroupe par instantané, zone et date de validité UTC. Le cumul de pluie additionne les valeurs horaires disponibles par date de validité. Les anciens instantanés dépourvus de pluie horaire conservent NULL. Le nombre de points horaires permet de repérer les journées partielles. Pour une même date, l’API choisit la collecte la plus récente.

## Qualité et traçabilité

Les séries horaires doivent être alignées. Les lignes hors plages de validation ou dupliquées sont rejetées. Une exécution partielle conserve les lignes valides et comptabilise les rejets. Un échec complet conserve le JSON Bronze. Chaque tentative est enregistrée dans dwi.etl_runs avec son état, ses dates, ses compteurs et, en cas d’échec, le type d’erreur sans contenu du payload.

Le retraitement est idempotent pour les mesures d’un même instantané. La collecte planifiée reprend les instantanés sans exécution réussie ou partielle à chaque cycle. Pour lancer une reprise manuelle, utiliser depuis la racine avec la configuration PostgreSQL habituelle.

    python -m app.etl.weather_pipeline

Les exécutions partielles nécessitent une inspection des compteurs avant un retraitement ciblé. Les échecs HTTP sont également tracés dans etl_runs, avec la zone et sans identifiant d’instantané. Si PostgreSQL est indisponible, cette trace ne peut pas être écrite.

## Vérification

    python -m alembic upgrade head
    python -m pytest tests/unit -q

Les tests d’intégration sont en lecture seule. Sur une base DWI migrée et alimentée, définir DWI_INTEGRATION_TESTS=true et lancer python -m pytest tests/integration -q.

    SELECT status, count(*) FROM dwi.etl_runs GROUP BY status;
    SELECT location_key, count(*) FROM dwi.weather_measurements GROUP BY location_key;
    SELECT location_key, collected_at, valid_date, hourly_points
    FROM dwi.weather_daily_forecast
    ORDER BY collected_at DESC, valid_date LIMIT 20;

La qualité de l’air, les observations de stations, les rapports Power BI et les notifications restent à intégrer. Les données restent des estimations de modèle.
