# Dakar Weather Intelligence (DWI)

![Dakar Weather Intelligence](assets/images/DWI%20-%20Visuel%20principal.png)

Plateforme de données météorologiques et d'aide à la décision centrée sur **Dakar et le Sénégal**. DWI combine une interface web interactive **Next.js / React / MapLibre GL** (dans `web/`), un moteur de collecte **Open-Meteo + observations aéronautiques METAR + qualité de l'air CAMS**, ainsi qu'un socle backend **Python / FastAPI / PostgreSQL 17 / Alembic** pour la persistance et l'analytique.

> **État réel du projet (27 décembre 2026)** : l'interface web (`web/`) et ses intégrations temps réel (**Open-Meteo**, **METAR `GOOY`/`GOBD`**, **Open-Meteo Air Quality API**, **radar RainViewer**) sont opérationnelles dans la version **Google AI Studio**. Le dépôt GitHub `main` et le déploiement public Vercel sont actuellement en retard par rapport à cette version (voir [Versions disponibles et synchronisation](#19-versions-disponibles-et-synchronisation)).

---

## 1. Objectifs du projet

- Centraliser des prévisions météorologiques fiables et actualisées pour **Dakar**, sa banlieue et les principales villes du **Sénégal**.
- Distinguer de façon transparente les **observations réelles mesurées** (stations aéroportuaires **METAR**) des **données issues de modèles** (**Open-Meteo**, **CAMS**).
- Transformer les données brutes en indicateurs lisibles : prévisions interactives 7 jours, vigilance locale adaptable, comparaison entre villes, confort nocturne et qualité de l'air.
- Maintenir une architecture modulaire capable de s'appuyer sur **PostgreSQL 17** et **FastAPI** pour l'historisation, les vues analytiques et l'export BI (**CSV / JSON**).

---

## 2. Fonctionnalités réellement implémentées

### Interface web (`web/`)

