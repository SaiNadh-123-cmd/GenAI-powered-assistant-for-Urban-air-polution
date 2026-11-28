"""Application configuration loaded cleanly from environment variables."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central configuration for the VayuMitra FastAPI backend."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "VayuMitra — Urban Smog & Clean-Air Action Assistant"
    app_version: str = "1.0.0"

    # Gemini GenAI settings (server-side only, never exposed to frontend)
    gemini_api_key: str = Field(default="", repr=False)
    gemini_model: str = "gemini-3.8-flash"
    max_output_tokens: int = 1800

    # Security & CORS
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    ai_rate_limit_per_minute: int = 20

    # Networking & Caching
    http_timeout_seconds: float = 8.0
    aqi_cache_ttl_seconds: int = 900  # 15 minutes
    plan_cache_ttl_seconds: int = 1800  # 30 minutes

    open_meteo_geocoding_url: str = "https://geocoding-api.open-meteo.com/v1/search"
    open_meteo_aqi_url: str = "https://air-quality-api.open-meteo.com/v1/air-quality"

    @property
    def cors_origins(self) -> list[str]:
        """Parse allowed CORS origins and reject unsafe wildcard entries."""
        origins = [
            origin.strip()
            for origin in self.allowed_origins.split(",")
            if origin.strip() and origin.strip() != "*"
        ]
        return origins or ["http://localhost:5173"]

    @property
    def has_gemini_key(self) -> bool:
        """Return True if a non-placeholder Gemini API key is configured."""
        key = self.gemini_api_key.strip()
        return bool(key) and not key.lower().startswith("your_") and key != "changeme"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings singleton."""
    return Settings()
