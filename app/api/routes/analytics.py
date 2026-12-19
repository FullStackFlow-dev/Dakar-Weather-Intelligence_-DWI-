"""Lecture des agrégats Gold météo."""
from datetime import date, datetime

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import Date, DateTime, Float, Integer, String, column, func, select, table
from sqlalchemy.exc import SQLAlchemyError

from app.ingestion.locations import LOCATION_BY_KEY

router = APIRouter(prefix="/analytics", tags=["analytics"])
daily = table(
    "weather_daily_forecast",
    column("snapshot_id", Integer), column("location_key", String),
    column("location_name", String), column("collected_at", DateTime(timezone=True)),
    column("valid_date", Date), column("hourly_points", Integer),
    *(column(name, Float) for name in (
        "temperature_mean_c", "temperature_min_c", "temperature_max_c",
        "humidity_mean_pct", "wind_max_ms", "precipitation_sum_mm")),
    schema="dwi",
)


class DailyForecast(BaseModel):
    snapshot_id: int
    location_key: str
    location_name: str
    collected_at: datetime
    valid_date: date
    hourly_points: int
    temperature_mean_c: float | None
    temperature_min_c: float | None
    temperature_max_c: float | None
    humidity_mean_pct: float | None
    wind_max_ms: float | None
    precipitation_sum_mm: float | None


@router.get("/daily", response_model=list[DailyForecast])
def daily_forecast(location: str = "dakar", limit: int = Query(14, ge=1, le=31)):
    if location not in LOCATION_BY_KEY:
        raise HTTPException(404, "Zone inconnue")
    from app.database.connection import engine
    # Une seule collecte, la plus récente, par date de validité.
    ranked = select(
        daily, func.row_number().over(
            partition_by=daily.c.valid_date,
            order_by=(daily.c.collected_at.desc(), daily.c.snapshot_id.desc()),
        ).label("rank"),
    ).where(daily.c.location_key == location).subquery()
    query = select(*(ranked.c[name] for name in daily.c.keys())).where(
        ranked.c.rank == 1
    ).order_by(ranked.c.valid_date).limit(limit)
    try:
        with engine.connect() as connection:
            return [DailyForecast(**row) for row in connection.execute(query).mappings()]
    except SQLAlchemyError:
        raise HTTPException(503, "Agrégats PostgreSQL indisponibles") from None
