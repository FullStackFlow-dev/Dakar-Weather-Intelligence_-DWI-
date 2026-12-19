"""Source Open-Meteo avec délais et cache en mémoire."""

from __future__ import annotations

import time
from typing import Any, Optional, Protocol

import httpx

DAKAR_LATITUDE = 14.6937
DAKAR_LONGITUDE = -17.4441
BASE_URL = "https://api.open-meteo.com/v1/forecast"


class UpstreamUnavailableError(Exception):
    """Open-Meteo injoignable, lent ou en erreur."""


class WeatherSource(Protocol):
    async def fetch(self, *, force: bool = False) -> dict[str, Any]: ...


class OpenMeteoLiveSource:
    def __init__(
        self,
        latitude: float = DAKAR_LATITUDE,
        longitude: float = DAKAR_LONGITUDE,
        ttl_seconds: float = 600.0,
        timeout_seconds: float = 10.0,
        transport: Optional[httpx.AsyncBaseTransport] = None,
    ) -> None:
        self._params = {
            "latitude": latitude,
            "longitude": longitude,
            "current": "temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,surface_pressure,weather_code,precipitation",
            "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,surface_pressure,precipitation",
            "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum",
            "past_days": 7,
            "forecast_days": 7,
            "wind_speed_unit": "kmh",
            "timezone": "Africa/Dakar",
        }
        self._ttl = ttl_seconds
        self._timeout = timeout_seconds
        self._transport = transport
        self._cache: Optional[tuple[float, dict[str, Any]]] = None

    async def fetch(self, *, force: bool = False) -> dict[str, Any]:
        now = time.monotonic()
        if not force and self._cache and now - self._cache[0] < self._ttl:
            return self._cache[1]
        try:
            async with httpx.AsyncClient(timeout=self._timeout, transport=self._transport) as client:
                response = await client.get(BASE_URL, params=self._params)
                response.raise_for_status()
                data = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise UpstreamUnavailableError("Open-Meteo est injoignable ou a renvoyé une erreur") from exc
        if not isinstance(data, dict):
            raise UpstreamUnavailableError("Réponse Open-Meteo inattendue")
        self._cache = (now, data)
        return data
