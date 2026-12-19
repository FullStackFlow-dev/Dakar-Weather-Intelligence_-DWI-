"""Point d'entrée de l'API DWI."""
import asyncio
import logging
import os
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.api.dashboard_service import UpstreamDataError
from app.api.open_meteo_live import UpstreamUnavailableError
from app.api.routes.analytics import router as analytics_router
from app.api.routes.dashboard import router as dashboard_router
from app.api.routes.operations import get_persistent_source, router as operations_router
from app.database.snapshot_repository import DatabaseUnavailableError

logger = logging.getLogger(__name__)


async def collect_periodically() -> None:
    while True:
        try:
            feed_url = os.getenv("DWI_WEATHER_FEED_URL")
            if feed_url:
                await get_persistent_source().refresh_feed(feed_url)
            else:
                await get_persistent_source().refresh_all(force=True)
        except (DatabaseUnavailableError, UpstreamUnavailableError, UpstreamDataError):
            logger.warning("Collecte indisponible. Vérifier PostgreSQL, la migration et Open-Meteo.")
        except Exception as exc:
            logger.error("Erreur de collecte inattendue : %s", type(exc).__name__)
        try:
            from app.database.connection import engine
            from app.etl.weather_pipeline import backfill
            _, failures = await asyncio.to_thread(backfill, engine)
            if failures:
                logger.warning("Certains instantanés ETL restent en échec.")
        except (DatabaseUnavailableError, SQLAlchemyError):
            logger.warning("Reprise ETL indisponible.")
        except Exception as exc:
            logger.error("Erreur de reprise ETL : %s", type(exc).__name__)
        await asyncio.sleep(600)


def collector_enabled() -> bool:
    embedded = os.getenv("DWI_EMBEDDED_COLLECTOR", "false").lower() == "true"
    local = (os.getenv("DWI_PUBLIC_READ_ONLY", "false").lower() != "true"
             and os.getenv("DWI_INGEST_ENABLED", "true").lower() == "true")
    return embedded or local

@asynccontextmanager
async def lifespan(app: FastAPI):
    task = None
    if collector_enabled():
        task = asyncio.create_task(collect_periodically())
    yield
    if task:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


PUBLIC_READ_ONLY = os.getenv("DWI_PUBLIC_READ_ONLY", "false").lower() == "true"
app = FastAPI(title="Dakar Weather Intelligence API", version="0.2.0", lifespan=lifespan,
              docs_url=None if PUBLIC_READ_ONLY else "/docs",
              redoc_url=None if PUBLIC_READ_ONLY else "/redoc",
              openapi_url=None if PUBLIC_READ_ONLY else "/openapi.json")


@app.middleware("http")
async def restrict_public_routes(request: Request, call_next):
    allowed = {"/health", "/system/status", "/dashboard", "/locations", "/history", "/analytics/daily"}
    if PUBLIC_READ_ONLY and (request.method != "GET" or request.url.path not in allowed):
        return JSONResponse({"detail": "API publique en lecture seule"}, status_code=403)
    return await call_next(request)

app.include_router(analytics_router)
app.include_router(dashboard_router)
app.include_router(operations_router)


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok"}
