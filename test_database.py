"""Vérification manuelle de la connexion PostgreSQL configurée pour DWI."""

"""Vérification manuelle de la connexion PostgreSQL configurée pour DWI."""

from sqlalchemy import text

from app.database.connection import engine


def test_postgresql_connection():
    """Exécute une requête de diagnostic et affiche la version du serveur."""
    with engine.connect() as connection:
        # Une requête de lecture confirme que la connexion et l'exécution SQL fonctionnent.
        result = connection.execute(text("SELECT version()"))
        version = result.scalar_one()

        print("Connexion PostgreSQL réussie.")
        print(version)


if __name__ == "__main__":
    # Permet aussi de lancer ce diagnostic directement avec ``python test_database.py``.
    test_postgresql_connection()
