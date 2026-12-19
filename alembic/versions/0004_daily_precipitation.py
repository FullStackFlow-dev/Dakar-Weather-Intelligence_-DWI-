"""Ajouter le cumul de précipitations horaires à la vue Gold."""
from alembic import op

revision = "0004_daily_precipitation"
down_revision = "0003_collection_failures"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE OR REPLACE VIEW dwi.weather_daily_forecast AS
        SELECT m.snapshot_id, m.location_key, l.name AS location_name,
               m.collected_at, (m.valid_at AT TIME ZONE 'UTC')::date AS valid_date,
               count(*) AS hourly_points, avg(m.temperature_c) AS temperature_mean_c,
               min(m.temperature_c) AS temperature_min_c, max(m.temperature_c) AS temperature_max_c,
               avg(m.humidity_pct) AS humidity_mean_pct, max(m.wind_ms) AS wind_max_ms,
               sum(m.precipitation_mm) AS precipitation_sum_mm
        FROM dwi.weather_measurements m
        JOIN dwi.weather_locations l ON l.key = m.location_key
        WHERE m.kind = 'forecast'
        GROUP BY m.snapshot_id, m.location_key, l.name, m.collected_at,
                 (m.valid_at AT TIME ZONE 'UTC')::date
    """)


def downgrade() -> None:
    raise RuntimeError("Retour arrière destructif interdit. Préparer une migration dédiée.")
