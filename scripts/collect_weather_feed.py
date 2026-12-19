"""Publier un instantané Open-Meteo public pour le déploiement de démonstration."""
import asyncio
import json
import os
from datetime import datetime, timezone
from pathlib import Path

from app.api.open_meteo_live import OpenMeteoLiveSource
from app.ingestion.locations import LOCATIONS


async def main() -> None:
    source = OpenMeteoLiveSource()
    rows = await source.fetch_many([(loc.latitude, loc.longitude) for loc in LOCATIONS])
    if any(not isinstance(row.get("current"), dict) or not isinstance(row.get("hourly"), dict)
           or not isinstance(row.get("daily"), dict) for row in rows):
        raise ValueError("Réponse météo incomplète")
    feed = {
        "collectedAt": datetime.now(timezone.utc).isoformat(),
        "locations": {loc.key: row for loc, row in zip(LOCATIONS, rows)},
    }
    directory = Path(os.getenv("DWI_FEED_DIR", "public-weather"))
    directory.mkdir(exist_ok=True)
    (directory / "weather.json").write_text(json.dumps(feed, ensure_ascii=False), encoding="utf-8")
    print(f"Flux météo prêt pour {len(rows)} zones.")


if __name__ == "__main__":
    asyncio.run(main())