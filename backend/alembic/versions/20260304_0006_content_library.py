"""content units library + unit_no for IELTS

Revision ID: 20260304_0006
Revises: 20260302_0005
Create Date: 2026-03-04

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20260304_0006"
down_revision: Union[str, None] = "20260302_0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "content_units",
        sa.Column(
            "library",
            sa.String(length=32),
            nullable=False,
            server_default="weixiaolv",
        ),
    )
    op.add_column(
        "content_units",
        sa.Column(
            "unit_no",
            sa.Integer(),
            nullable=False,
            server_default="1",
        ),
    )
    op.execute(sa.text("UPDATE content_units SET unit_no = id WHERE library = 'weixiaolv'"))
    op.create_index(
        op.f("ix_content_units_library"), "content_units", ["library"], unique=False
    )
    op.create_unique_constraint(
        "uq_content_units_library_unit_no",
        "content_units",
        ["library", "unit_no"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_content_units_library_unit_no", "content_units", type_="unique"
    )
    op.drop_index(op.f("ix_content_units_library"), table_name="content_units")
    op.drop_column("content_units", "unit_no")
    op.drop_column("content_units", "library")
