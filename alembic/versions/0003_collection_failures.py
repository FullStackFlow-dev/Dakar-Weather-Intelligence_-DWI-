"""Tracer aussi les échecs de collecte sans instantané."""
from alembic import op
import sqlalchemy as sa

revision = "0003_collection_failures"
down_revision = "0002_weather_layers"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("etl_runs", sa.Column("location_key", sa.String(40)), schema="dwi")
    op.execute("""
        UPDATE dwi.etl_runs r SET location_key = s.location_key
        FROM dwi.weather_snapshots s WHERE r.snapshot_id = s.id
    """)
    op.alter_column("etl_runs", "location_key", nullable=False, schema="dwi")
    op.alter_column("etl_runs", "snapshot_id", nullable=True, schema="dwi")


def downgrade() -> None:
    raise RuntimeError("Retour arrière destructif interdit. Préparer une migration dédiée.")
