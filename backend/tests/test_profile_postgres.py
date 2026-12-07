"""Exercise actual PostgreSQL locks, migration, rollback and cascade in a unique schema."""

import os
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, delete, event, insert, inspect, select

from app.auth.schema import users
from app.core.config import Settings
from app.profiles.schema import profiles
from app.profiles.service import ProfileService


@pytest.mark.skipif(
    os.getenv("RUN_POSTGRES_TESTS") != "1", reason="requires local PostgreSQL"
)
def test_postgres_profile_migration_and_media_lifecycle(tmp_path):
    settings = Settings()
    assert settings.db_host in {"localhost", "127.0.0.1", "::1"}
    schema = "test_profile_" + uuid4().hex
    admin = create_engine(settings.postgres_url)
    engine = create_engine(
        settings.postgres_url, connect_args={"options": f"-c search_path={schema}"}
    )
    with admin.begin() as db:
        db.exec_driver_sql(f'CREATE SCHEMA "{schema}"')
    try:
        uid = str(uuid4())
        created = datetime.now(UTC)
        with engine.begin() as db:
            users.create(db)
            db.execute(
                insert(users).values(
                    id=uid,
                    created_at=created,
                    email="test@example.com",
                    password_hash="unused",
                    theme="system",
                    email_verified=True,
                    is_active=True,
                )
            )
        config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
        with engine.begin() as db:
            config.attributes["connection"] = db
            command.upgrade(config, "0001_user_profiles")
            db.exec_driver_sql(
                "UPDATE user_profiles SET state = 'California', country = 'USA'"
            )
            command.upgrade(config, "head")
            command.upgrade(config, "head")
            assert "state" not in {
                column["name"] for column in inspect(db).get_columns("user_profiles")
            }
            assert db.scalar(select(profiles.c.country)) == "USA"
            assert db.scalar(select(profiles.c.updated_at)) == created
            command.downgrade(config, "0001_user_profiles")
            assert (
                db.exec_driver_sql("SELECT state FROM user_profiles").scalar() is None
            )
            command.upgrade(config, "head")
        service = ProfileService(engine, tmp_path)
        with ThreadPoolExecutor(4) as pool:
            results = list(
                pool.map(
                    lambda data: service.set_picture(uid, data),
                    (b"a", b"b", b"c", b"d"),
                )
            )
        assert all(r["profile_picture_url"] for r in results)
        prior = service.picture(uid)

        def fail_commit(conn):
            raise OSError("injected commit failure")

        event.listen(engine, "commit", fail_commit)
        try:
            from fastapi import HTTPException

            with pytest.raises(HTTPException) as exc:
                service.set_picture(uid, b"uncommitted")
            assert exc.value.status_code == 503
        finally:
            event.remove(engine, "commit", fail_commit)
        assert service.picture(uid) == prior
        with engine.begin() as db:
            db.execute(delete(users).where(users.c.id == uid))
            assert db.scalar(select(profiles.c.user_id)) is None
        service.clean_media()
        assert not (tmp_path / uid).exists()
    finally:
        engine.dispose()
        with admin.begin() as db:
            db.exec_driver_sql(f'DROP SCHEMA "{schema}" CASCADE')
        admin.dispose()
