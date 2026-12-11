#!/usr/bin/env python3
"""Remap buggy iOS IELTS study unit_ids (bare 1..N) → 1000+N.

PC / fixed iOS store IELTS as content id (IELTS_ID_BASE + unit_no).
Old iOS wrote unit_no only, which collides with 韦小绿 ids.

Heuristic: for rounds with unit_id in 1..30, compare answer words against
IELTS chapter N vs 韦小绿 unit N; if IELTS wins, rewrite unit_id.

Usage (inside api container or local venv):
  python scripts/fix_ios_ielts_unit_ids.py --dry-run
  python scripts/fix_ios_ielts_unit_ids.py
"""

from __future__ import annotations

import argparse
from collections import defaultdict

from sqlalchemy import select, update

from app.core.database import SessionLocal
from app.models.answer_record import AnswerRecord
from app.models.content_unit import IELTS_ID_BASE, ContentUnit
from app.models.content_word import ContentWord
from app.models.content_root import ContentRoot
from app.models.study_round import StudyRound


def _words_for_unit(db, unit_pk: int) -> set[str]:
    # Words attached via roots
    via_roots = set(
        db.scalars(
            select(ContentWord.word)
            .join(ContentRoot, ContentWord.root_id == ContentRoot.id)
            .where(ContentRoot.unit_id == unit_pk)
        ).all()
    )
    # Flat IELTS words may also live with root pointing to unit — same path.
    return {w.strip().lower() for w in via_roots if w}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--email", default=None, help="Limit to one user email")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        # Build word sets for weixiaolv 1..30 and ielts 1001..1030
        wx_words: dict[int, set[str]] = {}
        ielts_words: dict[int, set[str]] = {}
        units = list(db.scalars(select(ContentUnit)).all())
        for u in units:
            if u.library == "weixiaolv" and 1 <= u.id <= 30:
                wx_words[u.id] = _words_for_unit(db, u.id)
            if u.library == "ielts":
                no = u.unit_no
                if 1 <= no <= 30:
                    ielts_words[no] = _words_for_unit(db, u.id)

        q = select(StudyRound).where(
            StudyRound.unit_id >= 1,
            StudyRound.unit_id <= 30,
        )
        if args.email:
            from app.models.user import User

            user = db.scalar(select(User).where(User.email == args.email))
            if not user:
                print(f"user not found: {args.email}")
                return
            q = q.where(StudyRound.user_id == user.id)

        rounds = list(db.scalars(q).all())
        remapped = 0
        skipped = 0

        for rnd in rounds:
            n = int(rnd.unit_id)
            answers = list(
                db.scalars(
                    select(AnswerRecord).where(AnswerRecord.round_id == rnd.id)
                ).all()
            )
            if not answers:
                skipped += 1
                continue

            ans_words = {a.word.strip().lower() for a in answers if a.word}
            ielts_hit = len(ans_words & ielts_words.get(n, set()))
            wx_hit = len(ans_words & wx_words.get(n, set()))

            # Prefer IELTS when it matches at least as well and has any hit,
            # or when weixiaolv has zero hits and IELTS has some.
            if ielts_hit == 0:
                skipped += 1
                continue
            if wx_hit > ielts_hit:
                skipped += 1
                continue

            new_id = IELTS_ID_BASE + n
            print(
                f"round {rnd.id} user={rnd.user_id} {n} → {new_id} "
                f"(ielts_hit={ielts_hit} wx_hit={wx_hit} answers={len(answers)})"
            )
            if not args.dry_run:
                rnd.unit_id = new_id
                for a in answers:
                    a.unit_id = new_id
            remapped += 1

        if not args.dry_run:
            db.commit()
        print(f"{'dry-run ' if args.dry_run else ''}remapped={remapped} skipped={skipped}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
