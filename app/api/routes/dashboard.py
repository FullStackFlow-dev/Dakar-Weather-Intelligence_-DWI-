"""GET /dashboard : données persistées du tableau de bord."""
from fastapi import APIRouter, Depends, HTTPException

from app.api.dashboard_schema import DashboardPayload
from app.api.dashboard_service import UpstreamDataError, build_dashboard
from app.api.open_meteo_live import UpstreamUnavailableError, WeatherSource
from app.api.routes.operations import get_persistent_source
from app.database.snapshot_repository import DatabaseUnavailableError

router = APIRouter(tags=["dashboard"])


def get_weather_source() -> WeatherSource:
    return get_persistent_source()


@router.get("/dashboard", response_model=DashboardPayload)
async def get_dashboard(source: WeatherSource = Depends(get_weather_source)) -> DashboardPayload:
    try:
        raw = await source.fetch()
        return build_dashboard(raw)
    except DatabaseUnavailableError:
        raise HTTPException(503, "PostgreSQL indisponible ou migration manquante") from None
    except UpstreamUnavailableError:
        raise HTTPException(502, "Source météo indisponible") from None
    except UpstreamDataError:
        raise HTTPException(502, "Données météo incomplètes") from None
