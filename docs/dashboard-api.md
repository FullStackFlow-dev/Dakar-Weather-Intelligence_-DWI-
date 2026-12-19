# API du tableau de bord (GET /dashboard)

Endpoint FastAPI qui alimente l'interface web (`web/`). **État : source temporaire.**
Tant que l'ingestion/ETL ne stocke pas encore les données dans PostgreSQL, l'API lit
Open-Meteo **en direct** ; l'étape suivante remplacera cette source par une lecture en base.

## Lancer

Depuis la racine du dépôt (aucun `.env` ni base de données requis) :

```bash
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# http://localhost:8000/docs   (Swagger)
# http://localhost:8000/health
# http://localhost:8000/dashboard
```

Brancher l'interface : dans `web/.env.local`, `NEXT_PUBLIC_DWI_API_URL=http://localhost:8000`,
puis `npm run dev` dans `web/`. Sans cette variable, l'interface affiche des données de démo étiquetées.

## Ce que fait l'endpoint

1. Appelle Open-Meteo (Dakar 14,6937 N, −17,4441 E, `timezone=Africa/Dakar`, 7 jours passés + 7 jours à venir, vent en km/h).
   Résultat mis en cache 10 minutes.
2. `app/api/dashboard_service.py` transforme la réponse en `DashboardPayload` (`app/api/dashboard_schema.py`, JSON en camelCase).
3. Les indicateurs de confort viennent de `app/intelligence/comfort/` (refroidissement nocturne, température apparente).

| Réponse | Cas |
|---|---|
| 200 | Données construites |
| 502 « Source météo indisponible » | Open-Meteo injoignable, lent ou en erreur |
| 502 « Données météo incomplètes » | Champ indispensable absent : **jamais de valeur inventée** |

Un jour de prévision incomplet est ignoré (on renvoie alors moins de 7 jours). L'interface retombe sur
la démo, étiquetée, quand l'API répond une erreur.

## Contrat avec l'interface

Les noms JSON doivent rester identiques à `web/src/lib/types.ts` (`DashboardData`, sans `isDemo`, ajouté par
l'interface). Toute modification de `dashboard_schema.py` doit être répercutée dans ce fichier, et inversement.

## Limites connues

- **Anomalie météorologique** : le calcul existe, mais aucune normale historique n'est disponible ;
  l'indicateur affiche « — » et le dit.
- **Vent de l'après-midi, température de confort, transition saisonnière** : indicateurs « Prévu ».
- **Alertes** : règles simples sur la pluie du jour, le vent horaire maximal et le refroidissement nocturne.
  Seuils **provisoires, non officiels** (`app/intelligence/weather/alert_thresholds.py`).
- `current.surface_pressure` est une pression **à la surface**, pas ramenée au niveau de la mer.
- Open-Meteo : usage gratuit **non commercial** uniquement ; un usage commercial demande une clé et une licence.
- Pas de CORS configuré : l'interface Next.js appelle l'API côté serveur. Un appel direct depuis le navigateur
  demandera `CORSMiddleware`.
- Testé avec des réponses Open-Meteo **simulées** (réseau bloqué dans l'environnement de développement) :
  un premier essai réel contre Open-Meteo reste à faire sur ta machine.
