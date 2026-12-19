# API du tableau de bord

FastAPI expose les données météo conservées dans PostgreSQL. La collecte Open-Meteo est exécutée au démarrage puis toutes les dix minutes lorsque l’API tourne. Les données sont des estimations de modèle pour sept zones approximatives.

## Routes locales

- GET /health vérifie que le processus répond.
- GET /system/status vérifie le stockage et indique la dernière collecte de Dakar.
- GET /dashboard construit les indicateurs de Dakar.
- GET /locations renvoie les dernières valeurs stockées par zone.
- GET /history?location=dakar&limit=48 renvoie les instantanés récents.
- GET /analytics/daily?location=dakar renvoie les agrégats Gold journaliers.
- POST /refresh demande une collecte, avec un délai minimal de 30 secondes par zone.

Une indisponibilité PostgreSQL est signalée par une réponse 503. Une source météo indisponible peut entraîner une réponse 502. Une collecte partielle peut réussir pour certaines zones seulement. Les routes d’écriture sont réservées à l’usage local.

## Démarrage

Suivre docs/operations.md pour les variables de connexion, les migrations et le démarrage. Swagger est disponible sur http://127.0.0.1:8000/docs. Le serveur web utilise le proxy Next.js vers l’API.

Les seuils des alertes et du confort sont provisoires. Une anomalie exige une normale historique qui reste à construire.
