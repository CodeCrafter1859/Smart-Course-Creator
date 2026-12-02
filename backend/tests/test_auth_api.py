from __future__ import annotations

import time
from datetime import UTC, datetime
from urllib.parse import parse_qs, urlparse

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select

from app.auth.mailer import AuthMailer
from app.auth.schema import users
from app.core.config import Settings
from app.main import create_app


class RecordingMailer(AuthMailer):
    def __init__(self) -> None:
        self.verification_urls: list[str] = []
        self.reset_urls: list[str] = []

    def send_verification(self, email: str, url: str) -> None:
        self.verification_urls.append(url)

    def send_password_reset(self, email: str, url: str) -> None:
        self.reset_urls.append(url)


def make_client(tmp_path, *, token_ttl: int = 3600):
    mailer = RecordingMailer()
    settings = Settings(
        db_host="localhost",
        db_user="test",
        db_password="test",
        db_name="test",
        jwt_secret="test-signing-secret-that-is-at-least-32-bytes-long",
        frontend_origin="http://localhost:5173",
        auth_token_ttl_seconds=token_ttl,
        refresh_token_ttl_days=14,
        smtp_host="",
        smtp_username="",
        smtp_password="",
        smtp_from_email="noreply@example.test",
        smtp_port=587,
        smtp_use_tls=True,
    )
    tmp_path.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{tmp_path / 'auth.db'}")
    app = create_app(settings=settings, mailer=mailer, engine=engine)
    return TestClient(app), mailer


def token_from_url(url: str) -> str:
    return parse_qs(urlparse(url).query)["token"][0]


def signup(client: TestClient, mailer: RecordingMailer, *, email="learner@example.com"):
    response = client.post(
        "/api/v1/auth/signup",
        json={"email": email, "password": "Correct-Horse-42!"},
    )
    return response


def verify(client: TestClient, mailer: RecordingMailer, index: int = 0):
    return client.post(
        "/api/v1/auth/verify-email",
        json={"token": token_from_url(mailer.verification_urls[index])},
    )


def login(client: TestClient, email="learner@example.com"):
    return client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "Correct-Horse-42!"},
    )


def test_signup_verification_and_protected_profile(tmp_path):
    client, mailer = make_client(tmp_path)

    response = signup(client, mailer)

    assert response.status_code == 202
    assert "access_token" not in response.json()
    assert len(mailer.verification_urls) == 1
    assert client.get("/api/v1/auth/me").status_code == 401
    assert verify(client, mailer).status_code == 200
    assert verify(client, mailer).status_code == 400

    signed_in = login(client)
    assert signed_in.status_code == 200
    assert signed_in.json()["user"]["email"] == "learner@example.com"
    assert signed_in.json()["token_type"] == "bearer"
    assert signed_in.cookies.get("refresh_token")
    assert signed_in.cookies.get("refresh_token", "").startswith("r1.")

    profile = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {signed_in.json()['access_token']}"},
    )
    assert profile.status_code == 200
    assert profile.json()["email_verified"] is True


def test_unverified_account_and_invalid_password_cannot_sign_in(tmp_path):
    client, mailer = make_client(tmp_path)
    signup(client, mailer)

    assert login(client).status_code == 403
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "learner@example.com", "password": "wrong-password"},
        ).status_code
        == 401
    )


def test_refresh_rotates_cookie_and_reuse_revokes_session_family(tmp_path):
    client, mailer = make_client(tmp_path)
    signup(client, mailer)
    verify(client, mailer)
    signed_in = login(client)
    old_refresh = signed_in.cookies["refresh_token"]

    rotated = client.post(
        "/api/v1/auth/refresh", cookies={"refresh_token": old_refresh}
    )

    assert rotated.status_code == 200
    new_refresh = rotated.cookies["refresh_token"]
    assert new_refresh != old_refresh
    assert (
        client.post(
            "/api/v1/auth/refresh", cookies={"refresh_token": old_refresh}
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/refresh", cookies={"refresh_token": new_refresh}
        ).status_code
        == 401
    )


def test_logout_revokes_refresh_token_and_clears_cookie(tmp_path):
    client, mailer = make_client(tmp_path)
    signup(client, mailer)
    verify(client, mailer)
    signed_in = login(client)
    refresh = signed_in.cookies["refresh_token"]

    response = client.post("/api/v1/auth/logout", cookies={"refresh_token": refresh})

    assert response.status_code == 204
    assert response.headers["set-cookie"].lower().find("max-age=0") >= 0
    assert (
        client.post(
            "/api/v1/auth/refresh", cookies={"refresh_token": refresh}
        ).status_code
        == 401
    )


