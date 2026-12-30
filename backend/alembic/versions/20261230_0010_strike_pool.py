"""strike mode and monthly wrong-word pool

Revision ID: 20261230_0010
Revises: 20261225_0009
Create Date: 2026-12-30

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "20261230_0010"
down_revision: Union[str, None] = "20261225_0009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "study_rounds",
        sa.Column("mode", sa.String(length=16), nullable=False, server_default="full"),
    )
    op.add_column(
        "study_rounds",
        sa.Column(
            "tz_offset_minutes",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),
    )
    op.execute(
        "UPDATE study_rounds SET mode = CASE WHEN max_rounds <= 5 THEN 'sprint' ELSE 'full' END"
    )

    op.create_table(
        "unit_wrong_pool_months",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("unit_id", sa.Integer(), nullable=False),
        sa.Column("month_key", sa.String(length=7), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id",
            "unit_id",
            "month_key",
            name="uq_unit_wrong_pool_months_user_unit_month",
        ),
    )
    op.create_index(
        "ix_unit_wrong_pool_months_user_id",
        "unit_wrong_pool_months",
        ["user_id"],
    )

    op.create_table(
        "unit_wrong_pool_words",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("unit_id", sa.Integer(), nullable=False),
        sa.Column("month_key", sa.String(length=7), nullable=False),
        sa.Column("word", sa.String(length=128), nullable=False),
        sa.Column("word_key", sa.String(length=128), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id",
            "unit_id",
            "month_key",
            "word_key",
            name="uq_unit_wrong_pool_words_user_unit_month_word",
        ),
    )
    op.create_index(
        "ix_unit_wrong_pool_words_user_id",
        "unit_wrong_pool_words",
        ["user_id"],
    )
    op.create_index(
        "ix_unit_wrong_pool_words_unit_id",
        "unit_wrong_pool_words",
        ["unit_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_unit_wrong_pool_words_unit_id", table_name="unit_wrong_pool_words")
    op.drop_index("ix_unit_wrong_pool_words_user_id", table_name="unit_wrong_pool_words")
    op.drop_table("unit_wrong_pool_words")
    op.drop_index("ix_unit_wrong_pool_months_user_id", table_name="unit_wrong_pool_months")
    op.drop_table("unit_wrong_pool_months")
    op.drop_column("study_rounds", "tz_offset_minutes")
    op.drop_column("study_rounds", "mode")
