from datetime import datetime, timedelta, timezone

import httpx
import pytest

from app.api.open_meteo_live import UpstreamUnavailableError
from app.api.weather_feed import fetch_weather_feed
from app.ingestion.locations import LOCATIONS


def make_feed(age=timedelta()):
    return {
        "collectedAt": (datetime.now(timezone.utc) - age).isoformat(),
        "locations": {loc.key: {"current": {}} for loc in LOCATIONS},
    }


@pytest.mark.asyncio
async def test_public_feed_is_validated():
    transport = httpx.MockTransport(lambda request: httpx.Response(200, json=make_feed()))
    collected, locations = await fetch_weather_feed("https://example.com/weather.json", transport)
    assert collected.tzinfo is not None
    assert len(locations) == len(LOCATIONS)


@pytest.mark.asyncio
async def test_stale_public_feed_is_rejected():
    transport = httpx.MockTransport(lambda request: httpx.Response(200, json=make_feed(timedelta(hours=3))))
    with pytest.raises(UpstreamUnavailableError):
        await fetch_weather_feed("https://example.com/weather.json", transport)


@pytest.mark.asyncio
async def test_incomplete_public_feed_is_rejected():
    feed = make_feed()
    feed["locations"].pop(LOCATIONS[0].key)
    transport = httpx.MockTransport(lambda request: httpx.Response(200, json=feed))
    with pytest.raises(UpstreamUnavailableError):
        await fetch_weather_feed("https://example.com/weather.json", transport)