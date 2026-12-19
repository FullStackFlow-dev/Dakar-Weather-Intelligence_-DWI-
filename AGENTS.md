# AGENTS.md — Règles pour tout agent (humain ou IA) travaillant sur DWI

Ce fichier s'adresse à tout agent qui lit, modifie ou interroge ce dépôt
(Codex, Claude, Copilot, etc.). Il complète le `README.md`, qui reste la
source de vérité sur l'objectif et l'architecture cible. En cas de conflit
entre ce fichier et une demande du propriétaire du dépôt, la demande du
propriétaire l'emporte.

## 1. Contexte

Dakar Weather Intelligence (DWI) : plateforme de données météo et d'aide à la
décision pour Dakar (ingestion, PostgreSQL, analyse, API FastAPI, Power BI).
**Le projet est en développement précoce** : seuls `app/core/config.py` et
`app/database/connection.py` contiennent du code ; tout le reste est un
squelette. Ne présente jamais une fonctionnalité comme existante tant qu'elle
n'est pas implémentée et testée. Chaque étape doit être vérifiée avant de
passer à la suivante (voir la roadmap du README).

## 2. Stack figée

Python 3.12+, FastAPI, Pydantic v2 + pydantic-settings, SQLAlchemy 2, Alembic,
PostgreSQL 17 (Docker Compose), psycopg, pandas, numpy, pandera, httpx,
APScheduler, pytest.

- **N'ajoute aucune dépendance, aucun framework ni aucune bibliothèque** sans
  accord explicite du propriétaire. Si c'est validé, fais-le dans une PR
  dédiée qui ne modifie que `requirements.txt` (et la doc concernée).
- Ne change pas de driver PostgreSQL de ta propre initiative : le blocage de
  `psycopg[binary]` sur Windows est un point ouvert connu (voir README).
- Ne reformate pas et ne réorganise pas des fichiers que tu n'as pas à toucher.

## 3. Structure et propriété des dossiers

```
app/core/            configuration (Settings)
app/database/        connexion, models/, repositories/
app/ingestion/       collecte des sources externes
app/etl/             validation, transformation, chargement
app/intelligence/    règles et calculs métier (weather/, cold_weather/, comfort/)
app/api/routes/      endpoints FastAPI
app/notifications/   envoi d'alertes
tests/unit|integration/
powerbi/             modèle et rapports BI
docs/                spécifications
```

Règle d'or : **`app/intelligence/` contient du calcul pur** (entrées →
sorties), sans accès base de données, sans réseau, sans lecture de
`app.core.config`. Ainsi les tests unitaires tournent sans `.env` ni Docker
(`Settings()` exige `DB_PASSWORD` dès l'import).

## 4. Travail à plusieurs agents (Git)

- **Ne commit jamais sur `main`.** Une branche par agent et par sujet :
  `codex/<sujet>`, `claude/<sujet>`, `feature/<sujet>`. Intégration par
  Pull Request relue par le propriétaire.
- **Un répertoire de travail par agent.** Deux agents ne doivent jamais
  partager le même dossier local en changeant de branche : utiliser deux clones
  ou `git worktree add ../dwi-<agent> <branche>`.
- **Fichiers partagés** (risque de conflit) : `requirements.txt`, `README.md`,
  `.env.example`, `docker-compose.yml`, `app/core/config.py`,
  `app/database/connection.py`, les migrations Alembic. Ne les modifie que
  dans une PR dédiée, courte, et signale-le dans la description.
- **Migrations Alembic** : une seule « head » à la fois. Récupère `main` avant
  de créer une migration ; si deux branches créent chacune une migration,
  la seconde est rebasée et renumérotée avant fusion.
- Rebase sur `main` avant d'ouvrir ta PR. Petites PR, un sujet chacune.
- Sépare les dossiers de travail : si tu crées un fichier dans un dossier qui
  appartient clairement à un autre chantier en cours, demande d'abord.

## 5. Sécurité

- Aucun secret dans le dépôt : mots de passe, clés d'API, jetons Telegram,
  etc. vont dans `.env` (ignoré par Git). `.env.example` ne contient que des
  placeholders. Vérifie tes diffs avant de pousser.
- Ne colle jamais de secret dans un prompt, un log, un message de commit ou
  une issue.
- Base de données : requêtes paramétrées uniquement (SQLAlchemy), jamais de SQL
  construit par concaténation ou f-string avec des entrées externes. Le port
  5432 ne doit pas être exposé publiquement.
- Opérations destructrices interdites sans accord explicite : `docker compose
  down -v`, suppression du volume `postgres_data`, `DROP`, `TRUNCATE`,
  `git push --force`, suppression de branches de quelqu'un d'autre.
- Données externes = non fiables : validation (Pandera / Pydantic) avant
  stockage ; timeouts et gestion d'erreurs sur tous les appels `httpx`.
- Données des habitants (rapports de ressenti) : pas de données personnelles
  (ni nom, ni numéro, ni position précise) ; une zone grossière suffit. Prévoir
  une limitation de débit sur tout endpoint public d'écriture.
- Ne lis, n'affiche et ne modifie jamais un `.env` réel.

## 6. Conventions de code

- Types annotés, fonctions courtes, noms explicites. Identifiants en anglais ;
  textes destinés aux habitants en français ; documentation en français ou en
  anglais, mais cohérente avec le fichier modifié.
- Unités internes : °C, m/s, hPa, %. Open-Meteo renvoie le vent en **km/h** par
  défaut : convertir à l'entrée. Les horodatages sont stockés en UTC ; Dakar est
  en UTC+0, sans changement d'heure, mais ne pas en faire une hypothèse
  implicite dans les calculs : toujours des datetimes explicites.
- Les seuils métier (froid, vent, anomalies…) vivent dans un seul module de
  configuration par domaine (ex. `app/intelligence/comfort/thresholds.py`),
  jamais en dur dans le code.
- **Honnêteté des seuils** : les seuils actuels sont provisoires, non officiels
  et à calibrer sur des observations locales. Ne pas les présenter comme des
  seuils de santé ou de sécurité, ne pas donner de conseil médical.
- Ne pas inventer de données : une donnée manquante reste `NaN`/`None`, pas une
  valeur plausible.

## 7. Tests et vérification

- Lancer depuis la racine : `python -m pytest tests` (le `python -m` ajoute la racine
  au chemin d'import ; un simple `pytest` peut échouer à importer `app`).
- Tests unitaires (`tests/unit/`) : aucun accès base de données ni réseau.
  Tests d'intégration (`tests/integration/`) : nécessitent `docker compose up -d`.
- Un nom de fichier de test unique par module (pas de `__init__.py` dans
  `tests/`) : préfixer par le domaine, ex. `test_comfort_*.py`.
- Définition de « terminé » : tests verts, aucune dépendance ajoutée sans
  accord, aucun secret, description de PR listant les fichiers touchés, README
  mis à jour uniquement si la réalité du code a changé.

## 8. Avec le propriétaire du dépôt

- Réponds en français.
- Avance par étapes courtes et termine chacune par une preuve visible
  (commande + résultat attendu, requête SQL, page `/docs`, test vert).
- Si une demande est ambiguë, risquée ou sort du périmètre de ta branche,
  pose la question avant d'agir.
- Dis clairement ce qui est fait, testé, et ce qui ne l'est pas.
