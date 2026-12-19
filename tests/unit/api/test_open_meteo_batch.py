import httpx
import pytest
from dashboard_fixtures import make_raw

from app.api.open_meteo_live import OpenMeteoLiveSource, UpstreamUnavailableError
from app.api.persistent_weather import PersistentWeatherSource
from app.ingestion.locations import LOCATIONS
from test_persistent_weather import MemoryRepository


@pytest.mark.asyncio
async def test_batch_collects_all_locations_in_one_request():
    requests = []

    def respond(request):
        requests.append(request)
        return httpx.Response(200, json=[{**make_raw(), "location_id": i} for i in range(len(LOCATIONS))])

    repository = MemoryRepository()
    source = PersistentWeatherSource(lambda: repository)
    source.sources["dakar"] = OpenMeteoLiveSource(transport=httpx.MockTransport(respond))
    rows = await source.refresh_all(force=True)
    assert len(requests) == 1
    assert len(rows) == len(LOCATIONS)
    assert set(repository.rows) == {loc.key for loc in LOCATIONS}


@pytest.mark.asyncio
async def test_rate_limit_delays_subsequent_requests():
    requests = []

    def respond(request):
        requests.append(request)
        return httpx.Response(429, headers={"Retry-After": "120"})

    source = OpenMeteoLiveSource(transport=httpx.MockTransport(respond))
    with pytest.raises(UpstreamUnavailableError):
        await source.fetch_many([(1, 2), (3, 4)])
    with pytest.raises(UpstreamUnavailableError):
        await source.fetch_many([(1, 2), (3, 4)])
    assert len(requests) == 1