"""Stockage des instantanés météo dans PostgreSQL."""
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import BigInteger, Column, DateTime, Float, Identity, MetaData, String, Table, insert, select
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.exc import SQLAlchemyError

metadata = MetaData()
snapshots = Table(
    "weather_snapshots", metadata,
    Column("id", BigInteger, Identity(), primary_key=True),
    Column("location_key", String(40), nullable=False, index=True),
    Column("latitude", Float, nullable=False),
    Column("longitude", Float, nullable=False),
    Column("collected_at", DateTime(timezone=True), nullable=False, index=True),
    Column("payload", JSONB, nullable=False),
    schema="dwi",
)


class DatabaseUnavailableError(Exception):
    """La base ou son schéma ne sont pas disponibles."""


@dataclass(frozen=True)
class Snapshot:
    location_key: str
    collected_at: datetime
    payload: dict[str, Any]
    id: int | None = None


class SnapshotRepository:
    def __init__(self, engine: Any) -> None:
        self.engine = engine

    def latest(self, location: str) -> Snapshot | None:
        query = select(snapshots.c.location_key, snapshots.c.collected_at, snapshots.c.payload).where(
            snapshots.c.location_key == location
        ).order_by(snapshots.c.collected_at.desc(), snapshots.c.id.desc()).limit(1)
        try:
            with self.engine.connect() as connection:
                row = connection.execute(query).mappings().first()
            return Snapshot(**row) if row else None
        except SQLAlchemyError as exc:
            raise DatabaseUnavailableError("PostgreSQL indisponible ou migration manquante") from exc

    def save(self, location: str, latitude: float, longitude: float, payload: dict) -> Snapshot:
        collected_at = datetime.now(timezone.utc)
        try:
            with self.engine.begin() as connection:
                result = connection.execute(insert(snapshots).values(
                    location_key=location, latitude=latitude, longitude=longitude,
                    collected_at=collected_at, payload=payload,
                ))
        except SQLAlchemyError as exc:
            raise DatabaseUnavailableError("Écriture PostgreSQL impossible") from exc
        return Snapshot(location, collected_at, payload, result.inserted_primary_key[0])

    def history(self, location: str, limit: int) -> list[Snapshot]:
        query = select(snapshots.c.location_key, snapshots.c.collected_at, snapshots.c.payload).where(
            snapshots.c.location_key == location
        ).order_by(snapshots.c.collected_at.desc(), snapshots.c.id.desc()).limit(limit)
        try:
            with self.engine.connect() as connection:
                return [Snapshot(**row) for row in connection.execute(query).mappings()]
        except SQLAlchemyError as exc:
            raise DatabaseUnavailableError("Lecture PostgreSQL impossible") from exc


def get_repository() -> SnapshotRepository:
    # L'import de la configuration reste limité aux chemins qui utilisent la base.
    from pydantic import ValidationError
    try:
        from app.database.connection import engine
    except (ValidationError, SQLAlchemyError) as exc:
        raise DatabaseUnavailableError("Configuration PostgreSQL indisponible") from exc
    return SnapshotRepository(engine)
