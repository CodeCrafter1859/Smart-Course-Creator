"""Remove the unused profile state field."""

import sqlalchemy as sa
from alembic import op

revision = "0002_remove_profile_state"
down_revision = "0001_user_profiles"
branch_labels = None
depends_on = None


def upgrade():
    # Fresh databases may already have been created from the current metadata.
    op.execute("ALTER TABLE user_profiles DROP COLUMN IF EXISTS state")


def downgrade():
    # Dropped state values cannot be recovered by a schema rollback.
    op.add_column("user_profiles", sa.Column("state", sa.String(100), nullable=True))
