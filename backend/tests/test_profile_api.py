import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from io import BytesIO

from PIL import Image
from sqlalchemy import create_engine, delete
from test_auth_api import login, make_client, signup, verify

from app.profiles.schema import profiles


def authenticated(client, mailer, email="learner@example.com"):
    assert signup(client, mailer, email=email).status_code == 202
    assert verify(client, mailer, len(mailer.verification_urls) - 1).status_code == 200
    return {"Authorization": "Bearer " + login(client, email).json()["access_token"]}


def test_profile_lifecycle(tmp_path):
    client, mailer = make_client(tmp_path)
    headers = authenticated(client, mailer)
    response = client.get("/api/profile", headers=headers)
    assert response.status_code == 200
    profile = response.json()
    assert profile["email"] == "learner@example.com"
    assert profile["created_at"] == profile["updated_at"]
    assert profile["bio"] is profile["profile_picture_url"] is None
    assert "state" not in profile
    body = {"full_name": "  Ada  ", "bio": "Educator", "date_of_birth": "1990-02-20"}
    response = client.patch("/api/profile", json=body, headers=headers)
    assert response.status_code == 200
    assert response.json()["full_name"] == "Ada"
    assert "state" not in response.json()
    assert client.get("/api/v1/auth/me", headers=headers).json()["full_name"] == "Ada"
    cleared = client.patch("/api/profile", json={"bio": None}, headers=headers).json()
    assert cleared["bio"] is None
    assert cleared["date_of_birth"] == body["date_of_birth"]


def png(color="red"):
    stream = BytesIO()
    Image.new("RGB", (10, 10), color).save(stream, "PNG")
    return stream.getvalue()


def test_picture_lifecycle(tmp_path):
    client, mailer = make_client(tmp_path)
    headers = authenticated(client, mailer)
    endpoint = "/api/profile/picture"
    for color in ("red", "blue"):
        result = client.post(
            endpoint,
            headers={**headers, "Content-Type": "image/png"},
            content=png(color),
        )
        assert result.status_code == 200
        profile = result.json()
        path = tmp_path / "media" / "profile" / profile["user_id"] / "profile.webp"
        picture = client.get(profile["profile_picture_url"], headers=headers)
        assert picture.content == path.read_bytes()
        assert Image.open(BytesIO(picture.content)).format == "WEBP"
    assert client.delete(endpoint, headers=headers).status_code == 204
    assert not path.exists()
    assert (
        client.get(profile["profile_picture_url"], headers=headers).status_code == 404
    )
    assert client.delete(endpoint, headers=headers).status_code == 204


def test_legacy_account_and_patch_validation(tmp_path):
    client, mailer = make_client(tmp_path)
    headers = authenticated(client, mailer)
    with create_engine(f"sqlite:///{tmp_path / 'auth.db'}").begin() as db:
        db.execute(delete(profiles))
    original = client.get("/api/profile", headers=headers).json()
    tomorrow = (datetime.now(UTC) + timedelta(days=1)).date().isoformat()
    for body in (
        {"user_id": original["user_id"]},
        {"email": "other@example.com"},
        {"state": "California"},
        {"state": None},
        {"created_at": original["created_at"]},
        {"date_of_birth": tomorrow},
        {"date_of_birth": 1234},
        {"date_of_birth": "1990-02-30"},
        {"occupation": "   "},
        {"bio": "a\x00b"},
        {"bio": "a" * 2001},
    ):
        assert (
            client.patch("/api/profile", headers=headers, json=body).status_code == 422
        )
    assert client.get("/api/profile", headers=headers).json() == original


def test_profile_openapi_excludes_state(tmp_path):
    client, _ = make_client(tmp_path)
    schemas = client.get("/openapi.json").json()["components"]["schemas"]
    for name in ("ProfilePatch", "ProfileDetails"):
        assert "state" not in schemas[name]["properties"]


