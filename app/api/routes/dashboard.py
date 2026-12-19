"""GET /dashboard : données du tableau de bord de l'interface web."""

from __future__ import annotations

from functools import lru_cache

from fastapi import APIRouter, Depends, HTTPException

from app.api.dashboard_schema import DashboardPayload
from app.api.dashboard_service import UpstreamDataError, build_dashboard
from app.api.open_meteo_live import OpenMeteoLiveSource, UpstreamUnavailableError, WeatherSource

router = APIRouter(tags=["dashboard"])


@lru_cache(maxsize=1)
def get_weather_source() -> WeatherSource:
    """Une seule instance, pour conserver le cache. Remplaçable dans les tests."""
    return OpenMeteoLiveSource()


@router.get("/dashboard", response_model=DashboardPayload)
async def get_dashboard(source: WeatherSource = Depends(get_weather_source)) -> DashboardPayload:
    try:
        raw = await source.fetch()
    except UpstreamUnavailableError:
        raise HTTPException(status_code=502, detail="Source météo indisponible") from None
    try:
        return build_dashboard(raw)
    except UpstreamDataError:
        raise HTTPException(status_code=502, detail="Données météo incomplètes") from None
