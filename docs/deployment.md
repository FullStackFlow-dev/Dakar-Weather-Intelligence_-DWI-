# Déploiement de DWI

## Architecture

Vercel héberge web/. Render héberge FastAPI, PostgreSQL 17 et une tâche de collecte toutes les dix minutes. La tâche écrit dans PostgreSQL. L’API publique sert uniquement les données météo en lecture seule. Les données locales ne sont pas copiées automatiquement.

## Render

Le fichier render.yaml décrit un Blueprint à la racine. Vérifier les plans et les coûts dans Render avant de créer les ressources. Les tâches cron et les commandes de pré-déploiement nécessitent des offres compatibles. Le compte Render doit avoir accès au dépôt GitHub.

La commande de pré-déploiement applique les migrations Alembic. La base interdit les connexions depuis Internet. Render transmet son URL privée dans DATABASE_URL. Ne jamais publier cette valeur. La tâche cron utilise le même schéma et conserve les erreurs ETL en base.

Vérifier /health, puis /system/status et /analytics/daily?location=dakar. Les routes d’écriture sont désactivées avec DWI_PUBLIC_READ_ONLY=true. Les collectes sont déclenchées par le cron Render. Ajouter des limites de débit en périphérie et un rôle PostgreSQL de lecture dédié avant une exposition à grande échelle.

## Vercel

Importer le dépôt GitHub avec Root Directory web et le framework Next.js. Définir DWI_API_URL avec l’URL HTTPS du service Render et DWI_READ_ONLY=true. Appliquer aux environnements concernés puis redéployer. Les aperçus doivent utiliser une base de test séparée si leurs données diffèrent de la production.

## Vérification

Contrôler la page /cartes, la page /analyses et l’heure de dernière collecte. Vérifier les exécutions du cron et la table dwi.etl_runs. La première collecte doit avoir eu lieu avant que le tableau de bord affiche des données. Vérifier les sauvegardes et les limites du fournisseur avant la mise en production.

Le déploiement local continue à fonctionner avec les paramètres habituels. La publication du code seule ne crée aucun service hébergé.
