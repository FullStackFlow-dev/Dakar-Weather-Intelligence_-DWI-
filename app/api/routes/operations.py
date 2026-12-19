"""État du stockage, collecte et historique des zones."""
import asyncio
import os
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from app.api.dashboard_service import UpstreamDataError
from app.api.open_meteo_live import UpstreamUnavailableError
from app.api.persistent_weather import LOCATIONS, LOCATION_BY_KEY, PersistentWeatherSource
from app.database.snapshot_repository import DatabaseUnavailableError, Snapshot, get_repository

router = APIRouter(tags=["operations"])
source = PersistentWeatherSource()


def get_persistent_source() -> PersistentWeatherSource:
    return source


class LocationReading(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
    key: str
    name: str
    latitude: float
    longitude: float
    collected_at: datetime
    temperature_c: float | None
    humidity_pct: float | None
    wind_kmh: float | None
    precipitation_mm: float | None


def reading(snapshot: Snapshot) -> LocationReading:
    loc = LOCATION_BY_KEY[snapshot.location_key]
    current = snapshot.payload.get("current", {})
    return LocationReading(
        key=loc.key, name=loc.name, latitude=loc.latitude, longitude=loc.longitude,
        collected_at=snapshot.collected_at, temperature_c=current.get("temperature_2m"),
        humidity_pct=current.get("relative_humidity_2m"), wind_kmh=current.get("wind_speed_10m"),
        precipitation_mm=current.get("precipitation"),
    )


@router.get("/system/status")
def system_status() -> dict:
    try:
        latest = get_repository().latest("dakar")
    except DatabaseUnavailableError:
        raise HTTPException(503, "PostgreSQL indisponible ou migration manquante") from None
    return {
        "database": "connected", "readOnly": os.getenv("DWI_PUBLIC_READ_ONLY", "false").lower() == "true",
        "lastCollectedAt": latest.collected_at.isoformat() if latest else None,
        "serverTime": datetime.now(timezone.utc).isoformat(),
    }


@router.post("/refresh")
async def refresh(weather: PersistentWeatherSource = Depends(get_persistent_source)) -> dict:
    try:
        snapshots = await weather.refresh_all(force=True)
    except DatabaseUnavailableError:
        raise HTTPException(503, "PostgreSQL indisponible ou migration manquante") from None
    except (UpstreamUnavailableError, UpstreamDataError):
        raise HTTPException(502, "Source météo indisponible ou données invalides") from None
    return {"collectedAt": max(s.collected_at for s in snapshots).isoformat(), "zones": len(snapshots)}


@router.get("/locations", response_model=list[LocationReading])
async def locations() -> list[LocationReading]:
    try:
        repository = get_repository()
        rows = await asyncio.to_thread(lambda: [repository.latest(loc.key) for loc in LOCATIONS])
    except DatabaseUnavailableError:
        raise HTTPException(503, "PostgreSQL indisponible ou migration manquante") from None
    return [reading(row) for row in rows if row is not None]


@router.get("/history", response_model=list[LocationReading])
def history(location: str = "dakar", limit: int = Query(48, ge=1, le=500)) -> list[LocationReading]:
    if location not in LOCATION_BY_KEY:
        raise HTTPException(404, "Zone inconnue")
    try:
        return [reading(s) for s in get_repository().history(location, limit)]
    except DatabaseUnavailableError:
        raise HTTPException(503, "PostgreSQL indisponible ou migration manquante") from None