def test_password_reset_is_generic_single_use_and_revokes_sessions(tmp_path):
    client, mailer = make_client(tmp_path)
    signup(client, mailer)
    verify(client, mailer)
    signed_in = login(client)
    old_refresh = signed_in.cookies["refresh_token"]

    known = client.post(
        "/api/v1/auth/password/forgot", json={"email": "learner@example.com"}
    )
    unknown = client.post(
        "/api/v1/auth/password/forgot", json={"email": "absent@example.com"}
    )
    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json()
    assert len(mailer.reset_urls) == 1

    reset_token = token_from_url(mailer.reset_urls[0])
    reset = client.post(
        "/api/v1/auth/password/reset",
        json={"token": reset_token, "new_password": "New-Correct-Password-43!"},
    )
    assert reset.status_code == 200
    assert (
        client.post(
            "/api/v1/auth/password/reset",
            json={"token": reset_token, "new_password": "Another-Password-44!"},
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/api/v1/auth/refresh", cookies={"refresh_token": old_refresh}
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/login",
            json={
                "email": "learner@example.com",
                "password": "New-Correct-Password-43!",
            },
        ).status_code
        == 200
    )


def test_expired_verification_and_reset_tokens_are_rejected(tmp_path, monkeypatch):
    client, mailer = make_client(tmp_path, token_ttl=1)
    signup(client, mailer)
    monkeypatch.setattr("app.main.now", lambda: int(time.time()) + 86401)

    assert verify(client, mailer).status_code == 400

    # Verify a fresh account with a non-expiring token, then expire its reset token.
    client2, mailer2 = make_client(tmp_path / "second", token_ttl=3600)
    signup(client2, mailer2, email="second@example.com")
    verify(client2, mailer2)
    client2.post("/api/v1/auth/password/forgot", json={"email": "second@example.com"})
    monkeypatch.setattr("app.main.now", lambda: int(time.time()) + 172802)
    response = client2.post(
        "/api/v1/auth/password/reset",
        json={
            "token": token_from_url(mailer2.reset_urls[0]),
            "new_password": "New-Correct-Password-43!",
        },
    )
    assert response.status_code == 400


def test_signup_normalizes_email_and_rejects_weak_password(tmp_path):
    client, mailer = make_client(tmp_path)
    weak = client.post(
        "/api/v1/auth/signup",
        json={"email": "bad", "password": "short"},
    )
    assert weak.status_code == 422

    first = signup(client, mailer, email=" Learner@Example.com ")
    assert first.status_code == 202
    duplicate = signup(client, mailer, email="learner@example.com")
    assert duplicate.status_code == 409


def test_login_is_rate_limited(tmp_path):
    client, _ = make_client(tmp_path)
    for _ in range(5):
        assert login(client).status_code == 401
    assert login(client).status_code == 429


def test_expired_access_and_refresh_are_rejected(tmp_path, monkeypatch):
    client, mailer = make_client(tmp_path)
    signup(client, mailer)
    verify(client, mailer)
    monkeypatch.setattr("app.main.now", lambda: int(time.time()) - 3600)
    response = login(client)
    assert response.status_code == 200
    credentials = {"Authorization": "Bearer " + response.json()["access_token"]}
    assert client.get("/api/v1/auth/me", headers=credentials).status_code == 401
    monkeypatch.setattr("app.main.now", lambda: int(time.time()) + 15 * 86400)
    assert client.post("/api/v1/auth/refresh").status_code == 401


def test_password_change_revokes_other_sessions(tmp_path):
    client, mailer = make_client(tmp_path)
    signup(client, mailer)
    verify(client, mailer)
    first = login(client).json()["access_token"]
    second = login(client).json()["access_token"]
    headers = {"Authorization": "Bearer " + first}
    result = client.post(
        "/api/v1/auth/password/change",
        headers=headers,
        json={
            "current_password": "Correct-Horse-42!",
            "new_password": "Replacement-Password-42!",
        },
    )
    assert result.status_code == 200
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 200
    assert (
        client.get(
            "/api/v1/auth/me", headers={"Authorization": "Bearer " + second}
        ).status_code
        == 401
    )


def test_signup_stores_creation_timestamp(tmp_path):
    client, mailer = make_client(tmp_path)
    before = datetime.now(UTC)
    assert signup(client, mailer).status_code == 202
    with create_engine(f"sqlite:///{tmp_path / 'auth.db'}").connect() as db:
        created = db.scalar(select(users.c.created_at))
    assert isinstance(created, datetime)
    # SQLite returns the UTC value without its timezone marker.
    assert before <= created.replace(tzinfo=UTC) <= datetime.now(UTC)


def test_lan_signin_accepts_only_the_configured_origin(tmp_path, monkeypatch):
    lan = "http://192.168.0.167:5173"
    monkeypatch.setenv("FRONTEND_LAN_ORIGIN", lan)
    client, mailer = make_client(tmp_path)
    signup(client, mailer)
    verify(client, mailer)
    credentials = {"email": "learner@example.com", "password": "Correct-Horse-42!"}
    response = client.post(
        "/api/v1/auth/login", json=credentials, headers={"Origin": lan}
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == lan
    assert (
        client.post(
            "/api/v1/auth/login",
            json=credentials,
            headers={"Origin": "http://192.168.0.168:5173"},
        ).status_code
        == 403
    )
