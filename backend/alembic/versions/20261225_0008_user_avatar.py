"""user custom avatar

Revision ID: 20261225_0008
Revises: 20261224_0007
Create Date: 2026-12-25

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261225_0008"
down_revision: Union[str, None] = "20261224_0007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("avatar_bytes", sa.LargeBinary(), nullable=True))
    op.add_column(
        "users", sa.Column("avatar_content_type", sa.String(length=64), nullable=True)
    )
    op.add_column(
        "users",
        sa.Column("avatar_updated_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("users", "avatar_updated_at")
    op.drop_column("users", "avatar_content_type")
    op.drop_column("users", "avatar_bytes")
