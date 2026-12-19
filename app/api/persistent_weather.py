"""Collecte météo et lecture des instantanés persistés."""
import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Callable

from app.api.dashboard_service import UpstreamDataError, build_dashboard
from app.api.open_meteo_live import OpenMeteoLiveSource, UpstreamUnavailableError
from app.database.snapshot_repository import DatabaseUnavailableError, Snapshot, get_repository


@dataclass(frozen=True)
class Location:
    key: str
    name: str
    latitude: float
    longitude: float


LOCATIONS = (
    Location("dakar", "Dakar", 14.6937, -17.4441),
    Location("plateau", "Plateau", 14.671, -17.438),
    Location("almadies", "Almadies", 14.744, -17.524),
    Location("yoff", "Yoff", 14.733, -17.483),
    Location("guediawaye", "Guédiawaye", 14.769, -17.412),
    Location("pikine", "Pikine", 14.755, -17.391),
    Location("rufisque", "Rufisque", 14.717, -17.267),
)
LOCATION_BY_KEY = {location.key: location for location in LOCATIONS}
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

    async def snapshot(self, key: str = "dakar", force: bool = False) -> Snapshot:
        location = LOCATION_BY_KEY[key]
        async with self.locks[key]:
            repository = self.repository_factory()
            previous = await asyncio.to_thread(repository.latest, key)
            if previous:
                age = datetime.now(timezone.utc) - previous.collected_at
                limit = MIN_REFRESH_INTERVAL if force else CACHE_DURATION
                if timedelta(0) <= age < limit:
                    return previous
            raw = await self.sources[key].fetch(force=force)
            build_dashboard(raw)
            return await asyncio.to_thread(
                repository.save, key, location.latitude, location.longitude, raw
            )

    async def refresh_all(self, force: bool = False) -> list[Snapshot]:
        semaphore = asyncio.Semaphore(3)

        async def collect(key: str) -> Snapshot:
            async with semaphore:
                return await self.snapshot(key, force)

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

    async def fetch(self) -> dict[str, Any]:
        return (await self.snapshot()).payload
