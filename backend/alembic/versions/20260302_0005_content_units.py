"""content units roots words + seed unite1/2

Revision ID: 20260302_0005
Revises: 20260302_0004
Create Date: 2026-03-02

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Session

revision: str = "20260302_0005"
down_revision: Union[str, None] = "20260302_0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "content_units",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=64), nullable=False),
        sa.Column(
            "is_published",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "content_roots",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("unit_id", sa.Integer(), nullable=False),
        sa.Column("root", sa.String(length=128), nullable=False),
        sa.Column("meaning", sa.Text(), nullable=False, server_default=""),
        sa.Column("note", sa.Text(), nullable=False, server_default=""),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.ForeignKeyConstraint(
            ["unit_id"], ["content_units.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_content_roots_unit_id"), "content_roots", ["unit_id"], unique=False
    )
    op.create_table(
        "content_words",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("root_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("word", sa.String(length=128), nullable=False),
        sa.Column("definition", sa.Text(), nullable=False, server_default=""),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.ForeignKeyConstraint(
            ["root_id"], ["content_roots.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_content_words_root_id"), "content_words", ["root_id"], unique=False
    )

    bind = op.get_bind()
    session = Session(bind=bind)
    from app.seed.load_units import seed_default_units

    seed_default_units(session)


def downgrade() -> None:
    op.drop_index(op.f("ix_content_words_root_id"), table_name="content_words")
    op.drop_table("content_words")
    op.drop_index(op.f("ix_content_roots_unit_id"), table_name="content_roots")
    op.drop_table("content_roots")
    op.drop_table("content_units")
