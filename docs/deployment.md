# Déploiement de DWI

## Architecture

Vercel héberge web/. Render héberge FastAPI et PostgreSQL 17. Les données locales ne sont pas copiées automatiquement.

## Aperçu gratuit Render

Le Blueprint render.yaml utilise explicitement les instances web et PostgreSQL Free. Le démarrage applique les migrations puis lance FastAPI. La collecte intégrée démarre avec le serveur et se répète toutes les dix minutes tant qu’il fonctionne. L’API publique reste en lecture seule.

Le serveur gratuit peut s’endormir après 15 minutes sans trafic entrant. Les collectes s’arrêtent alors et reprennent au réveil. La fréquence est donc indicative. PostgreSQL Free expire après 30 jours, puis les données peuvent être supprimées après le délai de grâce de 14 jours. Il ne dispose pas de sauvegardes gérées. Ce déploiement convient à une démonstration. Exporter les données utiles avant expiration.

Render limite chaque espace de travail à une base PostgreSQL gratuite. Les heures web et les ressources partagées sont soumises aux quotas Render. Voir https://render.com/docs/free.

Créer un Blueprint depuis le dépôt GitHub avec la branche main et le fichier render.yaml. La base accepte uniquement les connexions privées. DATABASE_URL est fourni par Render et doit rester secret.

## Production durable

Une collecte continue nécessite un service qui reste disponible ou une tâche planifiée indépendante. Le plan gratuit ne garantit pas cette continuité. Pour une production durable, prévoir une base persistante avec sauvegardes, un service adapté et un cron indépendant exécutant python -m app.deployment.render_entry collect. Utiliser la commande de pré-déploiement pour les migrations sur les offres compatibles. Valider les coûts avant activation.

## Vercel

Importer le dépôt avec Root Directory web et le framework Next.js. Définir DWI_API_URL avec l’URL HTTPS du service Render et DWI_READ_ONLY=true. Redéployer après modification des variables. Les aperçus doivent utiliser une base de test séparée si leurs données diffèrent de la production.

## Vérification

Contrôler /health, /system/status et /analytics/daily?location=dakar sur Render. Vérifier /cartes, /analyses et l’heure de dernière collecte sur Vercel. La table dwi.etl_runs conserve les résultats ETL. Une première collecte est nécessaire pour afficher les données.

Ajouter des limites de débit en périphérie et un rôle PostgreSQL de lecture dédié avant une exposition à grande échelle. Le déploiement local conserve ses paramètres habituels.
## Source météo

La collecte regroupe les coordonnées dans une requête Open-Meteo. Après une réponse HTTP 429, elle respecte Retry-After ou attend quinze minutes avant une nouvelle tentative. Les limites peuvent s’appliquer à l’adresse IP partagée de Render. L’API gratuite Open-Meteo est réservée aux usages non commerciaux et demande une attribution. Voir https://open-meteo.com/en/terms.
