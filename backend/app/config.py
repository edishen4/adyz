from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # По умолчанию SQLite, чтобы backend поднимался без Docker.
    # Для PostgreSQL: DATABASE_URL=postgresql+psycopg2://adyz:adyz@localhost:5432/adyz
    DATABASE_URL: str = "sqlite:///./adyz.db"
    SECRET_KEY: str = "adyz-development-secret-key-change-in-production-2026"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000"
    SEED_TRAINER_PASSWORD: str = "adyz2026"
    SEED_CLIENT_PASSWORD: str = "adyz2026"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()

# Render/SQLite compatibility: Render gives `postgres://...`, SQLAlchemy needs the driver.
if settings.DATABASE_URL.startswith(("postgres://", "postgresql://")):
    settings.DATABASE_URL = settings.DATABASE_URL.replace(
        "postgres://", "postgresql+psycopg2://", 1
    ).replace(
        "postgresql://", "postgresql+psycopg2://", 1
    )
