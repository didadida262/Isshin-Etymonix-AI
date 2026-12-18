#!/usr/bin/env python3
"""Shift IELTS study progress after inserting a unit card (Chapter 5 split).

When a new sequential unit is inserted at unit_no=6, content ids stay
``IELTS_ID_BASE + unit_no`` but old progress still points at pre-shift ids.
This remaps study_rounds / answer_records:

  unit_id >= 1006  →  unit_id + 1   (within IELTS band < 2000)

So old 科技发明@1006 moves to 1007, …, 时间日期@1023 → 1024, and 1006
is freed for the new 学业研习 card.

Usage:
  python scripts/shift_ielts_study_unit_ids.py --dry-run
  python scripts/shift_ielts_study_unit_ids.py
  python scripts/shift_ielts_study_unit_ids.py --force   # allow re-run / if 1024 already used
"""

from __future__ import annotations

import argparse
from collections import Counter

from sqlalchemy import func, select, update

from app.core.database import SessionLocal
from app.models.answer_record import AnswerRecord
from app.models.content_unit import IELTS_ID_BASE
from app.models.study_round import StudyRound

# Insert happened at unit_no 6 → first id that must move.
SHIFT_FROM = IELTS_ID_BASE + 6  # 1006
IELTS_ID_MAX = IELTS_ID_BASE + 999  # keep clear of other id spaces
# Before Ch5 split the last IELTS unit was 23 → 1023; after shift max progress id is 1024.
POST_SHIFT_SENTINEL = IELTS_ID_BASE + 24  # 1024


def _count_by_unit(db, model) -> Counter[int]:
    rows = db.execute(
        select(model.unit_id, func.count())
        .where(model.unit_id >= SHIFT_FROM, model.unit_id <= IELTS_ID_MAX)
        .group_by(model.unit_id)
        .order_by(model.unit_id)
    ).all()
    return Counter({int(uid): int(n) for uid, n in rows})


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Shift IELTS study unit_ids by +1 from 1006 upward"
    )
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument(
        "--force",
        action="store_true",
        help="Run even if unit_id>=1024 already has study rows (idempotency guard)",
    )
    parser.add_argument(
        "--from-id",
        type=int,
        default=SHIFT_FROM,
        help=f"Lowest IELTS unit_id to shift (default {SHIFT_FROM})",
    )
    args = parser.parse_args()
    shift_from = args.from_id

    db = SessionLocal()
    try:
        before_rounds = _count_by_unit(db, StudyRound)
        before_answers = _count_by_unit(db, AnswerRecord)

        sentinel_rounds = db.scalar(
            select(func.count()).select_from(StudyRound).where(
                StudyRound.unit_id >= POST_SHIFT_SENTINEL,
                StudyRound.unit_id <= IELTS_ID_MAX,
            )
        ) or 0

        print(f"shift_from={shift_from} dry_run={args.dry_run} force={args.force}")
        print(f"rounds by unit_id (>= {shift_from}): {dict(sorted(before_rounds.items()))}")
        print(
            f"answers by unit_id (>= {shift_from}): {dict(sorted(before_answers.items()))}"
        )
        print(f"rounds with unit_id>={POST_SHIFT_SENTINEL}: {sentinel_rounds}")

        if not before_rounds and not before_answers:
            print("nothing to shift")
            return 0

        if sentinel_rounds and not args.force:
            print(
                "ABORT: study rows already exist at/above "
                f"{POST_SHIFT_SENTINEL} — looks already shifted. "
                "Re-run with --force if you are sure."
            )
            return 2

        # Two-phase update avoids any in-place overlap while rows move up.
        temp = 10_000
        for model, label in ((StudyRound, "study_rounds"), (AnswerRecord, "answer_records")):
            r1 = db.execute(
                update(model)
                .where(model.unit_id >= shift_from, model.unit_id <= IELTS_ID_MAX)
                .values(unit_id=model.unit_id + temp)
            )
            r2 = db.execute(
                update(model)
                .where(
                    model.unit_id >= shift_from + temp,
                    model.unit_id <= IELTS_ID_MAX + temp,
                )
                .values(unit_id=model.unit_id - temp + 1)
            )
            print(
                f"{label}: park={r1.rowcount} finalize={r2.rowcount}"
            )

        after_rounds = _count_by_unit(db, StudyRound)
        after_answers = _count_by_unit(db, AnswerRecord)
        print(f"after rounds: {dict(sorted(after_rounds.items()))}")
        print(f"after answers: {dict(sorted(after_answers.items()))}")

        if args.dry_run:
            db.rollback()
            print("dry-run: rolled back")
        else:
            db.commit()
            print("committed")
        return 0
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
