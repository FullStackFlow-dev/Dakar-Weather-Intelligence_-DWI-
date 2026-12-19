"""Collecte météo et lecture des instantanés persistés."""
import asyncio
import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Any, Callable

from app.api.dashboard_service import UpstreamDataError, build_dashboard
from app.api.open_meteo_live import OpenMeteoLiveSource, UpstreamUnavailableError
import httpx
from sqlalchemy.exc import SQLAlchemyError

from app.database.snapshot_repository import DatabaseUnavailableError, Snapshot, get_repository

logger = logging.getLogger(__name__)


from app.ingestion.locations import LOCATIONS, LOCATION_BY_KEY

CACHE_DURATION = timedelta(minutes=10)
MIN_REFRESH_INTERVAL = timedelta(seconds=30)


class PersistentWeatherSource:
    def __init__(self, repository_factory: Callable = get_repository) -> None:
        self.repository_factory = repository_factory
        self.sources = {
            loc.key: OpenMeteoLiveSource(latitude=loc.latitude, longitude=loc.longitude)
            for loc in LOCATIONS
        }
        self.locks = {loc.key: asyncio.Lock() for loc in LOCATIONS}

    async def snapshot(self, key: str = "dakar", force: bool = False, raw: dict | None = None) -> Snapshot:
        location = LOCATION_BY_KEY[key]
        async with self.locks[key]:
            repository = self.repository_factory()
            previous = await asyncio.to_thread(repository.latest, key)
            if previous:
                age = datetime.now(timezone.utc) - previous.collected_at
                limit = MIN_REFRESH_INTERVAL if force else CACHE_DURATION
                if timedelta(0) <= age < limit:
                    return previous
            try:
                raw = raw if raw is not None else await self.sources[key].fetch(force=force)
                build_dashboard(raw)
            except (UpstreamUnavailableError, UpstreamDataError) as exc:
                cause = exc.__cause__
                status = cause.response.status_code if isinstance(cause, httpx.HTTPStatusError) else None
                logger.warning("Collecte %s en échec, type=%s cause=%s http=%s", key,
                               type(exc).__name__, type(cause).__name__ if cause else None, status)
                if self.repository_factory is get_repository:
                    from app.database.connection import engine
                    from app.etl.weather_pipeline import record_collection_failure
                    try:
                        await asyncio.to_thread(record_collection_failure, engine, key, exc)
                    except SQLAlchemyError:
                        logger.warning("Impossible de tracer l’échec de collecte.")
                raise
            saved = await asyncio.to_thread(
                repository.save, key, location.latitude, location.longitude, raw
            )
            if saved.id is not None:
                from app.database.connection import engine
                from app.etl.weather_pipeline import process_snapshot
                try:
                    await asyncio.to_thread(process_snapshot, engine, saved.id)
                except SQLAlchemyError as exc:
                    raise DatabaseUnavailableError("Traçabilité ETL indisponible") from exc
            return saved

    async def refresh_all(self, force: bool = False) -> list[Snapshot]:
        payloads = {}
        if all(type(self.sources[loc.key]) is OpenMeteoLiveSource for loc in LOCATIONS):
            try:
                rows = await self.sources[LOCATIONS[0].key].fetch_many(
                    [(loc.latitude, loc.longitude) for loc in LOCATIONS]
                )
                payloads = dict(zip((loc.key for loc in LOCATIONS), rows))
            except UpstreamUnavailableError as exc:
                cause = exc.__cause__
                status = cause.response.status_code if isinstance(cause, httpx.HTTPStatusError) else None
                logger.warning("Collecte groupée en échec, cause=%s http=%s",
                               type(cause).__name__ if cause else type(exc).__name__, status)
                if self.repository_factory is get_repository:
                    from app.database.connection import engine
                    from app.etl.weather_pipeline import record_collection_failure
                    for loc in LOCATIONS:
                        try:
                            await asyncio.to_thread(record_collection_failure, engine, loc.key, exc)
                        except SQLAlchemyError:
                            logger.warning("Impossible de tracer l’échec de collecte.")
                raise
        semaphore = asyncio.Semaphore(3)

        async def collect(key: str) -> Snapshot:
            async with semaphore:
                return await self.snapshot(key, force, payloads.get(key))

        results = await asyncio.gather(*(collect(loc.key) for loc in LOCATIONS), return_exceptions=True)
        for result in results:
            if isinstance(result, DatabaseUnavailableError):
                raise result
        snapshots = [result for result in results if isinstance(result, Snapshot)]
        if not snapshots:
            raise UpstreamUnavailableError("Aucune zone disponible")
        # Les erreurs inattendues ne doivent pas être masquées.
        for result in results:
            if isinstance(result, Exception) and not isinstance(result, (UpstreamUnavailableError, UpstreamDataError)):
                raise result
        return snapshots

    async def refresh_feed(self, url: str) -> list[Snapshot]:
        from app.api.weather_feed import fetch_weather_feed

        collected, payloads = await fetch_weather_feed(url)
        repository = self.repository_factory()
        results = []
        for loc in LOCATIONS:
            previous = await asyncio.to_thread(repository.latest, loc.key)
            if previous and previous.collected_at >= collected:
                results.append(previous)
                continue
            results.append(await self.snapshot(loc.key, force=True, raw=payloads[loc.key]))
        return results

    async def fetch(self) -> dict[str, Any]:
        if os.getenv("DWI_PUBLIC_READ_ONLY", "false").lower() == "true":
            snapshot = await asyncio.to_thread(lambda: self.repository_factory().latest("dakar"))
            if snapshot is None:
                raise DatabaseUnavailableError("Aucune collecte disponible")
            return snapshot.payload
        return (await self.snapshot()).payload