| Route | Menu | Fonctionnalités opérationnelles |
| --- | --- | --- |
| `/` | **Tableau de bord** | Conditions actuelles (Open-Meteo), mini-carte Dakar, observations réelles METAR (`GOOY` / `GOBD` avec point de rosée, visibilité, rafales si présentes, condition observée), **Prévisions – 7 prochains jours** interactives, **Vigilance météorologique – Dakar** (grille 3×2 dynamique), graphiques synchronisés (**Température**, **Précipitations**, **Jours avec pluie**), aperçu confort & pipeline |
| `/cartes` | **Carte des prévisions** | Fiche héro ville + bandeau 10 jours + courbe horaire SVG (bascule *Rafales / Moyenne*), carte interactive **MapLibre GL** centrée sur Dakar (46 localités : 16 Grand Dakar, 20 Sénégal, 7 voisins, 3 Afrique), 6 boutons de couches (*Température, Météo, Vent, Précipitations, Soleil, Indice UV*), bouton radar **RainViewer** (plafond natif `maxzoom: 7` avec suréchantillonnage linéaire sur fond OSM/Esri net jusqu'au zoom 16), mode **3D/2D**, barre de dates, **Dakar vs autres villes** (8 villes + graphique comparatif + tableau d'écarts), **Qualité de l'air – Dakar** (EAQI, PM2.5, PM10, poussières, O₃/NO₂/CO, évolution horaire), observations METAR |
| `/meteo` | **Météo actuelle** | Relevés actuels multi-zones du Grand Dakar et carte des stations |
| `/previsions` | **Prévisions** | Prévisions détaillées et suivi de vérification prévision vs observation |
| `/analyses` | **Analyses** | **Weather Comfort & Microclimate Intelligence** (même moteur centralisé que le tableau de bord, 6 indicateurs avec formules, sources, périodes de référence, limites et statuts explicites) et écarts **Open-Meteo vs METAR** |
| `/alertes` | **Alertes** | Alertes actives calculées à partir des données réelles et préférences locales (`localStorage`) |
| `/donnees` | **Données** | État de la collecte, sources actives et historique récent (sans bouton d'actualisation dédié) |
| `/rapports` | **Rapports** | Exploration et export BI (**CSV / JSON**) |
| `/parametres` | **Paramètres** | Informations système, source active et état en lecture seule |

### Fonctionnalités encore en développement / planifiées

- Historisation climatologique long terme dans PostgreSQL hébergé et sauvegardes automatisées.
- Rapports et modèle en étoile **Power BI** (le dossier `powerbi/` est préparé mais pas encore finalisé).
- Envoi automatique de notifications externes (**Telegram / e-mail**).
- Intégration directe **ANACIM** (aucune API JSON publique disponible à ce jour).

---

## 3. Architecture technique

```mermaid
flowchart LR
    OM[Open-Meteo Forecast API] --> WEB[Next.js App Router / web/]
    AQ[Open-Meteo Air Quality API] --> WEB
    MT[Aviation Weather METAR API<br/>GOOY · GOBD] --> WEB
    RV[RainViewer Radar Tiles<br/>maxzoom natif 7] --> MAP[MapLibre GL<br/>+ OSM / Esri / Terrarium]
    FEED[Flux public JSON<br/>codex/weather-public-feed] -. repli / option .-> WEB
    API[FastAPI + PostgreSQL 17<br/>app/ · alembic/] -. DWI_API_URL optionnel .-> WEB
    MAP --> UI[Tableau de bord & Carte des prévisions]
    WEB --> UI
```

Par défaut, l'interface `web/` fonctionne **de façon autonome** via ses routes serveur Next.js (`/api/dwi/*`, `/api/forecast-map`, `/api/air-quality`, `/api/stations`) avec cache mémoire versionné. Si `DWI_API_URL` est défini, elle délègue les données métier à l'API externe **FastAPI**.

---

## 4. Technologies réellement utilisées

### Frontend & routes serveur (`web/package.json`)

| Domaine | Technologie |
| --- | --- |
| Framework | **Next.js 16** (App Router, `force-dynamic`) |
| Interface | **React 19**, **TypeScript** |
| Cartographie | **MapLibre GL 6** (`osm`, `satellite` Esri, relief `terrarium`, radar `RainViewer`) |
| Graphiques | Composants **SVG** maison (zéro librairie de graphiques tierce) |
| Styles | **CSS natif** (variables CSS, thème sombre DWI, responsive) |
| Monorepo | npm workspaces (`package.json` racine + `web/package.json`) |

### Socle backend / ETL (`app/`, `alembic/`, `docker-compose.yml`)

- **Python 3.12+**, **FastAPI**, **Pydantic**, **SQLAlchemy 2**, **Alembic**, **PostgreSQL 17** (Docker Compose, driver `pg8000` côté Windows).
- Voir `docs/etl.md`, `docs/operations.md` et `docs/dashboard-api.md` pour l'exploitation du backend Python.

---

## 5. Sources de données & honnêteté des indicateurs

| Source | Type | Données exploitées | Limites & distinctions |
| --- | --- | --- | --- |
| **Open-Meteo Forecast API** | **Modèle numérique** (prévisions) | Température actuelle, ressentie, min/max, humidité, vent moyen, rafales, direction, précipitations, probabilité de pluie, indice UV, lever/coucher du soleil, séries horaires et journalières (7–10 jours) | Ne constitue **pas** une mesure physique au sol. Fuseau horaire : `Africa/Dakar` (UTC+0). |
| **Aviation Weather METAR** | **Observation réelle mesurée** | Stations **`GOOY`** (Dakar Yoff–Senghor, côte) et **`GOBD`** (Blaise Diagne / Diass, intérieur) : température, point de rosée, humidité dérivée (Magnus-Tetens), vent, direction, rafales *(uniquement si présentes dans le message)*, pression (QNH), visibilité, condition observée (`wxString` / `cover`), message brut `rawOb` | Données absentes conservées à `null` (jamais inventées). Associées **uniquement à la journée actuelle**, jamais aux jours futurs. |
| **Open-Meteo Air Quality API** | **Modèle régional (CAMS)** | Indice européen **`EAQI`** (référentiel principal), **`US AQI`** (référence secondaire), **PM2.5** (µg/m³), **PM10** (µg/m³), poussières désertiques (**dust**), O₃, NO₂, CO, évolution horaire (historique 24 h + prévision courte) | Valeurs **modélisées** à l'échelle régionale — ne remplacent pas les mesures physiques de stations locales de qualité de l'air (ex. CGQA). |
| **RainViewer** (flux public gratuit) | **Radar pluie** | Tuiles raster de précipitations en direct | Plafond natif gratuit **`maxzoom: 7`** (`z >= 8` renvoie *Zoom Level Not Supported*). MapLibre suréchantillonne la tuile `z=7` avec rééchantillonnage linéaire tout en gardant le fond OSM/Esri net jusqu'au zoom 16. |
| **Fonds de carte** | Tuiles géographiques | **OpenStreetMap** (`maxzoom: 19`), **Esri World Imagery** (`maxzoom: 19`), **AWS Terrarium DEM** (`maxzoom: 15`) | Respectent les limites réelles vérifiées des fournisseurs. |

> **Seuils de vigilance DWI** : les seuils de *Fraîcheur*, *Fortes chaleurs*, *Vents forts*, *Exposition UV élevée* et *Fortes précipitations* sont des **seuils locaux provisoires configurables** (`web/src/lib/vigilance.ts`). Ils ne constituent **pas** des alertes officielles et ne remplacent pas les bulletins de l'**ANACIM**.

---

## 6. Détail des modules clés

### Prévisions sur 7 jours & synchronisation interactive

- Affichage en pleine largeur sur une seule ligne sur ordinateur (4+3 sur petit écran).
- Cliquer sur un jour (ou sur un point/une barre des graphiques **Température** / **Précipitations**) sélectionne cette date sur l'ensemble du tableau de bord sans rechargement, affiche son bandeau détaillé et recalcule instantanément les 6 indicateurs de vigilance.

### Vigilance météorologique – Dakar

- Placée directement sous les prévisions en grille **3 colonnes × 2 lignes** sur ordinateur (2 colonnes sur tablette, 1 sur mobile) :
  1. **Fraîcheur** (bleu — fraîcheur saisonnière/nocturne adaptée à Dakar, jamais confondue avec un danger rouge)
  2. **Fortes chaleurs**
  3. **Vents forts**
  4. **Exposition UV élevée**
  5. **Fortes précipitations**
  6. **Situation générale** (*état global* synthétisant les seuils dépassés, et non une alerte supplémentaire)
- Chaque indicateur s'ouvre au clic pour afficher valeur, statut, seuils applicables, période et source.

### Carte des prévisions (`/cartes`)

- **46 localités** positionnées aux coordonnées réelles (priorité : 16 quartiers/communes de Dakar, 20 villes du Sénégal, 7 villes voisines, 3 villes d'Afrique), filtrage adaptatif par niveau de zoom anti-chevauchement.
- 6 couches météorologiques fonctionnelles (*Température, Météo, Vent, Précipitations, Soleil, Indice UV*) + radar pluie indépendant (se désactive proprement en quittant *Précipitations*).
- Contrôles en bas à droite : `+`, `−`, recentrage Dakar, bascule **3D/2D**.

### Dakar vs autres villes (`/cartes`)

- Compare **Dakar** (référence) à **Thiès, Saint-Louis, Mbour, Kaolack, Diamniadio, Touba** et **Tambacounda** en réutilisant les données Open-Meteo déjà chargées (aucun appel API redondant).
- Sélecteur d'indicateur (*Température, Ressenti, Max, Min, Humidité, Vent, Précipitations, Prob. pluie, Indice UV*), graphique comparatif en barres SVG, code couleur sur les écarts et bouton *« Voir sur la carte »*.

### Qualité de l'air – Dakar (`/cartes`)

- Indice européen **EAQI** avec jauge visuelle (0–100+), **PM2.5**, **PM10**, poussières sahariennes, détails dépliables (**O₃, NO₂, CO**), recommandations sanitaires et courbe horaire interactive (`Passé modèle` / `Prévision modèle`).

### Confort & microclimat (moteur centralisé partagé)

Les sections **Confort & microclimat** (Tableau de bord) et **Weather Comfort & Microclimate Intelligence** (`/analyses`) réutilisent **le même module pur** (`web/src/lib/comfort-engine.ts`), y compris lorsque `DWI_API_URL` est configuré en production sur Vercel (`web/src/lib/api.ts`).

| Indicateur | Méthode / formule & domaine de validité | Limites principales |
| --- | --- | --- |
| **Refroidissement nocturne** | Distingue le refroidissement **intra-nuit** (écart soir `20h–23h` → min. `00h–07h` + heures en baisse) de la baisse **inter-nuits** des minimales sur nuits complètes consécutives (≥ 4 relevés) | Nuit en cours ignorée avant 07h00 UTC ; seuils provisoires locaux (3 nuits, −1,0 °C) |
| **Sensation de fraîcheur** | Sélection stricte selon domaine : **refroidissement éolien** (`T ≤ 10 °C`, `vent > 4,8 km/h`), **indice de chaleur NOAA/Rothfusz** (`T ≥ 27 °C`, `HR ≥ 40 %`), sinon **Steadman à l'ombre** (`AT = T + 0,33·e − 0,70·v − 4,00`). Comparé à Open-Meteo et `GOOY` | Estimation à l'ombre hors rayonnement solaire direct |
| **Anomalie météorologique** | Écart `ΔT` (°C) et score `z = ΔT / σ` face à la normale historique **OMM 1991–2020** (`web/src/lib/climatology.ts`, Open-Meteo Archive / ERA5, fenêtre `±7 j`). Affiche *« Données climatologiques insuffisantes »* si absente | Réanalyse maillée (~25 km), jamais estimée sur une simple fenêtre de 7 jours |
| **Vent de l'après-midi** | Moyenne horaire des vitesses + **moyenne circulaire** (`atan2`) des directions matin (`06h–11h`) vs après-midi (`13h–19h`), modèle distingué des observations **METAR** (`GOOY` / `GOBD`) | Signature de brise maritime confirmée uniquement si renforcement **et** secteur océanique (`195°–350°`) |
| **Température de confort** | Répartition horaire de la température apparente de Steadman (plage provisoire `22–28 °C`) | Estimation atmosphérique agrégée, non physiologique individuelle |
| **Transition saisonnière** | Tendance multi-jours combinant **température**, **humidité**, **précipitations** et contexte saisonnier de Dakar (min. 6 jours complets) | Jamais déduite d'une seule observation ; tendance synoptique courte |

Statuts explicites affichés : **Calcul disponible**, **Données insuffisantes**, **Calcul indisponible**, **Erreur de calcul**.

### Expérience utilisateur & navigation

- **Boutons d'actualisation** (`PageRefreshButton`) présents sur **Tableau de bord, Carte des prévisions, Météo actuelle, Prévisions, Analyses, Alertes** et **Rapports** (volontairement absent sur **Données**). Affichent l'état de chargement, l'heure de dernière actualisation et gèrent les erreurs API sans recharger l'application.
- **Thème clair / sombre** (`ThemeToggle` dans la barre supérieure) avec mémorisation `localStorage` et script pré-rendu dans `layout.tsx` (aucun clignotement au chargement).
- **Menu latéral redimensionnable & réductible** (`AppShell` + `Sidebar`) :
  - poignée de redimensionnement (`210 px` à `420 px`) compatible **souris, tactile et clavier** (`←`/`→`, `Origine`/`Fin`, `Maj` pour grand pas) ;
  - mode réduit (`72 px`) affichant le logo compact, les icônes et des infobulles au survol/focus ;
  - tiroir latéral temporaire sur mobile (`≤ 820 px`) avec voile et fermeture `Échap` ;
  - largeur et état réduit mémorisés dans `localStorage`.
- **Comparatif graphique aligné** sur `/cartes` (`Dakar vs autres villes`) : la carte du graphique et le tableau `Dakar vs <ville>` s'étirent à la même hauteur sur ordinateur et s'empilent naturellement sur mobile.

---

## 7. Structure du projet

```text
Dakar-Weather-Intelligence_-DWI-/
├── app/                     # Socle Python FastAPI, ingestion, ETL, intelligence métier
├── alembic/                 # Migrations PostgreSQL
├── assets/images/           # Visuel principal du dépôt
├── docs/                    # Documentation technique (deployment, etl, operations, api)
│   └── screenshots/         # Inventaire des captures d'écran de l'application
├── powerbi/                 # Dossier réservé aux rapports BI (en cours)
├── scripts/                 # Scripts d'exploitation locale (ex. publish_weather_feed.ps1)
├── tests/                   # Tests Python unitaires / intégration
├── web/                     # Interface web Next.js 16 + MapLibre GL
│   ├── src/app/             # Pages (/, /cartes, /meteo, /previsions, /analyses, /alertes, /donnees, /rapports, /parametres) et routes /api/*
│   ├── src/components/      # Composants UI (DashboardInteractiveSection, VigilancePanel, Charts, MapExplorer, LocationMap, CityComparisonSection, AirQualitySection, Sidebar…)
│   └── src/lib/             # Services & calculs purs (dwi-engine, senegal-forecast, air-quality, stations, vigilance, map-3d-control, types)
├── .env.example             # Modèle de variables d'environnement (sans secrets)
├── .gitignore               # Exclusions Git (Python, Node/Next, secrets, caches)
├── docker-compose.yml       # PostgreSQL 17 local
├── package.json             # Scripts monorepo orientés web/
└── render.yaml              # Déploiement Render (backend FastAPI / PostgreSQL)
```

---

## 8. Installation locale & exécution

### Prérequis

- **Node.js 20+** et **npm** (pour l'interface web `web/`)
- *(Optionnel)* **Python 3.12+** et **Docker Desktop** (pour le backend FastAPI / PostgreSQL 17)

### 1. Cloner le dépôt

```bash
git clone https://github.com/FullStackFlow-dev/Dakar-Weather-Intelligence_-DWI-.git
cd Dakar-Weather-Intelligence_-DWI-
```

### 2. Configurer les variables d'environnement

```bash
cp .env.example .env
```

Ne jamais committer de fichier `.env`, de mot de passe ni de clé privée. En mode web autonome (`web/`), les API publiques Open-Meteo, Aviation Weather METAR et RainViewer fonctionnent sans clé API.

### 3. Installer et lancer l'interface web

```bash
npm --prefix web install
npm run dev
```

L'application démarre sur `http://localhost:3000`.

### 4. Tests unitaires, vérification & compilation de production

```bash
node --experimental-strip-types --test web/src/lib/comfort-engine.test.ts  # Tests unitaires Confort & Microclimat
npm run typecheck   # Vérification TypeScript (tsc --noEmit)
npm run build       # Compilation Next.js de production
npm run start       # Serveur de production sur le port 3000
```

### 5. Backend Python / PostgreSQL (optionnel)

```bash
docker compose up -d
python test_database.py
```

Voir `docs/operations.md` et `docs/etl.md` pour les migrations Alembic et la collecte locale.

---

## 9. Variables d'environnement

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `DWI_API_URL` | Non | URL HTTPS d'une API FastAPI externe. Si vide, `web/` utilise son moteur intégré. |
| `NEXT_PUBLIC_DWI_API_URL` | Non | Alternative publique de `DWI_API_URL`. |
| `DWI_WEATHER_FEED_URL` | Non | URL du flux JSON public Open-Meteo (branche `codex/weather-public-feed` par défaut). |
| `DWI_READ_ONLY` | Non | Si `"true"`, désactive `POST /api/dwi/refresh` (recommandé sur les déploiements publics). |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Backend uniquement | Connexion PostgreSQL 17 pour `app/` et `alembic/`. |

---

## 10. Déploiement & gestion des versions

| Environnement | URL | Rôle |
| --- | --- | --- |
| **Dépôt GitHub officiel** | https://github.com/FullStackFlow-dev/Dakar-Weather-Intelligence_-DWI- | Référence unique du code source (branche par défaut : `main`) |
| **Google AI Studio** | https://ais-dev-zn52nrxwndcc2ngxtr5s5q-279405308704.europe-west1.run.app/ | Environnement de développement et de prévisualisation (contient les dernières évolutions) |
| **Vercel (production publique)** | https://dakar-weather-intelligence.vercel.app/ | Déploiement public (`Root Directory: web`, framework `Next.js`) |

### État de synchronisation vérifié (27 décembre 2026)

Les fichiers `web/src/lib/vigilance.ts`, `web/src/lib/air-quality.ts`, `web/src/lib/senegal-forecast.ts` et `web/src/app/api/forecast-map/route.ts` ne sont **pas encore présents** sur la branche distante `main` ni sur le déploiement Vercel actuel.

Pour synchroniser proprement sans écraser `main` ni forcer de push :

1. Pousser les changements depuis **Google AI Studio** (panneau **GitHub**) vers une branche dédiée (ex. `feature/ai-studio-sync-dwi`).
2. Vérifier le diff et ouvrir une **Pull Request** vers `main`.
3. Vérifier dans **Vercel** que le projet existant pointe vers le dépôt GitHub officiel (`Root Directory: web`, branche de production `main`) — ne pas créer un second projet Vercel.
4. Fusionner la PR après validation pour déclencher la mise à jour publique sur Vercel.

Voir également `docs/deployment.md` pour la configuration **Render** + **Vercel**.

---

## 11. Captures d'écran

Les emplacements prévus sont documentés dans [`docs/screenshots/README.md`](docs/screenshots/README.md) :

- `docs/screenshots/01-dashboard.png` — Tableau de bord principal *(à capturer)*
- `docs/screenshots/02-current-weather.png` — Météo actuelle *(à capturer)*
- `docs/screenshots/03-forecast.png` — Prévisions *(à capturer)*
- `docs/screenshots/04-weather-map.png` — Carte des prévisions *(à capturer)*
- `docs/screenshots/05-weather-comparison.png` — Dakar vs autres villes *(à capturer)*
- `docs/screenshots/06-air-quality.png` — Qualité de l'air – Dakar *(à capturer)*
- `docs/screenshots/07-weather-alerts.png` — Alertes *(à capturer)*
- `docs/screenshots/08-weather-analytics.png` — Analyses *(à capturer)*
- `docs/screenshots/09-data-observations.png` — Données & observations *(à capturer)*
- `docs/screenshots/10-mobile-view.png` — Vue mobile responsive *(à capturer)*

---

## 12. Sécurité

- Aucun secret, mot de passe ou jeton n'est versionné dans le dépôt.
- `.gitignore` exclut `.env`, `.env.*` (hors `.env.example`), `*.pem`, `*.key`, `node_modules/`, `.next/`, `*.tsbuildinfo`, `.vercel/` et `.aistudio/`.
- Ne jamais exposer le port PostgreSQL `5432` publiquement.
- En déploiement public, définir `DWI_READ_ONLY=true`.

---

## 13. Licence

Aucune licence n'a encore été ajoutée au dépôt. Tant qu'aucun fichier `LICENSE` n'est publié, aucun droit de réutilisation ou de redistribution n'est explicitement accordé.

---

**Dakar Weather Intelligence (DWI)** — plateforme d'information météorologique et d'aide à la décision pour Dakar et le Sénégal.
