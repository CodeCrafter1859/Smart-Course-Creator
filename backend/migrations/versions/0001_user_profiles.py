"""Add profiles to the existing authentication schema."""

from alembic import op

revision = "0001_user_profiles"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
CREATE TABLE IF NOT EXISTS user_profiles (
    user_id varchar(36) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    bio varchar(2000),
    date_of_birth date,
    gender varchar(100),
    country varchar(100),
    state varchar(100),
    occupation varchar(200),
    picture_path varchar(100),
    picture_version varchar(32),
    updated_at timestamptz NOT NULL,
    CONSTRAINT profile_picture_pointer CHECK (
        (picture_path IS NULL AND picture_version IS NULL) OR
        (picture_path IS NOT NULL AND picture_version IS NOT NULL AND
         picture_path = 'profile/' || user_id || '/profile.webp')
    )
)
""")
    op.execute("""
INSERT INTO user_profiles (user_id, updated_at)
SELECT id, created_at FROM users ORDER BY id FOR UPDATE
ON CONFLICT (user_id) DO NOTHING
""")


def downgrade():
    op.drop_table("user_profiles")
