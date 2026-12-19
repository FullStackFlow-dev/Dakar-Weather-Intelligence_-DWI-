"""Vérifie le cache et la persistance sans réseau ni base."""
from datetime import datetime, timedelta, timezone

import pytest
from dashboard_fixtures import make_raw

from app.api.persistent_weather import PersistentWeatherSource
from app.database.snapshot_repository import Snapshot


class MemoryRepository:
    def __init__(self):
        self.rows = {}

    def latest(self, key):
        return self.rows.get(key)

    def save(self, key, latitude, longitude, payload):
        row = Snapshot(key, datetime.now(timezone.utc), payload)
        self.rows[key] = row
        return row


class FakeUpstream:
    def __init__(self):
        self.calls = 0

    async def fetch(self, *, force=False):
        self.calls += 1
        return make_raw()


@pytest.mark.asyncio
async def test_snapshot_is_saved_and_reused():
    repository = MemoryRepository()
    source = PersistentWeatherSource(lambda: repository)
    upstream = FakeUpstream()
    source.sources["dakar"] = upstream
    first = await source.snapshot()
    assert repository.latest("dakar") is first
    assert await source.snapshot() is first
    assert await source.snapshot(force=True) is first
    assert upstream.calls == 1


@pytest.mark.asyncio
async def test_stale_snapshot_is_refreshed():
    repository = MemoryRepository()
    repository.rows["dakar"] = Snapshot("dakar", datetime.now(timezone.utc) - timedelta(minutes=11), make_raw())
    source = PersistentWeatherSource(lambda: repository)
    upstream = FakeUpstream()
    source.sources["dakar"] = upstream
    updated = await source.snapshot()
    assert updated is repository.latest("dakar")
    assert upstream.calls == 1
