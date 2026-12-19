# Exploitation locale de DWI

## Prérequis

Python 3.12 ou plus récent, Node.js 20.9 ou plus récent et PostgreSQL 17.
Le conteneur existant `dakar_weather_db` utilise ici le port Windows 5433.
Configurer les variables DB_HOST, DB_PORT, DB_NAME, DB_USER et DB_PASSWORD
dans l’environnement du processus ou dans le fichier local ignoré habituel.
Ne jamais publier les identifiants. Le rôle doit pouvoir créer un schéma dans
la base et posséder le schéma `dwi`.

## Démarrage

Depuis la racine, avec les variables PostgreSQL configurées pour le conteneur

```powershell
python -m alembic upgrade head
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Dans un second terminal

```powershell
cd web
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3001
```

Ouvrir http://127.0.0.1:3001. L’API est disponible sur
http://127.0.0.1:8000/docs. Pour une autre adresse d’API, définir
`DWI_API_URL` dans l’environnement du serveur Next.js.

## Fonctionnement

La collecte automatique interroge Open-Meteo pour Dakar et six zones
approximatives toutes les dix minutes. Les réponses validées sont stockées
dans `dwi.weather_snapshots` avec leur heure de collecte UTC. Les données
sont des estimations de modèle aux coordonnées indiquées. Les valeurs absentes
restent vides. Le bouton d’actualisation relance la collecte, avec un intervalle
minimal de 30 secondes par zone.

La carte permet de choisir une variable et une zone, de déplacer et zoomer le
fond OpenStreetMap. La page Données permet de filtrer les collectes et
d’exporter les résultats en CSV. Les graphiques affichent la valeur du point
sélectionné. Les rapports Power BI et la qualité de l’air restent à développer.

Les routes d’écriture sont prévues pour une utilisation locale. Ajouter une
authentification et une limitation de débit partagée avant toute exposition
publique. Une panne de PostgreSQL ou de l’API est affichée dans l’interface.
Aucune donnée de démonstration n’est substituée aux données indisponibles.
