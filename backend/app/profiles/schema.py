from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, StringConstraints, field_validator
from sqlalchemy import (
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    String,
    Table,
)

from app.auth.schema import metadata

profiles = Table(
    "user_profiles",
    metadata,
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("bio", String(2000)),
    Column("date_of_birth", Date),
    Column("gender", String(100)),
    Column("country", String(100)),
    Column("state", String(100)),
    Column("occupation", String(200)),
    Column("picture_path", String(100)),
    Column("picture_version", String(32)),
    Column("updated_at", DateTime(timezone=True), nullable=False),
    CheckConstraint(
        "(picture_path IS NULL AND picture_version IS NULL) OR "
        "(picture_path IS NOT NULL AND picture_version IS NOT NULL AND "
        "picture_path = 'profile/' || user_id || '/profile.webp')",
        name="profile_picture_pointer",
    ),
)

ShortText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]


class ProfilePatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    full_name: Name | None = None
    bio: (
        Annotated[
            str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)
        ]
        | None
    ) = None
    date_of_birth: date | None = None
    gender: ShortText | None = None
    country: ShortText | None = None
    state: ShortText | None = None
    occupation: Name | None = None

    @field_validator("full_name", "bio", "gender", "country", "state", "occupation")
    @classmethod
    def valid_text(cls, value):
        if value is not None and "\x00" in value:
            raise ValueError("Text contains a null character")
        return value

    @field_validator("date_of_birth", mode="before")
    @classmethod
    def calendar_date(cls, value):
        if value is None or type(value) is date:
            return value
        if not isinstance(value, str) or len(value) != 10:
            raise ValueError("Expected YYYY-MM-DD")
        parsed = date.fromisoformat(value)
        if parsed.isoformat() != value:
            raise ValueError("Expected YYYY-MM-DD")
        return parsed

    @field_validator("date_of_birth")
    @classmethod
    def past_or_today(cls, value):
        if value and value > date.today():
            raise ValueError("Birth date is in the future")
        return value


class ProfileDetails(ProfilePatch):
    user_id: str
    email: EmailStr
    profile_picture_url: str | None
    created_at: datetime
    updated_at: datetime
