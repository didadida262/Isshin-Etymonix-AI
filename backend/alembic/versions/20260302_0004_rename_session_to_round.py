"""rename study_sessions to study_rounds and session_id to round_id

Revision ID: 20260302_0004
Revises: 20260302_0003
Create Date: 2026-03-02

"""

from typing import Sequence, Union

from alembic import op

revision: str = "20260302_0004"
down_revision: Union[str, None] = "20260302_0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint(
        "answer_records_session_id_fkey", "answer_records", type_="foreignkey"
    )
    op.drop_index(op.f("ix_answer_records_session_id"), table_name="answer_records")
    op.alter_column("answer_records", "session_id", new_column_name="round_id")

    op.rename_table("study_sessions", "study_rounds")
    op.drop_index(op.f("ix_study_sessions_user_id"), table_name="study_rounds")
    op.drop_index("ix_study_sessions_user_id_unit_id", table_name="study_rounds")
    op.create_index(
        op.f("ix_study_rounds_user_id"), "study_rounds", ["user_id"], unique=False
    )
    op.create_index(
        "ix_study_rounds_user_id_unit_id",
        "study_rounds",
        ["user_id", "unit_id"],
        unique=False,
    )

    op.create_foreign_key(
        "answer_records_round_id_fkey",
        "answer_records",
        "study_rounds",
        ["round_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index(
        op.f("ix_answer_records_round_id"),
        "answer_records",
        ["round_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_constraint(
        "answer_records_round_id_fkey", "answer_records", type_="foreignkey"
    )
    op.drop_index(op.f("ix_answer_records_round_id"), table_name="answer_records")
    op.alter_column("answer_records", "round_id", new_column_name="session_id")

    op.drop_index(op.f("ix_study_rounds_user_id"), table_name="study_rounds")
    op.drop_index("ix_study_rounds_user_id_unit_id", table_name="study_rounds")
    op.rename_table("study_rounds", "study_sessions")
    op.create_index(
        op.f("ix_study_sessions_user_id"), "study_sessions", ["user_id"], unique=False
    )
    op.create_index(
        "ix_study_sessions_user_id_unit_id",
        "study_sessions",
        ["user_id", "unit_id"],
        unique=False,
    )

    op.create_foreign_key(
        "answer_records_session_id_fkey",
        "answer_records",
        "study_sessions",
        ["session_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index(
        op.f("ix_answer_records_session_id"),
        "answer_records",
        ["session_id"],
        unique=False,
    )
