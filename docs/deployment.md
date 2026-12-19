# Déploiement de DWI

## Architecture

Vercel héberge web/. Render héberge FastAPI et PostgreSQL 17 sur le plan Free. Le collecteur local publie un flux Open-Meteo public sur la branche codex/weather-public-feed. Render lit ce flux, valide les données et conserve Bronze, Silver et Gold dans PostgreSQL. Les données locales historiques ne sont pas copiées.

## Aperçu gratuit

Le fichier render.yaml décrit les instances gratuites. Le démarrage applique les migrations puis lance FastAPI. La collecte intégrée lit le flux public toutes les dix minutes tant que le serveur fonctionne. Les données sont publiées localement toutes les trente minutes par scripts/publish_weather_feed.ps1.

Le poste local doit rester allumé, connecté et connecté à GitHub pour publier le flux. La tâche Windows DWI-Weather-Feed assure la publication. Son journal est dans %LOCALAPPDATA%\DWI\weather-feed.log. Le répertoire du flux doit rester propre. Aucune clé ne doit être ajoutée au dépôt.

Le serveur gratuit peut s’endormir après 15 minutes sans trafic entrant. Les imports reprennent au réveil. Les flux de plus de deux heures sont refusés. PostgreSQL Free expire après 30 jours, puis les données peuvent être supprimées après 14 jours de grâce. Les sauvegardes gérées sont absentes. Exporter les données utiles avant expiration. Voir https://render.com/docs/free.

## Publication locale

Le script publish_weather_feed.ps1 reçoit les chemins de Python, Git et du répertoire de travail de la branche publique. Il collecte les sept zones, enregistre uniquement weather.json et pousse sans forcer. Utiliser un compte Windows disposant déjà de l’accès GitHub. Le flux contient des prévisions publiques Open-Meteo.

## Production durable

Pour une collecte indépendante du poste local, prévoir un service de collecte disponible en continu, une base persistante avec sauvegardes et un accès Open-Meteo adapté. Les conditions gratuites Open-Meteo réservent l’API aux usages non commerciaux et exigent une attribution. Voir https://open-meteo.com/en/terms. Les limites peuvent s’appliquer aux adresses IP partagées.

## Vercel

Importer le dépôt avec Root Directory web et le framework Next.js. Définir DWI_API_URL avec l’URL HTTPS Render et DWI_READ_ONLY=true. Redéployer après modification des variables.

## Vérification

Contrôler /health, /system/status et /analytics/daily?location=dakar sur Render. Vérifier /cartes, /analyses et l’heure de dernière collecte sur Vercel. La table dwi.etl_runs conserve les résultats ETL. Ajouter des limites de débit en périphérie et un rôle PostgreSQL de lecture dédié avant une exposition à grande échelle.