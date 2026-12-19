"""Point d'entrée de l'API DWI."""
import asyncio
import logging
import os
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI

from app.api.dashboard_service import UpstreamDataError
from app.api.open_meteo_live import UpstreamUnavailableError
from app.api.routes.dashboard import router as dashboard_router
from app.api.routes.operations import get_persistent_source, router as operations_router
from app.database.snapshot_repository import DatabaseUnavailableError

logger = logging.getLogger(__name__)


async def collect_periodically() -> None:
    while True:
        try:
            await get_persistent_source().refresh_all(force=True)
        except (DatabaseUnavailableError, UpstreamUnavailableError, UpstreamDataError):
            logger.warning("Collecte indisponible. Vérifier PostgreSQL, la migration et Open-Meteo.")
        await asyncio.sleep(600)


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = None
    if os.getenv("DWI_INGEST_ENABLED", "true").lower() == "true":
        task = asyncio.create_task(collect_periodically())
    yield
    if task:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(title="Dakar Weather Intelligence API", version="0.2.0", lifespan=lifespan)
app.include_router(dashboard_router)
app.include_router(operations_router)


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok"}
