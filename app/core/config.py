"""Configuration de l'application et construction de l'URL PostgreSQL."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Paramètres lus depuis l'environnement et le fichier ``.env``."""

    # Identité et mode d'exécution de l'application.
    APP_NAME: str = "Dakar Weather Intelligence"
    APP_ENV: str = "development"
    APP_DEBUG: bool = True

    # Paramètres de connexion; le mot de passe doit être fourni par l'environnement.
    DB_HOST: str = "localhost"
    DB_PORT: int = 5432
    DB_NAME: str = "dakar_weather"
    DB_USER: str = "weather_admin"
    DB_PASSWORD: str

    # Pydantic charge .env depuis le dossier de lancement et ignore les clés supplémentaires.
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def database_url(self) -> str:
        """Construit l'URL de connexion au format attendu par SQLAlchemy."""
        # Import local pour garder la dépendance SQLAlchemy hors du chargement des seuls paramètres.
        from sqlalchemy import URL

        # URL.create gère correctement les caractères spéciaux dans les identifiants.
        return URL.create(
            drivername="postgresql+pg8000",
            username=self.DB_USER,
            password=self.DB_PASSWORD,
            host=self.DB_HOST,
            port=self.DB_PORT,
            database=self.DB_NAME,
        ).render_as_string(hide_password=False)


# Instance partagée utilisée par les modules qui ont besoin de la configuration.
settings = Settings()
