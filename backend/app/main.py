import asyncio
import hashlib
import logging
import secrets
import time
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Annotated
from uuid import uuid4

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import (
    BackgroundTasks,
    Cookie,
    Depends,
    FastAPI,
    HTTPException,
    Request,
    Response,
)
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from limits import RateLimitItemPerDay, RateLimitItemPerMinute
from limits.storage import MemoryStorage
from limits.strategies import MovingWindowRateLimiter
from pydantic import BaseModel, EmailStr, Field, StringConstraints
from sqlalchemy import create_engine, delete, insert, select, text, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from starlette.concurrency import run_in_threadpool

from app.auth.mailer import AuthMailer
from app.auth.schema import metadata, sessions, tokens, users
from app.auth.sessions import IssuedSession, SessionManager, SessionRejected
from app.core.config import Settings
from app.profiles.routes import profile_router
from app.profiles.schema import profiles
from app.profiles.service import ProfileService

passwords = PasswordHasher()
dummy_hash = passwords.hash(secrets.token_urlsafe())
Password = Annotated[str, Field(min_length=8, max_length=256)]
Token = Annotated[str, Field(min_length=1, max_length=256)]
prefix = "/api/v1/auth"
cookie_path = prefix


class Email(BaseModel):
    email: EmailStr


class SignIn(Email):
    password: Token


class SignUp(Email):
    password: Password
    full_name: (
        Annotated[
            str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
        ]
        | None
    ) = None


class Confirmation(BaseModel):
    token: Token


class Reset(Confirmation):
    new_password: Password


class Change(BaseModel):
    current_password: Token
    new_password: Password


class DeleteAccount(BaseModel, extra="forbid"):
    current_password: Token


class Profile(BaseModel):
    id: str
    email: EmailStr
    full_name: str | None
    email_verified: bool
    theme: str


class SessionResponse(BaseModel):
    user: Profile
    access_token: str
    token_type: str = "bearer"


class Message(BaseModel):
    message: str


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def now():
    return int(time.time())


def matches(encoded, password):
    try:
        return passwords.verify(encoded, password)
    except VerifyMismatchError:
        return False


def profile(user):
    return {
        key: user[key]
        for key in ("id", "email", "full_name", "email_verified", "theme")
    }


