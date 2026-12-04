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


@dataclass(frozen=True)
class IeltsChapter:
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
        chapters.append(
            IeltsChapter(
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
            current_title = title
            current_words = []
            continue
        if current_no is None:
            continue
        word = line.strip()
        if not word:
            continue
        # bare "chapter" is a vocab word in Ch5, not a header
        current_words.append(word)

    flush()
    chapters.sort(key=lambda c: c.chapter_no)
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
