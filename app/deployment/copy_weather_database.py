"""Copier l’historique Render vers Supabase sans modifier la source."""
import os
import ssl

from sqlalchemy import MetaData, Table, create_engine, insert, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.engine import make_url


def database_engine(url: str, tls: bool):
    parsed = make_url(url).set(drivername="postgresql+pg8000", query={})
    options = {"ssl_context": ssl.create_default_context()} if tls else {}
    return create_engine(parsed, connect_args=options, pool_pre_ping=True)


def copy_history(source, target) -> int:
    names = ("weather_locations", "weather_snapshots", "weather_measurements", "etl_runs")
    source_meta, target_meta = MetaData(), MetaData()
    src = {name: Table(name, source_meta, schema="dwi", autoload_with=source) for name in names}
    dst = {name: Table(name, target_meta, schema="dwi", autoload_with=target) for name in names}
    copied = 0
    with source.connect() as reader:
        locations = reader.execute(select(src["weather_locations"])).mappings().all()
        with target.begin() as writer:
            if locations:
                writer.execute(pg_insert(dst["weather_locations"]).on_conflict_do_nothing(), [dict(r) for r in locations])
        snapshots = src["weather_snapshots"]
        rows = reader.execution_options(stream_results=True).execute(select(snapshots).order_by(snapshots.c.id)).mappings()
        for row in rows:
            with target.begin() as writer:
                destination = dst["weather_snapshots"]
                existing = writer.execute(select(destination.c.id).where(
                    destination.c.location_key == row["location_key"],
                    destination.c.collected_at == row["collected_at"],
                )).first()
                if existing:
                    continue
                values = dict(row)
                old_id = values.pop("id")
                new_id = writer.execute(insert(destination).values(**values).returning(destination.c.id)).scalar_one()
                for name in ("weather_measurements", "etl_runs"):
                    table = src[name]
                    children = reader.execute(select(table).where(table.c.snapshot_id == old_id)).mappings().all()
                    records = []
                    for child in children:
                        record = dict(child)
                        record.pop("id")
                        record["snapshot_id"] = new_id
                        records.append(record)
                    if records:
                        writer.execute(insert(dst[name]), records)
                copied += 1
        runs = src["etl_runs"]
        orphans = reader.execute(select(runs).where(runs.c.snapshot_id.is_(None))).mappings()
        dest_runs = dst["etl_runs"]
        for row in orphans:
            values = dict(row)
            values.pop("id")
            with target.begin() as writer:
                exists = writer.execute(select(dest_runs.c.id).where(
                    dest_runs.c.snapshot_id.is_(None),
                    dest_runs.c.location_key == values["location_key"],
                    dest_runs.c.started_at == values["started_at"],
                    dest_runs.c.status == values["status"],
                )).first()
                if not exists:
                    writer.execute(insert(dest_runs).values(**values))
    return copied


def main() -> int:
    target_url = os.getenv("DWI_TARGET_DATABASE_URL")
    if not target_url:
        print("Copie PostgreSQL non demandée.")
        return 0
    source = target = None
    try:
        source = database_engine(os.environ["DATABASE_URL"], os.getenv("DWI_DB_TLS", "false").lower() == "true")
        target = database_engine(target_url, True)
        count = copy_history(source, target)
        print(f"Copie PostgreSQL terminée, {count} nouveaux instantanés.")
        return 0
    except Exception as exc:
        print(f"Copie PostgreSQL interrompue, type {type(exc).__name__}. La source est conservée.")
        return 1
    finally:
        if source:
            source.dispose()
        if target:
            target.dispose()


if __name__ == "__main__":
    raise SystemExit(main())
