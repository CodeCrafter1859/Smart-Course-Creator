import logging
from contextlib import contextmanager
from datetime import UTC, datetime

from fastapi import HTTPException
from sqlalchemy import delete, insert, select, text, update
from sqlalchemy.exc import SQLAlchemyError

from app.auth.schema import users
from app.profiles.pictures import PictureStore
from app.profiles.schema import profiles

logger = logging.getLogger(__name__)


class ProfileService:
    def __init__(self, engine, root):
        self.engine = engine
        self.store = PictureStore(root)

    @contextmanager
    def transaction(self, uid):
        try:
            with self.engine.begin() as db:
                if db.dialect.name == "sqlite":
                    db.execute(text("BEGIN IMMEDIATE"))
                user = (
                    db.execute(
                        select(
                            users.c.id,
                            users.c.full_name,
                            users.c.email,
                            users.c.created_at,
                        )
                        .where(users.c.id == uid)
                        .with_for_update()
                    )
                    .mappings()
                    .first()
                )
                yield db, user
        except (SQLAlchemyError, OSError):
            logger.exception("Profile storage operation failed")
            raise HTTPException(503, "Profile storage unavailable") from None

    def _profile(self, db, uid, user):
        if user is None:
            raise HTTPException(401, "Session expired")
        query = select(profiles).where(profiles.c.user_id == uid)
        row = db.execute(query).mappings().first()
        if row is None:
            db.execute(
                insert(profiles).values(user_id=uid, updated_at=user["created_at"])
            )
            row = db.execute(query).mappings().one()
        return row

    def details(self, uid, changes=None):
        with self.transaction(uid) as (db, user):
            row = self._profile(db, uid, user)
            result = dict(user)
            result["user_id"] = result.pop("id")
            values = dict(changes or {})
            if "full_name" in values:
                result["full_name"] = values.pop("full_name")
                db.execute(
                    update(users)
                    .where(users.c.id == uid)
                    .values(full_name=result["full_name"])
                )
            if changes:
                db.execute(
                    update(profiles)
                    .where(profiles.c.user_id == uid)
                    .values(**values, updated_at=datetime.now(UTC))
                )
                row = (
                    db.execute(select(profiles).where(profiles.c.user_id == uid))
                    .mappings()
                    .one()
                )
            result.update(row)
            relative = result.pop("picture_path")
            path = self.store.reconcile(uid, result.pop("picture_version"))
            result["profile_picture_url"] = f"/media/{relative}" if path else None
            return result

    def set_picture(self, uid, content):
        with self.transaction(uid) as (db, user):
            row = self._profile(db, uid, user)
            self.store.reconcile(uid, row["picture_version"])
            version = self.store.stage(uid, content) if content is not None else None
            if version or row["picture_path"]:
                db.execute(
                    update(profiles)
                    .where(profiles.c.user_id == uid)
                    .values(
                        picture_path=f"profile/{uid}/profile.webp" if version else None,
                        picture_version=version,
                        updated_at=datetime.now(UTC),
                    )
                )
        # Re-read under the lock after commit, including after a competing write.
        return self.details(uid)

    def picture(self, uid):
        with self.transaction(uid) as (db, user):
            row = self._profile(db, uid, user)
            path = self.store.reconcile(uid, row["picture_version"])
            if not path:
                raise HTTPException(404, "Picture unavailable")
            return path.read_bytes()

    def clean_media(self):
        if not self.store.root.exists():
            return
        for directory in self.store.root.iterdir():
            try:
                uid = directory.name
                if not directory.is_dir() or self.store.directory(uid) != directory:
                    continue
                with self.transaction(uid) as (db, user):
                    version = (
                        db.scalar(
                            select(profiles.c.picture_version).where(
                                profiles.c.user_id == uid
                            )
                        )
                        if user
                        else None
                    )
                    self.store.reconcile(uid, version)
            except (ValueError, OSError, HTTPException):
                logger.warning("Could not reconcile a profile directory")

    def delete_profile(self, db, uid):
        db.execute(delete(profiles).where(profiles.c.user_id == uid))

    def clean_deleted_account_picture(self, uid):
        try:
            self.store.reconcile(uid, None)
        except OSError:
            # The periodic orphan cleanup retries after the database commit.
            logger.warning("Profile picture cleanup deferred")
