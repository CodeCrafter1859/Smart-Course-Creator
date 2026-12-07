from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Table

from app.db.base import Base

metadata = Base.metadata
users = Table(
    "users",
    metadata,
    Column("id", String(36), primary_key=True),
    Column("email", String(320), unique=True, nullable=False),
    Column("full_name", String(200)),
    Column("password_hash", String, nullable=False),
    Column("email_verified", Boolean, nullable=False),
    Column("is_active", Boolean, nullable=False),
    Column("theme", String, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
)
sessions = Table(
    "auth_sessions",
    metadata,
    Column("refresh_token_hash", String(64), primary_key=True),
    Column("family", String(36), index=True, nullable=False),
    Column("user_id", ForeignKey("users.id"), index=True, nullable=False),
    Column("expiry", Integer, index=True, nullable=False),
    Column("revoked", Boolean, nullable=False),
)
tokens = Table(
    "email_tokens",
    metadata,
    Column("digest", String(64), primary_key=True),
    Column("user_id", ForeignKey("users.id"), index=True, nullable=False),
    Column("purpose", String, nullable=False),
    Column("expiry", Integer, index=True, nullable=False),
)
