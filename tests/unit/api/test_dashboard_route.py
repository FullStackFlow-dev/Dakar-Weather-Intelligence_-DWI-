import httpx
import pytest
from dashboard_fixtures import make_raw
from fastapi.testclient import TestClient

from app.api.open_meteo_live import OpenMeteoLiveSource, UpstreamUnavailableError
from app.api.routes.dashboard import get_weather_source
from app.main import app


class FakeSource:
    def __init__(self, raw=None, error=None):
        self.raw, self.error = raw, error

    async def fetch(self):
        if self.error:
            raise self.error
        return self.raw


@pytest.fixture
def client():
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_dashboard_ok(client):
    app.dependency_overrides[get_weather_source] = lambda: FakeSource(make_raw())
    r = client.get("/dashboard")
    assert r.status_code == 200
    body = r.json()
    assert body["current"]["temperatureC"] == 28.4 and len(body["forecast"]) == 7
    assert "isDemo" not in body  # ajouté par l'interface, jamais par l'API


def test_dashboard_upstream_down_is_502_not_fake_data(client):
    app.dependency_overrides[get_weather_source] = lambda: FakeSource(error=UpstreamUnavailableError("x"))
    r = client.get("/dashboard")
    assert r.status_code == 502 and r.json()["detail"] == "Source météo indisponible"


def test_dashboard_incomplete_data_is_502(client):
    raw = make_raw()
    del raw["daily"]
    app.dependency_overrides[get_weather_source] = lambda: FakeSource(raw)
    assert client.get("/dashboard").status_code == 502


@pytest.mark.asyncio
async def test_live_source_calls_open_meteo_with_expected_params_and_caches():
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(200, json=make_raw())

    src = OpenMeteoLiveSource(transport=httpx.MockTransport(handler))
    first = await src.fetch()
    await src.fetch()
    assert len(calls) == 1  # 2e appel servi par le cache
    q = calls[0].url.params
    assert calls[0].url.host == "api.open-meteo.com" and q["timezone"] == "Africa/Dakar"
    assert q["past_days"] == "7" and q["wind_speed_unit"] == "kmh"
    assert "surface_pressure" in q["current"] and "precipitation_sum" in q["daily"]
    assert "current" in first


@pytest.mark.asyncio
@pytest.mark.parametrize("status", [500, 429])
async def test_live_source_http_error_becomes_unavailable(status):
    src = OpenMeteoLiveSource(transport=httpx.MockTransport(lambda r: httpx.Response(status)))
    with pytest.raises(UpstreamUnavailableError):
        await src.fetch()


@pytest.mark.asyncio
async def test_live_source_network_error_becomes_unavailable():
    def boom(request):
        raise httpx.ConnectError("down")

    src = OpenMeteoLiveSource(transport=httpx.MockTransport(boom))
    with pytest.raises(UpstreamUnavailableError):
        await src.fetch()
