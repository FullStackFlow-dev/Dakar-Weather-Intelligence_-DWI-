"""Migrations du schéma DWI à partir de la connexion configurée."""
from alembic import context
from sqlalchemy.schema import CreateSchema

from app.database.connection import engine
from app.database.models.weather import WeatherBase

metadata = WeatherBase.metadata

if context.is_offline_mode():
    raise RuntimeError("La migration DWI nécessite une connexion PostgreSQL.")
else:
    with engine.begin() as connection:
        connection.execute(CreateSchema("dwi", if_not_exists=True))
        context.configure(connection=connection, target_metadata=metadata, version_table_schema="dwi")
        with context.begin_transaction():
            context.run_migrations()
