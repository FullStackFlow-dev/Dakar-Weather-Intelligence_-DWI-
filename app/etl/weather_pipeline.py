"""Normaliser les instantanés Bronze et produire les données Silver."""
from datetime import datetime, timezone
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert

from app.database.models.weather import EtlRun, WeatherLocation, WeatherMeasurement
from app.database.snapshot_repository import snapshots

# Dakar reste explicitement rattaché à UTC, sans dépendre de l'heure du serveur.
SOURCE_ZONE = timezone.utc  # Open-Meteo est interrogé avec timezone=Africa/Dakar (UTC+0).


class Values(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    temperature_c: float | None = Field(default=None, ge=-100, le=70)
    humidity_pct: float | None = Field(default=None, ge=0, le=100)
    wind_ms: float | None = Field(default=None, ge=0, le=150)
    wind_direction_deg: float | None = Field(default=None, ge=0, le=360)
    pressure_hpa: float | None = Field(default=None, ge=100, le=1200)
    precipitation_mm: float | None = Field(default=None, ge=0)


def source_time(value: str) -> datetime:
    parsed = datetime.fromisoformat(value)
    return (parsed.replace(tzinfo=SOURCE_ZONE) if parsed.tzinfo is None else parsed).astimezone(timezone.utc)


def normalize(payload: dict[str, Any], collected_at: datetime | None = None) -> tuple[list[dict], int]:
    current = payload["current"]
    issued = source_time(current["time"])
    cutoff = max(issued, collected_at) if collected_at is not None else issued
    rows: list[dict] = []
    rejected = 0

    def append(kind: str, valid_at: datetime, data: dict) -> None:
        nonlocal rejected
        try:
            wind = data.get("wind_speed_10m")
            values = Values(
                temperature_c=data.get("temperature_2m"),
                humidity_pct=data.get("relative_humidity_2m"),
                wind_ms=float(wind) / 3.6 if wind is not None else None,
                wind_direction_deg=data.get("wind_direction_10m"),
                pressure_hpa=data.get("surface_pressure"),
                precipitation_mm=data.get("precipitation"),
            )
            if all(v is None for v in values.model_dump().values()):
                raise ValueError("Ligne sans mesure")
        except (ValidationError, ValueError, TypeError):
            rejected += 1
            return
        rows.append({"kind": kind, "valid_at": valid_at, **values.model_dump()})

    append("current", issued, current)
    hourly = payload["hourly"]
    times = hourly["time"]
    fields = ("temperature_2m", "relative_humidity_2m", "wind_speed_10m")
    if any(len(hourly[field]) != len(times) for field in fields):
        raise ValueError("Séries horaires de longueurs différentes")
    optional = ("wind_direction_10m", "surface_pressure", "precipitation")
    if any(field in hourly and len(hourly[field]) != len(times) for field in optional):
        raise ValueError("Séries horaires facultatives de longueurs différentes")
    seen = set()
    for index, stamp in enumerate(times):
        try:
            valid = source_time(stamp)
        except (ValueError, TypeError):
            rejected += 1
            continue
        # Les heures passées du modèle ne sont pas des observations de station.
        if valid <= cutoff:
            continue
        if valid in seen:
            rejected += 1
            continue
        seen.add(valid)
        append("forecast", valid, {field: hourly[field][index] for field in fields + optional if field in hourly})
    if not rows:
        raise ValueError("Aucune mesure valide")
    return rows, rejected


def process_snapshot(engine, snapshot_id: int) -> bool:
    """Créer une trace par tentative. Le Bronze reste disponible en cas d’échec."""
    now = lambda: datetime.now(timezone.utc)
    with engine.begin() as connection:
        run_id = connection.execute(insert(EtlRun).values(
            snapshot_id=snapshot_id, location_key=connection.execute(
                select(snapshots.c.location_key).where(snapshots.c.id == snapshot_id)
            ).scalar_one(), started_at=now(), status="running",
            rows_loaded=0, rows_rejected=0,
        )).inserted_primary_key[0]
    try:
        from app.ingestion.locations import LOCATION_BY_KEY
        with engine.begin() as connection:
            row = connection.execute(select(snapshots).where(snapshots.c.id == snapshot_id)).mappings().one()
            location = LOCATION_BY_KEY[row["location_key"]]
            connection.execute(insert(WeatherLocation).values(
                key=location.key, name=location.name, latitude=location.latitude, longitude=location.longitude,
            ).on_conflict_do_nothing(index_elements=["key"]))
            rows, rejected = normalize(row["payload"], row["collected_at"])
            records = [dict(r, snapshot_id=snapshot_id, location_key=location.key,
                            collected_at=row["collected_at"]) for r in rows]
            connection.execute(insert(WeatherMeasurement).on_conflict_do_nothing(
                constraint="uq_weather_measurement_time"), records)
            connection.execute(update(EtlRun).where(EtlRun.id == run_id).values(
                status="success" if not rejected else "partial", finished_at=now(),
                rows_loaded=len(records), rows_rejected=rejected))
        return True
    except Exception as exc:
        # Aucun contenu du payload ni identifiant de connexion dans le journal.
        with engine.begin() as connection:
            connection.execute(update(EtlRun).where(EtlRun.id == run_id).values(
                status="failed", finished_at=now(), error=type(exc).__name__[:500]))
        return False


def record_collection_failure(engine, location: str, error: Exception) -> None:
    """Tracer un échec avant la création du JSON, sans journaliser sa réponse."""
    now = datetime.now(timezone.utc)
    with engine.begin() as connection:
        connection.execute(insert(EtlRun).values(
            snapshot_id=None, location_key=location, started_at=now, finished_at=now,
            status="failed", rows_loaded=0, rows_rejected=0, error=(type(error).__name__ + (":" + type(error.__cause__).__name__ if error.__cause__ else ""))[:500],
        ))


def backfill(engine) -> tuple[int, int]:
    """Retraiter les instantanés sans exécution réussie ou partielle."""
    with engine.connect() as connection:
        done = select(EtlRun.snapshot_id).where(
            EtlRun.snapshot_id.is_not(None), EtlRun.status.in_(("success", "partial"))
        )
        ids = connection.execute(select(snapshots.c.id).where(~snapshots.c.id.in_(done))
                                 .order_by(snapshots.c.id)).scalars().all()
    successes = sum(process_snapshot(engine, sid) for sid in ids)
    return successes, len(ids) - successes


if __name__ == "__main__":
    from app.database.connection import engine
    successes, failures = backfill(engine)
    print(f"ETL : {successes} réussites, {failures} échecs")
    raise SystemExit(1 if failures else 0)
