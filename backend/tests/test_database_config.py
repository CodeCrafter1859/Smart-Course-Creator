from app.core.config import Settings


def test_postgres_url_uses_individual_environment_variables(monkeypatch):
    monkeypatch.setenv("DB_HOST", "localhost")
    monkeypatch.setenv("DB_PORT", "55432")
    monkeypatch.setenv("DB_USER", "course_user")
    monkeypatch.setenv("DB_PASSWORD", "test@:/#%")
    monkeypatch.setenv("DB_NAME", "courses")
    monkeypatch.setenv("JWT_SECRET", "test-signing-secret-at-least-32-bytes")
    url = Settings(_env_file=None).postgres_url
    assert url.drivername == "postgresql+psycopg"
    assert (url.host, url.port, url.database) == ("localhost", 55432, "courses")
    assert (url.username, url.password) == ("course_user", "test@:/#%")
    assert url.password not in str(url)
