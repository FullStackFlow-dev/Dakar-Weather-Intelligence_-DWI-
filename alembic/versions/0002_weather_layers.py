"""Créer les tables Silver et audit ainsi que la vue Gold."""
from alembic import op
import sqlalchemy as sa

revision = "0002_weather_layers"
down_revision = "0001_weather_snapshots"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table("weather_locations",
        sa.Column("key", sa.String(40), primary_key=True),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False), schema="dwi")
    op.create_table("weather_measurements",
        sa.Column("id", sa.BigInteger(), sa.Identity(), primary_key=True),
        sa.Column("snapshot_id", sa.BigInteger(), sa.ForeignKey("dwi.weather_snapshots.id"), nullable=False),
        sa.Column("location_key", sa.String(40), sa.ForeignKey("dwi.weather_locations.key"), nullable=False),
        sa.Column("kind", sa.String(16), nullable=False),
        sa.Column("collected_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("valid_at", sa.DateTime(timezone=True), nullable=False),
        *(sa.Column(name, sa.Float()) for name in (
            "temperature_c", "humidity_pct", "wind_ms", "wind_direction_deg",
            "pressure_hpa", "precipitation_mm")),
        sa.UniqueConstraint("snapshot_id", "kind", "valid_at", name="uq_weather_measurement_time"),
        schema="dwi")
    for column in ("snapshot_id", "location_key", "valid_at"):
        op.create_index("ix_weather_measurements_" + column, "weather_measurements", [column], schema="dwi")
    op.create_table("etl_runs",
        sa.Column("id", sa.BigInteger(), sa.Identity(), primary_key=True),
        sa.Column("snapshot_id", sa.BigInteger(), sa.ForeignKey("dwi.weather_snapshots.id"), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True)),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("rows_loaded", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rows_rejected", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("error", sa.String(500)), schema="dwi")
    op.create_index("ix_etl_runs_snapshot_id", "etl_runs", ["snapshot_id"], schema="dwi")
    op.execute("""
        CREATE VIEW dwi.weather_daily_forecast AS
        SELECT m.snapshot_id, m.location_key, l.name AS location_name,
               m.collected_at, (m.valid_at AT TIME ZONE 'UTC')::date AS valid_date,
               count(*) AS hourly_points, avg(m.temperature_c) AS temperature_mean_c,
               min(m.temperature_c) AS temperature_min_c, max(m.temperature_c) AS temperature_max_c,
               avg(m.humidity_pct) AS humidity_mean_pct, max(m.wind_ms) AS wind_max_ms
        FROM dwi.weather_measurements m
        JOIN dwi.weather_locations l ON l.key = m.location_key
        WHERE m.kind = 'forecast'
        GROUP BY m.snapshot_id, m.location_key, l.name, m.collected_at,
                 (m.valid_at AT TIME ZONE 'UTC')::date
    """)


def downgrade() -> None:
    raise RuntimeError("Retour arrière destructif interdit. Préparer une migration dédiée.")