def test_authentication_and_ownership(tmp_path, monkeypatch):
    client, mailer = make_client(tmp_path)
    first = authenticated(client, mailer)
    second = authenticated(client, mailer, "second@example.com")
    monkeypatch.setattr("app.main.now", lambda: int(time.time()) - 3600)
    expired = login(client).json()["access_token"]
    for headers in (
        {},
        {"Authorization": "Bearer invalid"},
        {"Authorization": "Bearer " + expired},
    ):
        for method, url in (
            ("GET", "/api/profile"),
            ("PATCH", "/api/profile"),
            ("POST", "/api/profile/picture"),
            ("DELETE", "/api/profile/picture"),
        ):
            assert (
                client.request(method, url, headers=headers, json={}).status_code == 401
            )
    image_headers = {**first, "Content-Type": "image/png"}
    url = client.post(
        "/api/profile/picture", headers=image_headers, content=png()
    ).json()["profile_picture_url"]
    assert client.get(url, headers=second).status_code == 404
    assert client.get(url).status_code == 401
    assert client.delete("/api/profile/picture", headers=second).status_code == 204
    assert client.get(url, headers=first).status_code == 200


def test_invalid_upload_preserves_picture(tmp_path):
    client, mailer = make_client(tmp_path)
    headers = authenticated(client, mailer)

    def upload(mime, content):
        return client.post(
            "/api/profile/picture",
            headers={**headers, "Content-Type": mime},
            content=content,
        )

    profile = upload("image/png", png()).json()
    url = profile["profile_picture_url"]
    before = client.get(url, headers=headers).content
    for mime, content, code in (
        ("image/svg+xml", b"", 415),
        ("image/jpeg", png(), 415),
        ("image/png", b"invalid", 422),
        ("image/png", b"x" * (5 * 1024 * 1024 + 1), 413),
    ):
        assert upload(mime, content).status_code == code
        assert client.get(url, headers=headers).content == before
    (tmp_path / "media" / "profile" / profile["user_id"] / "profile.webp").unlink()
    assert (
        client.get("/api/profile", headers=headers).json()["profile_picture_url"]
        is None
    )


def test_recover_interrupted_publication(tmp_path, monkeypatch):
    from pathlib import Path

    client, mailer = make_client(tmp_path)
    headers = {**authenticated(client, mailer), "Content-Type": "image/png"}
    url = "/api/profile/picture"
    profile = client.post(url, headers=headers, content=png()).json()
    old = client.get(profile["profile_picture_url"], headers=headers).content

    def unavailable(*args):
        raise OSError("storage unavailable")

    with monkeypatch.context() as fault:
        fault.setattr(Path, "replace", unavailable)
        assert client.post(url, headers=headers, content=png("blue")).status_code == 503
    new = client.get(profile["profile_picture_url"], headers=headers)
    assert new.status_code == 200
    assert new.content != old


def test_upload_limits_and_openapi(tmp_path):
    client, mailer = make_client(tmp_path)
    headers = {**authenticated(client, mailer), "Content-Type": "image/png"}
    endpoint = "/api/profile/picture"
    schema = client.get("/openapi.json").json()["paths"][endpoint]["post"]
    assert set(schema["requestBody"]["content"]) == {
        "image/png",
        "image/jpeg",
        "image/webp",
    }
    assert schema["security"]
    stream = BytesIO()
    Image.new("1", (4000, 3001)).save(stream, "PNG")
    assert (
        client.post(endpoint, headers=headers, content=stream.getvalue()).status_code
        == 413
    )
    for _ in range(9):
        assert client.post(endpoint, headers=headers, content=b"").status_code == 422
    assert client.post(endpoint, headers=headers, content=png()).status_code == 429


def test_concurrent_uploads(tmp_path):
    client, mailer = make_client(tmp_path)
    headers = {**authenticated(client, mailer), "Content-Type": "image/png"}

    def upload(color):
        return client.post("/api/profile/picture", headers=headers, content=png(color))

    with client, ThreadPoolExecutor(4) as pool:
        responses = list(pool.map(upload, ("red", "blue", "yellow", "green")))
    assert all(r.status_code == 200 for r in responses)
    profile = responses[0].json()
    directory = tmp_path / "media" / "profile" / profile["user_id"]
    assert [p.name for p in directory.iterdir()] == ["profile.webp"]
    assert (
        client.get(profile["profile_picture_url"], headers=headers).content
        == (directory / "profile.webp").read_bytes()
    )
