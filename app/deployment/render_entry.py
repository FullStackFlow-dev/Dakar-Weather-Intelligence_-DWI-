"""Entrées Render. La connexion privée est fournie par DATABASE_URL."""
import asyncio
import os
import sys
from urllib.parse import unquote, urlsplit


def configure_database() -> None:
    url = urlsplit(os.environ["DATABASE_URL"])
    if url.scheme not in ("postgres", "postgresql") or not all((url.hostname, url.username, url.password, url.path)):
        raise ValueError("DATABASE_URL PostgreSQL invalide")
    os.environ.update(DB_HOST=url.hostname, DB_PORT=str(url.port or 5432),
                      DB_NAME=unquote(url.path.lstrip("/")), DB_USER=unquote(url.username),
                      DB_PASSWORD=unquote(url.password), APP_DEBUG="false")


async def collect() -> int:
    from app.api.routes.operations import get_persistent_source
    from app.database.connection import engine
    from app.etl.weather_pipeline import backfill
    from app.ingestion.locations import LOCATIONS

    snapshots = await get_persistent_source().refresh_all(force=True)
    _, failures = await asyncio.to_thread(backfill, engine)
    print(f"Collecte météo : {len(snapshots)} zones, {failures} échecs ETL en attente.")
    return 0 if len(snapshots) == len(LOCATIONS) and not failures else 1


def main() -> int:
    configure_database()
    command = sys.argv[1] if len(sys.argv) > 1 else ""
    if command == "collect":
        return asyncio.run(collect())
    if command == "migrate":
        from alembic import command as alembic
        from alembic.config import Config
        alembic.upgrade(Config("alembic.ini"), "head")
        return 0
    if command == "api":
        import uvicorn
        uvicorn.run("app.main:app", host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
        return 0
    raise SystemExit("Commande attendue : api, migrate ou collect")


if __name__ == "__main__":
    raise SystemExit(main())