def create_app(settings=None, mailer=None, *, engine=None):
    config = settings or Settings()
    session_manager = SessionManager(config, lambda: now())
    mail = mailer or AuthMailer(config)
    if engine is None:
        engine = create_engine(config.postgres_url, hide_parameters=True)
    with engine.begin() as connection:
        if connection.dialect.name == "postgresql":
            # Serialize first startup when multiple workers share an empty database.
            connection.execute(text("SELECT pg_advisory_xact_lock(729731504)"))
        metadata.create_all(connection)
        if connection.dialect.name == "postgresql":
            connection.execute(
                text(
                    "ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name VARCHAR(200)"
                )
            )
            legacy_type = connection.scalar(
                text(
                    "SELECT atttypid = 'integer'::regtype FROM pg_attribute "
                    "WHERE attrelid = 'users'::regclass AND attname = 'created_at' AND NOT attisdropped"
                )
            )
            if legacy_type:
                connection.execute(
                    text(
                        "ALTER TABLE users ALTER COLUMN created_at TYPE timestamptz "
                        "USING to_timestamp(created_at)"
                    )
                )
    service = ProfileService(engine, config.profile_media_root)

    @asynccontextmanager
    async def lifespan(app):
        config.profile_media_root.mkdir(parents=True, exist_ok=True)
        (config.profile_media_root.parent / "documents").mkdir(exist_ok=True)

        async def clean_periodically():
            while True:
                try:
                    await run_in_threadpool(service.clean_media)
                except OSError:
                    logging.getLogger(__name__).exception("Profile cleanup unavailable")
                await asyncio.sleep(60)

        task = asyncio.create_task(clean_periodically())
        try:
            yield
        finally:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)

    app = FastAPI(lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[config.frontend_origin],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.exception_handler(RequestValidationError)
    async def invalid_input(request, exc):
        return JSONResponse({"detail": "Invalid input"}, status_code=422)

    @app.middleware("http")
    async def protect_browser_requests(request: Request, call_next):
        origin = request.headers.get("origin")
        if (
            request.method in {"POST", "PATCH", "DELETE"}
            and origin
            and origin != config.frontend_origin
        ):
            return JSONResponse({"detail": "Invalid origin"}, status_code=403)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        return response

    limiter = MovingWindowRateLimiter(MemoryStorage())

    def limit_request(request, email):
        path = request.url.path
        if not limiter.hit(
            RateLimitItemPerMinute(30), path, request.client.host
        ) or not limiter.hit(RateLimitItemPerMinute(5), path, digest(email.lower())):
            raise HTTPException(429, "Too many attempts. Try again later.")

    def deliver(send, email, url):
        try:
            if not limiter.hit(RateLimitItemPerDay(config.smtp_daily_limit), "email"):
                raise OSError("Daily mail limit reached")
            send(email, url)
        except OSError:
            logging.getLogger(__name__).warning(
                "Authentication email delivery unavailable"
            )

    def send_link(db, user, purpose, background):
        raw = secrets.token_urlsafe(32)
        verifying = purpose == "verify-email"
        minutes = (
            config.email_verification_ttl_minutes
            if verifying
            else config.password_reset_ttl_minutes
        )
        db.execute(
            insert(tokens).values(
                digest=digest(raw),
                user_id=user["id"],
                purpose=purpose,
                expiry=now() + minutes * 60,
            )
        )
        send = mail.send_verification if verifying else mail.send_password_reset
        background.add_task(
            deliver,
            send,
            user["email"],
            f"{config.frontend_origin}/{purpose}?token={raw}",
        )

    def consume(db, raw, purpose):
        condition = (tokens.c.digest == digest(raw)) & (tokens.c.purpose == purpose)
        uid = db.scalar(select(tokens.c.user_id).where(condition))
        db.execute(select(users.c.id).where(users.c.id == uid).with_for_update())
        if not db.execute(
            delete(tokens).where(condition, tokens.c.expiry > now())
        ).rowcount:
            raise HTTPException(400, "Invalid or expired link")
        return uid

    @app.post(prefix + "/signup", status_code=202, response_model=Message)
    def signup(body: SignUp, request: Request, background: BackgroundTasks):
        limit_request(request, body.email)
        user = {
            "id": str(uuid4()),
            "email": body.email.lower(),
            "full_name": body.full_name,
            "password_hash": passwords.hash(body.password),
            "email_verified": False,
            "is_active": True,
            "theme": "system",
            "created_at": datetime.now(UTC),
        }
        with engine.begin() as db:
            try:
                db.execute(insert(users).values(**user))
            except IntegrityError:
                raise HTTPException(409, "Email already registered") from None
            db.execute(
                insert(profiles).values(
                    user_id=user["id"], updated_at=user["created_at"]
                )
            )
            send_link(db, user, "verify-email", background)
        return {"message": "Check your email to verify your account"}

    @app.post(prefix + "/verification/resend", status_code=202, response_model=Message)
    def resend(body: Email, request: Request, background: BackgroundTasks):
        limit_request(request, body.email)
        with engine.begin() as db:
            user = (
                db.execute(
                    select(users)
                    .where(
                        users.c.email == body.email.lower(),
                        ~users.c.email_verified,
                        users.c.is_active,
                    )
                    .with_for_update()
                )
                .mappings()
                .first()
            )
            if user:
                send_link(db, user, "verify-email", background)
        return {"message": "If your account needs verification, check your email"}

    @app.post(prefix + "/verify-email", response_model=Message)
    def verify(body: Confirmation):
        with engine.begin() as db:
            uid = consume(db, body.token, "verify-email")
            db.execute(
                update(users).where(users.c.id == uid).values(email_verified=True)
            )
        return {"message": "Email verified"}

    def session_response(response: Response, issued: IssuedSession):
        response.set_cookie(
            "refresh_token",
            issued.raw_refresh,
            max_age=issued.refresh_expires_at - now(),
            httponly=True,
            secure=config.refresh_cookie_secure,
            samesite="strict",
            path=cookie_path,
        )
        return {"access_token": issued.access_token, "user": profile(issued.user)}

    @app.post(prefix + "/login", response_model=SessionResponse)
    def login(body: SignIn, response: Response, request: Request):
        limit_request(request, body.email)
        with engine.begin() as db:
            user = (
                db.execute(
                    select(users)
                    .where(users.c.email == body.email.lower())
                    .with_for_update()
                )
                .mappings()
                .first()
            )
            if (
                not matches(
                    user["password_hash"] if user else dummy_hash, body.password
                )
                or not user
                or not user["is_active"]
            ):
                raise HTTPException(401, "Invalid credentials")
            if not user["email_verified"]:
                raise HTTPException(403, "Verify your email first")
            issued = session_manager.start(db, user)
        return session_response(response, issued)

    @app.post(prefix + "/refresh", response_model=SessionResponse)
    def refresh(response: Response, refresh_token: str | None = Cookie(None)):
        with engine.begin() as db:
            issued = session_manager.rotate(db, refresh_token)
        # Commit replay revocation before returning 401.
        if issued is not None:
            return session_response(response, issued)
        raise HTTPException(401, "Session expired")

    @app.post(prefix + "/logout", status_code=204)
    def logout(response: Response, refresh_token: str | None = Cookie(None)):
        with engine.begin() as db:
            session_manager.logout(db, refresh_token)
        clear_refresh_cookie(response)

    def clear_refresh_cookie(response: Response):
        response.delete_cookie(
            "refresh_token",
            path=cookie_path,
            secure=config.refresh_cookie_secure,
            httponly=True,
            samesite="strict",
        )

    Bearer = Annotated[
        HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))
    ]

    def authenticate(db, credentials, *, lock_account=False):
        try:
            return session_manager.authenticate(
                db,
                credentials.credentials if credentials else "",
                lock_account=lock_account,
            )
        except SessionRejected as exc:
            raise HTTPException(401, str(exc)) from None

    def identity(credentials: Bearer):
        try:
            with engine.connect() as db:
                return authenticate(db, credentials)
        except SQLAlchemyError:
            logging.getLogger(__name__).exception("Unable to read session")
            raise HTTPException(503, "Session storage unavailable") from None

    @app.delete(prefix + "/delete-account", status_code=204)
    def delete_account(
        body: DeleteAccount,
        request: Request,
        response: Response,
        credentials: Bearer,
        refresh_token: str | None = Cookie(None),
    ):
        """Permanently delete the authenticated account and end all its sessions."""
        try:
            with engine.begin() as db:
                user, _ = authenticate(db, credentials, lock_account=True)
                uid = user["id"]
                limit_request(request, user["email"])
                if not matches(user["password_hash"], body.current_password):
                    raise HTTPException(403, "Incorrect current password")
                clear_cookie = session_manager.owns_refresh_cookie(
                    db, uid, refresh_token
                )
                for table in (sessions, tokens):
                    db.execute(delete(table).where(table.c.user_id == uid))
                service.delete_profile(db, uid)
                db.execute(delete(users).where(users.c.id == uid))
        except SQLAlchemyError:
            logging.getLogger(__name__).exception("Account deletion unavailable")
            raise HTTPException(503, "Account storage unavailable") from None

        if clear_cookie:
            clear_refresh_cookie(response)
        service.clean_deleted_account_picture(uid)

    @app.get(prefix + "/me", response_model=Profile)
    def me(account: Annotated[tuple, Depends(identity)]):
        return profile(account[0])

    @app.post(prefix + "/password/forgot", status_code=202, response_model=Message)
    def forgot(body: Email, request: Request, background: BackgroundTasks):
        limit_request(request, body.email)
        with engine.begin() as db:
            user = (
                db.execute(
                    select(users)
                    .where(
                        users.c.email == body.email.lower(),
                        users.c.email_verified,
                        users.c.is_active,
                    )
                    .with_for_update()
                )
                .mappings()
                .first()
            )
            if user:
                send_link(db, user, "reset-password", background)
        return {"message": "If your account is eligible, check your email"}

    def replace_password(db, uid, password):
        db.execute(
            update(users)
            .where(users.c.id == uid)
            .values(password_hash=passwords.hash(password))
        )
        db.execute(
            delete(tokens).where(
                tokens.c.user_id == uid, tokens.c.purpose == "reset-password"
            )
        )

    @app.post(prefix + "/password/reset", response_model=Message)
    def reset(body: Reset):
        with engine.begin() as db:
            uid = consume(db, body.token, "reset-password")
            replace_password(db, uid, body.new_password)
            session_manager.revoke_for_user(db, uid)
        return {"message": "Password updated"}

    @app.post(prefix + "/password/change", response_model=Message)
    def change(body: Change, account: Annotated[tuple, Depends(identity)]):
        user, family = account
        with engine.begin() as db:
            encoded = db.scalar(
                select(users.c.password_hash)
                .where(users.c.id == user["id"])
                .with_for_update()
            )
            if encoded is None:
                raise HTTPException(401, "Session expired")
            if not matches(encoded, body.current_password):
                raise HTTPException(403, "Incorrect current password")
            replace_password(db, user["id"], body.new_password)
            session_manager.revoke_for_user(db, user["id"], keep_family=family)
        return {"message": "Password updated"}

    app.include_router(profile_router(service, identity, limiter))
    return app
