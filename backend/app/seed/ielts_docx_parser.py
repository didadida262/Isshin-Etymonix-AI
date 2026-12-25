"""Parse 雅思核心词库 docx (Chapter N-标题 + word-per-line)."""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET

W_NS = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
CHAPTER_RE = re.compile(
    r"^Chapter\s+(\d+)\s*[-–—]?\s*(.*)$",
    re.IGNORECASE,
)

# Older docx drafts labeled splits as "… - 1/2"; current 汇总.docx already
# uses thematic titles. Keep aliases so a leftover numbered header still maps.
TITLE_ALIASES: dict[str, str] = {
    "学校教育-1": "学校教育",
    "学校教育 - 1": "学校教育",
    "学校教育–1": "学校教育",
    "学校教育—1": "学校教育",
    "学校教育-2": "学业研习",
    "学校教育 - 2": "学业研习",
    "学校教育–2": "学业研习",
    "学校教育—2": "学业研习",
    "身心健康 - 1": "身体机能",
    "身心健康-1": "身体机能",
    "身心健康 – 1": "身体机能",
    "身心健康 — 1": "身体机能",
    "身心健康 - 2": "性格品质",
    "身心健康-2": "性格品质",
    "身心健康 – 2": "性格品质",
    "身心健康 — 2": "性格品质",
}


@dataclass(frozen=True)
class IeltsChapter:
    """One IELTS unit card.

    ``unit_no`` is the unique sequential id used in seed JSON / DB (1..N in
    document order). ``chapter_no`` is the Chapter N label from the docx
    header — split chapters like "Chapter 21-… - 1/2" share chapter_no but
    get distinct unit_no so each becomes its own unit card.
    """

    unit_no: int
    chapter_no: int
    title: str
    words: list[str]


def iter_docx_paragraphs(path: Path) -> list[str]:
    with ZipFile(path) as zf:
        xml = zf.read("word/document.xml")
    root = ET.fromstring(xml)
    paras: list[str] = []
    for p in root.iter(f"{W_NS}p"):
        texts = [t.text or "" for t in p.iter(f"{W_NS}t")]
        line = "".join(texts).strip()
        if line:
            paras.append(line)
    return paras


def parse_ielts_paragraphs(paras: list[str]) -> list[IeltsChapter]:
    chapters: list[IeltsChapter] = []
    current_no: int | None = None
    current_title = ""
    current_words: list[str] = []

    def flush() -> None:
        nonlocal current_no, current_title, current_words
        if current_no is None:
            return
        # de-dupe while preserving order
        seen: set[str] = set()
        unique: list[str] = []
        for w in current_words:
            key = w.casefold()
            if key in seen:
                continue
            seen.add(key)
            unique.append(w)
        # Document order → unique unit cards (supports Chapter 5/21 splits)
        unit_no = len(chapters) + 1
        chapters.append(
            IeltsChapter(
                unit_no=unit_no,
                chapter_no=current_no,
                title=current_title or f"Chapter {current_no}",
                words=unique,
            )
        )
        current_no = None
        current_title = ""
        current_words = []

    for line in paras:
        m = CHAPTER_RE.match(line)
        if m:
            flush()
            current_no = int(m.group(1))
            title = (m.group(2) or "").strip()
            # normalize "自然地理" from "1-自然地理" leftovers
            title = re.sub(r"^\d+\s*[-–—]\s*", "", title).strip() or title
            title = TITLE_ALIASES.get(title, title)
            current_title = title
            current_words = []
            continue
        if current_no is None:
            continue
        word = line.strip()
        if not word:
            continue
        # bare "chapter" is a vocab word in 学校教育, not a header
        current_words.append(word)

    flush()
    # Keep document order (do not collapse split chapters by chapter_no)
    return chapters


def parse_ielts_docx(path: Path) -> list[IeltsChapter]:
    return parse_ielts_paragraphs(iter_docx_paragraphs(path))


def chapter_to_seed_payload(chapter: IeltsChapter) -> list[dict]:
    """One synthetic root so words fit the existing Unit→Root→Word schema."""
    return [
        {
            "root": "_flat",
            "rootMeaning": "",
            "rootNote": None,
            "words": [{"word": w, "definition": ""} for w in chapter.words],
        }
    ]


def resolve_ielts_docx_path(*candidates: Path) -> Path | None:
    for path in candidates:
        if path is not None and path.is_file():
            return path
    return None
