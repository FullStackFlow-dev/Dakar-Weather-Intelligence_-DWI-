
"""Initialise le moteur SQLAlchemy et fournit les sessions de base de données."""

import os
import ssl

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from app.core.config import settings


# Un moteur unique conserve un pool de connexions réutilisable par l'application.
engine = create_engine(
    settings.database_url,
    connect_args={"ssl_context": ssl.create_default_context()} if os.getenv("DWI_DB_TLS", "false").lower() == "true" else {},
    pool_pre_ping=True,
    echo=settings.APP_DEBUG,
)

# Fabrique une session par unité de travail; les changements sont validés explicitement.
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
)


class Base(DeclarativeBase):
    """Classe de base commune aux modèles ORM déclaratifs."""

    pass


def check_database_connection() -> bool:
    """Teste l'accès à la base avec une requête minimale, puis ferme la connexion."""
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return True


def get_db():
    """Fournit une session aux consommateurs et la ferme même en cas d'erreur."""
    db = SessionLocal()
    try:
        # Le consommateur utilise la session pendant la durée de ce générateur.
        yield db
    finally:
        # Garantir la libération des ressources après succès comme après exception.
        db.close()
