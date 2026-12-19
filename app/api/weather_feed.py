"""Lecture d’un flux météo public configuré par l’exploitant."""
import json
from datetime import datetime, timedelta, timezone

import httpx

from app.api.open_meteo_live import UpstreamUnavailableError
from app.ingestion.locations import LOCATIONS


async def fetch_weather_feed(url: str, transport: httpx.AsyncBaseTransport | None = None) -> tuple[datetime, dict]:
    try:
        async with httpx.AsyncClient(timeout=20, transport=transport, follow_redirects=False) as client:
            async with client.stream("GET", url) as response:
                response.raise_for_status()
                body = bytearray()
                async for chunk in response.aiter_bytes():
                    body.extend(chunk)
                    if len(body) > 4_000_000:
                        raise ValueError("Flux météo trop volumineux")
        feed = json.loads(body)
        collected = datetime.fromisoformat(feed["collectedAt"])
        if collected.tzinfo is None:
            raise ValueError("Horodatage sans fuseau")
        collected = collected.astimezone(timezone.utc)
        now = datetime.now(timezone.utc)
        if not now - timedelta(hours=2) <= collected <= now + timedelta(minutes=2):
            raise ValueError("Flux météo périmé ou daté dans le futur")
        locations = feed["locations"]
        if not isinstance(locations, dict) or set(locations) != {loc.key for loc in LOCATIONS}:
            raise ValueError("Zones du flux météo invalides")
        if any(not isinstance(row, dict) for row in locations.values()):
            raise ValueError("Mesures du flux météo invalides")
        return collected, locations
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
        raise UpstreamUnavailableError("Flux météo public indisponible ou invalide") from exc