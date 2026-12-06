"""PostgreSQL characterization tests. Set RUN_POSTGRES_TESTS=1 to use local DB settings."""

import os
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Event
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select, text
from sqlalchemy.schema import CreateSchema, DropSchema
from test_auth_api import RecordingMailer, login, signup, token_from_url, verify

from app.auth.schema import users
from app.core.config import Settings
from app.main import create_app

pytestmark = pytest.mark.skipif(
    os.getenv("RUN_POSTGRES_TESTS") != "1", reason="requires local PostgreSQL"
)


@pytest.fixture
def pg_app(tmp_path):
    config = Settings(profile_media_root=tmp_path / "media" / "profile")
    schema = "session_test_" + uuid4().hex
    admin = create_engine(config.postgres_url)
    engine = create_engine(
        config.postgres_url, connect_args={"options": f"-csearch_path={schema}"}
    )
    with admin.begin() as db:
        db.execute(CreateSchema(schema))
    try:
        mailer = RecordingMailer()
        app = create_app(config, mailer, engine=engine)
        with TestClient(app) as client:
            assert signup(client, mailer).status_code == 202
            assert verify(client, mailer).status_code == 200
            yield app, client, engine, mailer
    finally:
        engine.dispose()
        with admin.begin() as db:
            db.execute(DropSchema(schema, cascade=True))
        admin.dispose()


def test_concurrent_refresh_replay_retires_only_its_family(pg_app):
    app, client, engine, _ = pg_app
    other = login(client).cookies["refresh_token"]
    original = login(client).cookies["refresh_token"]
    rendezvous = Barrier(2)

    def before_lock(conn, cursor, statement, parameters, context, executemany):
        if "FOR UPDATE" in statement.upper():
            rendezvous.wait(timeout=10)

    def refresh_once():
        with TestClient(app) as browser:
            browser.cookies.set("refresh_token", original)
            return browser.post("/api/v1/auth/refresh")

    event.listen(engine, "before_cursor_execute", before_lock)
    try:
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(refresh_once) for _ in range(2)]
            responses = sorted(
                (f.result() for f in futures), key=lambda r: r.status_code
            )
    finally:
        event.remove(engine, "before_cursor_execute", before_lock)
    assert [r.status_code for r in responses] == [200, 401]
    winner = responses[0]
    headers = {"Authorization": "Bearer " + winner.json()["access_token"]}
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401
    with TestClient(app) as browser:
        browser.cookies.set("refresh_token", winner.cookies["refresh_token"])
        assert browser.post("/api/v1/auth/refresh").status_code == 401
        browser.cookies.clear()
        browser.cookies.set("refresh_token", other)
        assert browser.post("/api/v1/auth/refresh").status_code == 200


def test_reset_rolls_back_password_token_and_sessions_together(pg_app):
    app, client, engine, mailer = pg_app
    signed_in = login(client)
    headers = {"Authorization": "Bearer " + signed_in.json()["access_token"]}
    assert (
        client.post(
            "/api/v1/auth/password/forgot", json={"email": "learner@example.com"}
        ).status_code
        == 202
    )
    body = {
        "token": token_from_url(mailer.reset_urls[0]),
        "new_password": "Replacement-Password-42!",
    }
    # Reject the final session write after password replacement and link consumption.
    with engine.begin() as db:
        db.execute(
            text(
                "ALTER TABLE auth_sessions ADD CONSTRAINT force_failure CHECK (NOT revoked)"
            )
        )
    with TestClient(app, raise_server_exceptions=False) as browser:
        assert browser.post("/api/v1/auth/password/reset", json=body).status_code == 500
    with engine.begin() as db:
        db.execute(text("ALTER TABLE auth_sessions DROP CONSTRAINT force_failure"))
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 200
    assert login(client).status_code == 200
    assert client.post("/api/v1/auth/password/reset", json=body).status_code == 200
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401
    assert login(client).status_code == 401


def test_delete_rolls_back_dependents_if_account_delete_fails(pg_app):
    _, client, engine, mailer = pg_app
    signed_in = login(client)
    headers = {"Authorization": "Bearer " + signed_in.json()["access_token"]}
    client.patch("/api/profile", headers=headers, json={"bio": "Keep this profile"})
    client.post("/api/v1/auth/password/forgot", json={"email": "learner@example.com"})
    reset_token = token_from_url(mailer.reset_urls[-1])
    with engine.begin() as db:
        db.execute(
            text("CREATE TABLE deletion_blocker (uid varchar(36) REFERENCES users(id))")
        )
        db.execute(text("INSERT INTO deletion_blocker SELECT id FROM users"))
    endpoint = "/api/v1/auth/delete-account"
    body = {"current_password": "Correct-Horse-42!"}
    assert (
        client.request("DELETE", endpoint, headers=headers, json=body).status_code
        == 503
    )
    assert (
        client.get("/api/profile", headers=headers).json()["bio"] == "Keep this profile"
    )
    assert client.post("/api/v1/auth/refresh").status_code == 200
    assert (
        client.post(
            "/api/v1/auth/password/reset",
            json={"token": reset_token, "new_password": "Replacement-Password-42!"},
        ).status_code
        == 200
    )
    with engine.begin() as db:
        db.execute(text("DROP TABLE deletion_blocker"))
    new_session = client.post(
        "/api/v1/auth/login",
        json={"email": "learner@example.com", "password": "Replacement-Password-42!"},
    )
    headers = {"Authorization": "Bearer " + new_session.json()["access_token"]}
    assert (
        client.request(
            "DELETE",
            endpoint,
            headers=headers,
            json={"current_password": "Replacement-Password-42!"},
        ).status_code
        == 204
    )
    assert client.get("/api/profile", headers=headers).status_code == 401


def test_deletion_rechecks_session_after_waiting_for_account_lock(pg_app):
    _, client, engine, _ = pg_app
    signed_in = login(client).json()
    uid = signed_in["user"]["id"]
    headers = {"Authorization": "Bearer " + signed_in["access_token"]}
    waiting = Event()

    def observe_lock(conn, cursor, statement, parameters, context, executemany):
        if "FOR UPDATE" in statement.upper():
            waiting.set()

    with ThreadPoolExecutor(1) as pool:
        with engine.begin() as db:
            db.execute(select(users.c.id).where(users.c.id == uid).with_for_update())
            event.listen(engine, "before_cursor_execute", observe_lock)
            try:
                deletion = pool.submit(
                    client.request,
                    "DELETE",
                    "/api/v1/auth/delete-account",
                    headers=headers,
                    json={"current_password": "Correct-Horse-42!"},
                )
                assert waiting.wait(10)
                db.execute(
                    text("UPDATE auth_sessions SET revoked=true WHERE user_id=:uid"),
                    {"uid": uid},
                )
            finally:
                event.remove(engine, "before_cursor_execute", observe_lock)
        assert deletion.result(timeout=10).status_code == 401
    assert login(client).status_code == 200
