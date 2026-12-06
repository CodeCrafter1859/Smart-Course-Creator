"""Session operations participate in the caller's transaction."""

import hashlib
import secrets
from collections.abc import Callable
from dataclasses import dataclass
from uuid import uuid4

import jwt
from sqlalchemy import insert, select, text, update
from sqlalchemy.engine import Connection, RowMapping

from app.auth.schema import sessions, users
from app.core.config import Settings


@dataclass(frozen=True, repr=False)
class IssuedSession:
    user: RowMapping
    access_token: str
    raw_refresh: str
    refresh_expires_at: int


class SessionRejected(Exception):
    pass


class SessionManager:
    def __init__(self, config: Settings, clock: Callable[[], int]):
        self.config = config
        self.clock = clock

    def start(self, db: Connection, user: RowMapping) -> IssuedSession:
        expiry = self.clock() + self.config.refresh_token_ttl_days * 86400
        return self._issue(db, user, str(uuid4()), expiry)

    def _issue(self, db, user, family, expiry) -> IssuedSession:
        raw = "r1." + secrets.token_urlsafe(48)
        db.execute(
            insert(sessions).values(
                refresh_token_hash=self._digest(raw),
                user_id=user["id"],
                family=family,
                expiry=expiry,
                revoked=False,
            )
        )
        issued = self.clock()
        access = jwt.encode(
            {
                "sub": user["id"],
                "iat": issued,
                "exp": issued + self.config.access_token_ttl_minutes * 60,
                "jti": family + "." + str(uuid4()),
            },
            self.config.jwt_secret,
            algorithm="HS256",
        )
        return IssuedSession(user, access, raw, expiry)

    @staticmethod
    def _digest(raw: str) -> str:
        return hashlib.sha256(raw.encode()).hexdigest()

    def owns_refresh_cookie(self, db: Connection, uid: str, raw: str | None) -> bool:
        return bool(
            raw
            and db.scalar(
                select(sessions.c.user_id).where(
                    sessions.c.refresh_token_hash == self._digest(raw),
                    sessions.c.user_id == uid,
                )
            )
        )

    def _locked_session(self, db, raw):
        condition = sessions.c.refresh_token_hash == self._digest(raw or "")
        uid = db.scalar(select(sessions.c.user_id).where(condition))
        user = (
            db.execute(select(users).where(users.c.id == uid).with_for_update())
            .mappings()
            .first()
        )
        session = db.execute(select(sessions).where(condition)).mappings().first()
        return user, session

    @staticmethod
    def _revoke_family(db, family):
        db.execute(
            update(sessions).where(sessions.c.family == family).values(revoked=True)
        )

    def rotate(self, db: Connection, raw: str | None) -> IssuedSession | None:
        user, session = self._locked_session(db, raw)
        if session is None:
            return None
        self._revoke_family(db, session["family"])
        if (
            session["revoked"]
            or session["expiry"] <= self.clock()
            or not user["is_active"]
        ):
            return None
        return self._issue(db, user, session["family"], session["expiry"])

    def logout(self, db: Connection, raw: str | None) -> None:
        _, session = self._locked_session(db, raw)
        if session:
            self._revoke_family(db, session["family"])

    def revoke_for_user(
        self, db: Connection, user_id: str, *, keep_family: str | None = None
    ) -> None:
        condition = sessions.c.user_id == user_id
        if keep_family is not None:
            condition &= sessions.c.family != keep_family
        db.execute(update(sessions).where(condition).values(revoked=True))

    def authenticate(
        self, db: Connection, raw_access: str, *, lock_account: bool = False
    ) -> tuple[RowMapping, str]:
        try:
            claims = jwt.decode(
                raw_access,
                self.config.jwt_secret,
                algorithms=["HS256"],
                options={"require": ["exp", "iat", "sub", "jti"]},
            )
        except jwt.InvalidTokenError:
            raise SessionRejected("Invalid access token") from None
        family = claims["jti"].split(".")[0]
        if lock_account:
            # Use the same account-first lock order as refresh and password reset.
            if db.dialect.name == "sqlite":
                db.execute(text("BEGIN IMMEDIATE"))
            db.execute(
                select(users.c.id).where(users.c.id == claims["sub"]).with_for_update()
            )
        user = (
            db.execute(
                select(users)
                .join(sessions)
                .where(
                    users.c.id == claims["sub"],
                    users.c.is_active,
                    sessions.c.family == family,
                    ~sessions.c.revoked,
                    sessions.c.expiry > self.clock(),
                )
            )
            .mappings()
            .first()
        )
        if not user:
            raise SessionRejected("Session expired")
        return user, family
