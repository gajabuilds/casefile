"""Every setting the engine reads, in one place, loaded from environment variables."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Engine settings. Each one comes from the environment variable of the same name."""

    model_config = SettingsConfigDict(frozen=True)

    database_url: str = "postgresql+asyncpg://casefile:casefile@localhost:5433/casefile"

    # The model for small, quick checks, as a LiteLLM name: "provider/model".
    model_small: str = "anthropic/claude-haiku-5-5"

    # Where traces are sent, such as http://localhost:4318. Unset means tracing is off.
    otel_exporter_otlp_endpoint: str | None = None


settings = Settings()
