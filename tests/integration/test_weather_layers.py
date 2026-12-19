"""Vérifications en lecture seule sur PostgreSQL migré, activées explicitement."""
import os

import pytest
from sqlalchemy import text

pytestmark = pytest.mark.skipif(
    os.getenv("DWI_INTEGRATION_TESTS") != "true",
    reason="Définir DWI_INTEGRATION_TESTS=true sur une base DWI migrée",
)


def test_weather_layers_are_consistent():
    from app.database.connection import engine

    with engine.connect() as connection:
        assert connection.execute(text("SELECT version_num FROM dwi.alembic_version")).scalar_one() == "0004_daily_precipitation"
        assert connection.execute(text("SELECT count(*) FROM dwi.weather_locations")).scalar_one() > 0
        assert connection.execute(text("SELECT count(*) FROM dwi.weather_measurements WHERE kind = 'forecast'")).scalar_one() > 0
        assert connection.execute(text("""
            SELECT count(*) FROM dwi.weather_measurements
            WHERE valid_at IS NULL OR collected_at IS NULL
               OR (kind = 'forecast' AND valid_at <= collected_at)
        """)).scalar_one() == 0
        assert connection.execute(text("SELECT count(*) FROM dwi.weather_daily_forecast")).scalar_one() > 0
        assert connection.execute(text("SELECT count(*) FROM dwi.etl_runs WHERE status IN ('success', 'partial')")).scalar_one() > 0


def test_gold_api_reads_postgresql():
    from app.api.routes.analytics import daily_forecast
    rows = daily_forecast("dakar", 14)
    assert rows
    assert all(row.location_key == "dakar" and row.hourly_points > 0 for row in rows)
