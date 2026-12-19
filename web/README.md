# DWI Web — interface de Dakar Weather Intelligence

Interface web (Next.js 16, React 19, TypeScript, CSS) qui affiche la plateforme DWI :
tableau de bord, météo actuelle, prévisions, analyses de confort, cartes, alertes, données,
rapports et paramètres.

> **État : interface en cours de développement.** Sans API branchée, toutes les valeurs affichées sont
> **fictives** et signalées par le badge « Données de démo ». Avec l'API FastAPI (`GET /dashboard`, voir
> `docs/dashboard-api.md`), le tableau de bord affiche les données d'Open-Meteo en direct. Les fonctions pas
> encore codées portent le badge « Prévu ». Les graphiques sont en SVG pur ; la carte utilise MapLibre GL.

## Lancer

Prérequis : Node.js 20.9 ou plus récent.

```bash
cd web
npm install
npm run dev        # http://localhost:3000
```

Vérifier avant de livrer :

```bash
npm run typecheck
npm run build
```

## Brancher l'API réelle plus tard

Un seul fichier à connaître : `src/lib/api.ts`.

1. Lancer l'API depuis la racine du dépôt : `uvicorn app.main:app --reload --port 8000`.
2. Copier `.env.example` en `.env.local` et renseigner `NEXT_PUBLIC_DWI_API_URL=http://localhost:8000`,
   puis relancer `npm run dev` (la variable est lue au démarrage ; `npm run build` l'intègre au build).
3. Le format attendu est `DashboardData` (`src/lib/types.ts`, sans `isDemo`). Si l'API est injoignable ou répond
   une erreur, l'interface retombe sur la démo, **toujours étiquetée**.

Ne jamais mettre de secret dans une variable `NEXT_PUBLIC_*` : elle est visible dans le navigateur.

## Structure

```
web/
  src/app/            pages (Tableau de bord, /meteo, /previsions, /analyses, /cartes,
                      /alertes, /donnees, /rapports, /parametres) + layout + globals.css
  src/components/     Sidebar, Topbar, Clock, WeatherIcon, Charts (SVG), CoastMap, badges
  src/lib/            types.ts (contrat de données), demo-data.ts, api.ts, format.ts
```

## Règles pour les agents (Codex, Claude, etc.)

- Travailler uniquement dans `web/`. Ne pas toucher au code Python, à `requirements.txt` ni à `docker-compose.yml`
  depuis une branche interface.
- Toute nouvelle dépendance npm demande l'accord du propriétaire (même règle que pour Python).
- Ne jamais présenter une donnée de démo comme réelle : garder les badges « Données de démo » / « Prévu ».
- Les seuils de confort affichés sont ceux de `app/intelligence/comfort/thresholds.py` : provisoires,
  non officiels. Ne pas les présenter comme des seuils de santé ou de sécurité.
- La carte (`CoastMap`) est un schéma illustratif, pas une donnée cartographique ni radar.
- Pas de secret, pas de `.env` réel dans le dépôt (`.gitignore` de `web/` les exclut).

## Limites connues

- **Carte** : MapLibre GL avec fond OpenStreetMap (tuiles de `tile.openstreetmap.org`, acceptable pour le
  développement et un faible trafic ; en production, prendre un fournisseur de tuiles dédié). Aucune donnée
  météo n'est dessinée dessus. Les 6 points de zones sont des positions **approximatives** de microclimats prévus.
  Sans WebGL, un schéma illustratif SVG prend le relais.
- MapLibre 6 ne trouve pas son worker une fois empaqueté par Next.js : `scripts/copy-maplibre-worker.mjs` le copie
  dans `public/maplibre/` (lancé par `postinstall`, `predev` et `prebuild`, fichier généré non versionné).
  Si la carte reste vide avec « Worker failed to load », relancer `npm install`.
- Les pages Alertes, Données, Rapports et Paramètres sont en lecture seule.
- Aucun test automatisé côté interface pour l'instant.
