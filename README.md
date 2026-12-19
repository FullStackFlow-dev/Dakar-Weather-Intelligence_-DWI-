# Dakar Weather Intelligence (DWI)

![Dakar Weather Intelligence](assets/images/DWI%20-%20Visuel%20principal.png)

A weather data and decision-support platform focused on Dakar, Senegal. DWI is being developed as a practical engineering project that combines data ingestion, PostgreSQL storage, weather-risk analysis, a Python API, and Power BI analytics.

> **Status:** Local weather collection, PostgreSQL persistence, FastAPI and the interactive web interface are operational. The structured analytics pipeline is being developed incrementally.

## Project goals

DWI aims to:

- Collect and retain weather and air-quality data relevant to Dakar.
- Build a traceable ETL pipeline with validation, normalization, and quality checks.
- Analyze weather conditions, including cold nights, perceived temperature, wind, rainfall, heat, and air quality.
- Provide configurable alerts and practical recommendations for activities.
- Expose data through a Python REST API and analytics-ready PostgreSQL views.
- Support historical analysis and decision-making in Power BI.

The initial data-source design considers Open-Meteo weather and air-quality APIs, with ANACIM as a local reference and potential source as the integration evolves.

## Planned architecture

```mermaid
flowchart LR
    S[Weather and air-quality sources] --> E[Extract]
    E --> V[Validate and transform]
    V --> P[(PostgreSQL)]
    P --> R[Weather and cold-risk analysis]
    R --> A[FastAPI REST API]
    P --> B[Power BI analytics]
    R --> N[Telegram and email notifications]
    J[Scheduled runs] --> E
```

This is the **target architecture**; most of these components are still on the roadmap.

## Technology

| Area | Planned / current technology |
| --- | --- |
| Language | Python 3.12+ |
| API and validation | FastAPI, Pydantic |
| Database | PostgreSQL 17 |
| Database access and migrations | SQLAlchemy 2, Alembic |
| Data processing | Pandas, NumPy |
| HTTP ingestion | HTTPX |
| Scheduling | asyncio in the FastAPI lifespan; Windows supervisor locally |
| Data quality | Pandera |
| BI | Power BI, SQL, DAX |
| Local database environment | Docker Compose |

## Current implementation

The operational branch provides automatic Open-Meteo weather collection for seven Dakar-area locations, JSON snapshots in PostgreSQL, an initial Alembic migration, a FastAPI dashboard and an interactive web interface. Collection runs every ten minutes while the API is running. The Windows supervisor is documented in docs/operations.md.

The weather pipeline now retains Bronze JSON, validates and normalizes Silver measurements, and exposes a Gold daily forecast view and API. ETL attempts are tracked in PostgreSQL. See docs/etl.md for verification and backfill, and docs/deployment.md for GitHub, Render and Vercel deployment. Air quality, historical climatology, notification delivery and Power BI reports remain planned.

## Getting started

### Prerequisites

- Python 3.12 or newer
- Docker Desktop with Docker Compose
- Git

### 1. Clone the repository

```bash
git clone https://github.com/FullStackFlow-dev/Dakar-Weather-Intelligence_-DWI-.git
cd Dakar-Weather-Intelligence_-DWI-
```

### 2. Create a virtual environment and install dependencies

On Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

On macOS or Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### 3. Configure the environment

Copy the example file and set a local database password:

```powershell
Copy-Item .env.example .env
```

Edit `.env` to match your local setup. Keep real credentials in `.env` only; never commit that file. The committed `.env.example` contains placeholders for local configuration.

### 4. Start PostgreSQL

```bash
docker compose up -d
docker compose ps
```

Wait for the `postgres` service to report as healthy before checking the connection.

### 5. Check the database connection

```bash
python test_database.py
```

A successful run prints a confirmation and the PostgreSQL server version.

### Database driver

The current SQLAlchemy configuration uses pg8000. The earlier psycopg binary driver encountered Windows Application Control restrictions on the development machine.

For the API, migrations and local Windows supervisor, follow docs/operations.md. The existing container on this workstation exposes port 5433. Check the Compose configuration before starting another database container.

## Data and analytics direction

The planned operational model includes locations, weather and air-quality snapshots, alert rules, alerts, activities, notification deliveries, and ETL run history.

For Power BI, the intended analytical layer is a star schema with forecast and alert facts and shared date, location, indicator, and activity dimensions. Forecast collection time and forecast-valid time will be retained separately to support later forecast-quality analysis.

Cold Weather Intelligence is intended to consider perceived temperature and overnight lows alongside wind and humidity. Initial thresholds discussed during design are provisional and require calibration against local observations. They are not official health or safety thresholds.

## Roadmap

1. PostgreSQL connection and driver verification — completed locally.
2. Snapshot, location, measurement and ETL audit migrations — completed for weather.
3. Weather Bronze, Silver and Gold pipeline — operational locally. Add air quality next.
4. Weather and comfort calculations — initial pure calculations and dashboard integration exist. Historical climatology and additional indicators remain planned.
5. FastAPI and web dashboard — operational locally. Persistent alerts and notification delivery remain planned.
6. Analytics views, Power BI star schema, DAX and reports — planned.
7. Monitoring, integration checks and deployment hardening — in progress.

Verify each stage before advancing. Model estimates are not station observations. Weather thresholds are provisional and are not official health or safety thresholds.

## Security

- Keep `.env`, database passwords, API keys, and notification credentials out of version control.
- Use `.env.example` only for non-secret configuration examples.
- Do not expose database port `5432` publicly when running the local Compose setup.
- Never remove the persistent Docker volume unless you intentionally want to delete its database data.

## License

No license has been added yet. Until a license is published, reuse and redistribution rights are not explicitly granted.

---

**Dakar Weather Intelligence (DWI)** — a data engineering and analytics project for weather awareness in Dakar.
