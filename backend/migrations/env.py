from alembic import context
from sqlalchemy import create_engine

from app.auth.schema import metadata
from app.core.config import Settings

with create_engine(
    Settings().database_url, hide_parameters=True
).connect() as connection:
    context.configure(connection=connection, target_metadata=metadata)
    with context.begin_transaction():
        context.run_migrations()
