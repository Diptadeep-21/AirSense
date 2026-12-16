from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    AIR_ENV: str = "development"
    AIR_DEMO_MODE: bool = False
    AIR_SECRET_KEY: str = "airsense-india-dev-secret-change-in-production-32chars"
    AIR_ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    AIR_REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    DATABASE_URL: str = "postgresql+psycopg://airsense:airsense@localhost:5432/airsense"
    SYNC_DATABASE_URL: str = "postgresql+psycopg://airsense:airsense@localhost:5432/airsense"
    REDIS_URL: str = "redis://localhost:6379/0"

    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    OPENAQ_API_KEY: str = ""
    NASA_FIRMS_MAP_KEY: str = ""
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.0-flash"

    ARTIFACT_DIR: str = "/app/artifacts"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
