"""add definition/root_meaning to answer_records for study logs

Revision ID: 20260302_0003
Revises: 20260302_0002
Create Date: 2026-03-02

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20260302_0003"
down_revision: Union[str, None] = "20260302_0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "answer_records",
        sa.Column("definition", sa.Text(), nullable=False, server_default=""),
    )
    op.add_column(
        "answer_records",
        sa.Column("root_meaning", sa.Text(), nullable=False, server_default=""),
    )


def downgrade() -> None:
    op.drop_column("answer_records", "root_meaning")
    op.drop_column("answer_records", "definition")
