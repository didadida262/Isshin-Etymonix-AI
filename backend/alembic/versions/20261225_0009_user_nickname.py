"""user nickname, defaulting to email

Revision ID: 20261225_0009
Revises: 20261225_0008
Create Date: 2026-12-25

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261225_0009"
down_revision: Union[str, None] = "20261225_0008"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("nickname", sa.String(length=320), nullable=True))
    op.execute("UPDATE users SET nickname = email WHERE nickname IS NULL OR btrim(nickname) = ''")
    op.alter_column("users", "nickname", existing_type=sa.String(length=320), nullable=False)


def downgrade() -> None:
    op.drop_column("users", "nickname")
