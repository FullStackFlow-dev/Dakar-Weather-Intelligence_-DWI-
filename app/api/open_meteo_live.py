"""Source Open-Meteo avec délais, cache et collecte groupée."""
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
        self._retry_not_before = 0.0

    async def _request(self, params: dict) -> Any:
        if time.monotonic() < self._retry_not_before:
            raise UpstreamUnavailableError("Délai de reprise Open-Meteo en cours")
        try:
            async with httpx.AsyncClient(timeout=self._timeout, transport=self._transport) as client:
                response = await client.get(BASE_URL, params=params)
                if response.status_code == 429:
                    delay = response.headers.get("Retry-After", "")
                    seconds = int(delay) if delay.isdigit() else 900
                    self._retry_not_before = time.monotonic() + max(seconds, 60)
                response.raise_for_status()
                return response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise UpstreamUnavailableError("Open-Meteo est injoignable ou a renvoyé une erreur") from exc

    async def fetch(self, *, force: bool = False) -> dict[str, Any]:
        now = time.monotonic()
        if not force and self._cache and now - self._cache[0] < self._ttl:
            return self._cache[1]
        data = await self._request(self._params)
        if not isinstance(data, dict):
            raise UpstreamUnavailableError("Réponse Open-Meteo inattendue")
        self._cache = (now, data)
        return data

    async def fetch_many(self, coordinates: list[tuple[float, float]]) -> list[dict[str, Any]]:
        if not coordinates:
            return []
        if len(coordinates) == 1:
            latitude, longitude = coordinates[0]
            data = await self._request({**self._params, "latitude": latitude, "longitude": longitude})
            if not isinstance(data, dict):
                raise UpstreamUnavailableError("Réponse Open-Meteo inattendue")
            return [data]
        params = {**self._params,
                  "latitude": ",".join(str(lat) for lat, _ in coordinates),
                  "longitude": ",".join(str(lon) for _, lon in coordinates)}
        data = await self._request(params)
        if not isinstance(data, list) or len(data) != len(coordinates):
            raise UpstreamUnavailableError("Réponse multi-zones Open-Meteo inattendue")
        indexed = {}
        for position, item in enumerate(data):
            if not isinstance(item, dict):
                raise UpstreamUnavailableError("Zone Open-Meteo invalide")
            index = item.get("location_id", position)
            if not isinstance(index, int) or index in indexed or not 0 <= index < len(coordinates):
                raise UpstreamUnavailableError("Identifiant de zone Open-Meteo invalide")
            indexed[index] = item
        return [indexed[index] for index in range(len(coordinates))]