# PostgreSQL et collecte cloud

Le projet Supabase dédié héberge le schéma privé `dwi`. Les tâches pg_cron envoient une requête groupée à Open-Meteo avec pg_net toutes les 30 minutes. Le traitement reprend la réponse deux minutes plus tard et écrit Bronze, Silver et les traces ETL. La requête ne demande pas les sept jours passés afin de limiter la charge Open-Meteo. Les prévisions couvrent toujours sept jours. La vue Gold agrège les mesures. Les appels et les traitements sont visibles dans `dwi.cloud_collection_requests` et `dwi.etl_runs`.

Les fichiers dans `deploy/supabase` décrivent l’installation sur un projet vide. Les exécuter dans l’ordre, y compris la correction de charge `004`. Les tâches sont créées par leur nom. Les tables et fonctions restent privées. Les limites du plan gratuit, notamment le stockage et la mise en pause des projets inactifs, doivent être surveillées.

## Reprise depuis Render

1. Conserver la base Render et effectuer une sauvegarde avant son expiration.
2. Installer le schéma et les tâches sur Supabase, puis vérifier les sept zones.
3. Dans les variables secrètes Render, définir temporairement `DWI_TARGET_DATABASE_URL` avec l’URL PostgreSQL du pooler en mode session de Supabase. Ne jamais committer cette valeur. Le pooler est utile si IPv6 n’est pas disponible.
4. Exécuter `python -m app.deployment.copy_weather_database` dans l’environnement Render qui possède encore `DATABASE_URL` vers l’ancienne base. La copie préserve les identifiants liés par remappage et peut être relancée. Elle ne supprime aucune ligne de la source.
5. Vérifier les nombres d’instantanés et les horodatages par zone, les mesures et les exécutions ETL. Conserver une sauvegarde indépendante avant toute expiration de la source.
6. Configurer `DATABASE_URL` sur Supabase et `DWI_DB_TLS=true`, désactiver `DWI_EMBEDDED_COLLECTOR`, puis retirer la variable temporaire. Redéployer et vérifier `/system/status` et `/history`.
7. Arrêter la tâche locale de publication uniquement après vérification de plusieurs cycles cloud.

Le processus de copie ne remplace pas une sauvegarde complète. La clé de connexion reste exclusivement dans les variables secrètes du service.
