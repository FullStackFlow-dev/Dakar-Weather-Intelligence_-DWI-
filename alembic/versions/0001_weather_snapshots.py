"""Créer le stockage des instantanés météo."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0001_weather_snapshots"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "weather_snapshots",
        sa.Column("id", sa.BigInteger(), sa.Identity(), primary_key=True),
        sa.Column("location_key", sa.String(40), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("collected_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("payload", postgresql.JSONB(), nullable=False),
        schema="dwi",
    )
    op.create_index("ix_weather_snapshots_location_key", "weather_snapshots", ["location_key"], schema="dwi")
    op.create_index("ix_weather_snapshots_collected_at", "weather_snapshots", ["collected_at"], schema="dwi")


def downgrade() -> None:
    raise RuntimeError("Retour arrière destructif interdit. Préparer une migration dédiée.")
