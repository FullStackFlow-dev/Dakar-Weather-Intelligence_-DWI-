"""Modèles relationnels de la chaîne météo."""
from datetime import datetime

from sqlalchemy import BigInteger, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


from app.database.snapshot_repository import metadata


class WeatherBase(DeclarativeBase):
    metadata = metadata


class WeatherLocation(WeatherBase):
    __tablename__ = "weather_locations"
    __table_args__ = {"schema": "dwi"}

    key: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)


class WeatherMeasurement(WeatherBase):
    __tablename__ = "weather_measurements"
    __table_args__ = (
        UniqueConstraint("snapshot_id", "kind", "valid_at", name="uq_weather_measurement_time"),
        {"schema": "dwi"},
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    snapshot_id: Mapped[int] = mapped_column(ForeignKey("dwi.weather_snapshots.id"), index=True)
    location_key: Mapped[str] = mapped_column(ForeignKey("dwi.weather_locations.key"), index=True)
    kind: Mapped[str] = mapped_column(String(16))
    collected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    valid_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    temperature_c: Mapped[float | None] = mapped_column(Float)
    humidity_pct: Mapped[float | None] = mapped_column(Float)
    wind_ms: Mapped[float | None] = mapped_column(Float)
    wind_direction_deg: Mapped[float | None] = mapped_column(Float)
    pressure_hpa: Mapped[float | None] = mapped_column(Float)
    precipitation_mm: Mapped[float | None] = mapped_column(Float)


class EtlRun(WeatherBase):
    __tablename__ = "etl_runs"
    __table_args__ = {"schema": "dwi"}

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    snapshot_id: Mapped[int | None] = mapped_column(ForeignKey("dwi.weather_snapshots.id"), index=True)
    location_key: Mapped[str] = mapped_column(String(40))
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(16))
    rows_loaded: Mapped[int] = mapped_column(Integer, default=0)
    rows_rejected: Mapped[int] = mapped_column(Integer, default=0)
    error: Mapped[str | None] = mapped_column(String(500))
