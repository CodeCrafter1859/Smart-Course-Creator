from __future__ import annotations

from pathlib import Path
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    db_host: str
    profile_media_root: Path = Path(__file__).resolve().parents[2] / "media" / "profile"
    db_user: str
    db_password: SecretStr
    db_port: int = Field(default=5432, ge=1, le=65535)
    db_name: str
    jwt_secret: str = Field(min_length=32)
    access_token_ttl_minutes: int = Field(default=15, ge=1, le=60)
    refresh_token_ttl_days: int = Field(default=14, ge=1, le=90)
    email_verification_ttl_minutes: int = Field(default=1440, ge=1, le=10080)
    password_reset_ttl_minutes: int = Field(default=60, ge=1, le=1440)
    frontend_origin: str = "http://localhost:5173"
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_daily_limit: int = Field(default=100, ge=1, le=100)

    @field_validator("frontend_origin")
    @classmethod
    def validate_frontend_origin(cls, value: str) -> str:
        value = value.rstrip("/")
        origin = urlsplit(value)
        if (
            not origin.hostname
            or origin.username
            or origin.password
            or origin.path
            or origin.query
            or origin.fragment
            or not (
                origin.scheme == "https"
                or origin.scheme == "http"
                and origin.hostname in ("localhost", "127.0.0.1", "::1")
            )
        ):
            raise ValueError("FRONTEND_ORIGIN must be a local or HTTPS origin")
        return value

    @property
    def postgres_url(self) -> URL:
        return URL.create(
            "postgresql+psycopg",
            username=self.db_user,
            password=self.db_password.get_secret_value(),
            host=self.db_host,
            port=self.db_port,
            database=self.db_name,
        )

    @property
    def refresh_cookie_secure(self) -> bool:
        return self.frontend_origin.startswith("https://")
