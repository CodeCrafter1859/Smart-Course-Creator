from pathlib import Path

from sqlalchemy import create_engine, select
from test_auth_api import login, make_client, signup, token_from_url
from test_profile_api import authenticated, png

from app.auth.schema import sessions, tokens, users
from app.profiles.schema import profiles
from app.profiles.service import ProfileService

ENDPOINT = "/api/v1/auth/delete-account"
PASSWORD = {"current_password": "Correct-Horse-42!"}


def test_permanent_deletion_is_scoped_to_signed_in_account(tmp_path):
    client, mailer = make_client(tmp_path)
    headers = authenticated(client, mailer)
    other = authenticated(client, mailer, "other@example.com")
    second_session = login(client)
    refresh = second_session.cookies["refresh_token"]
    client.post("/api/v1/auth/password/forgot", json={"email": "learner@example.com"})
    reset_token = token_from_url(mailer.reset_urls[-1])
    picture = client.post(
        "/api/profile/picture",
        headers={**headers, "Content-Type": "image/png"},
        content=png(),
    ).json()
    uid = picture["user_id"]
    result = client.request("DELETE", ENDPOINT, headers=headers, json=PASSWORD)
    assert result.status_code == 204
    assert result.content == b""
    assert "max-age=0" in result.headers["set-cookie"].lower()
    assert not (tmp_path / "media" / "profile" / uid).exists()
    assert client.get("/api/profile", headers=other).status_code == 200
    assert client.get("/api/profile", headers=headers).status_code == 401
    assert (
        client.get(
            "/api/profile",
            headers={
                "Authorization": "Bearer " + second_session.json()["access_token"]
            },
        ).status_code
        == 401
    )
    client.cookies.set("refresh_token", refresh)
    assert client.post("/api/v1/auth/refresh").status_code == 401
    assert (
        client.post(
            "/api/v1/auth/password/reset",
            json={"token": reset_token, "new_password": "Some-new-password"},
        ).status_code
        == 400
    )
    with create_engine(f"sqlite:///{tmp_path / 'auth.db'}").connect() as db:
        for key in (
            users.c.id,
            profiles.c.user_id,
            sessions.c.user_id,
            tokens.c.user_id,
        ):
            assert db.scalar(select(key).where(key == uid)) is None
    assert signup(client, mailer).status_code == 202


def test_delete_requires_active_session_and_current_password(tmp_path):
    client, mailer = make_client(tmp_path)
    headers = authenticated(client, mailer)
    for credentials in ({}, {"Authorization": "Bearer invalid"}):
        assert (
            client.request(
                "DELETE", ENDPOINT, headers=credentials, json=PASSWORD
            ).status_code
            == 401
        )
    assert (
        client.request(
            "DELETE", ENDPOINT, headers=headers, json={"current_password": "wrong"}
        ).status_code
        == 403
    )
    assert (
        client.request(
            "DELETE",
            ENDPOINT,
            headers=headers,
            json={**PASSWORD, "user_id": "someone-else"},
        ).status_code
        == 422
    )
    assert (
        client.request(
            "DELETE",
            ENDPOINT,
            headers={**headers, "Origin": "https://other.example"},
            json=PASSWORD,
        ).status_code
        == 403
    )
    assert client.get("/api/profile", headers=headers).status_code == 200
    assert client.post("/api/v1/auth/logout").status_code == 204
    assert (
        client.request("DELETE", ENDPOINT, headers=headers, json=PASSWORD).status_code
        == 401
    )
    assert login(client).status_code == 200


def test_deletion_preserves_another_accounts_browser_refresh_cookie(tmp_path):
    client, mailer = make_client(tmp_path)
    first = authenticated(client, mailer)
    authenticated(client, mailer, "other@example.com")
    assert (
        client.request("DELETE", ENDPOINT, headers=first, json=PASSWORD).status_code
        == 204
    )
    refreshed = client.post("/api/v1/auth/refresh")
    assert refreshed.status_code == 200
    assert refreshed.json()["user"]["email"] == "other@example.com"


def test_picture_cleanup_retries_after_deletion(tmp_path, monkeypatch):
    client, mailer = make_client(tmp_path)
    headers = authenticated(client, mailer)
    picture = client.post(
        "/api/profile/picture",
        headers={**headers, "Content-Type": "image/png"},
        content=png(),
    ).json()
    root = tmp_path / "media" / "profile"
    path = root / picture["user_id"] / "profile.webp"
    original_unlink = Path.unlink

    def locked_file(self, *args, **kwargs):
        if self == path:
            raise PermissionError("File temporarily locked")
        return original_unlink(self, *args, **kwargs)

    with monkeypatch.context() as fault:
        fault.setattr(Path, "unlink", locked_file)
        assert (
            client.request(
                "DELETE", ENDPOINT, headers=headers, json=PASSWORD
            ).status_code
            == 204
        )
    assert path.exists()
    assert (
        client.get(picture["profile_picture_url"], headers=headers).status_code == 401
    )
    engine = create_engine(f"sqlite:///{tmp_path / 'auth.db'}")
    try:
        ProfileService(engine, root).clean_media()
        assert not path.parent.exists()
    finally:
        engine.dispose()
