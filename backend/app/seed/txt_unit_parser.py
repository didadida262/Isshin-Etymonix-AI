"""Parse hand-written UniteN.txt drafts into seed JSON root groups."""

from __future__ import annotations

import re
from pathlib import Path

UNIT_HEADER_RE = re.compile(
    r"^\s*Unit[e]?\s*(?P<num>\d+)\s*$",
    re.IGNORECASE,
)
# Root line: BENE：meaning "well"  |  DUC/DUCT: to lead  |  CRIM: fault or crime
ROOT_LINE_RE = re.compile(
    r"^\s*(?P<root>[A-Za-z][A-Za-z0-9+/\-]{0,31})\s*[:：]\s*(?P<body>.*)\s*$"
)
WORD_LINE_RE = re.compile(
    r"^\s*-\s*(?P<word>.+?)\s*[:：]\s*(?P<body>.*)\s*$"
)
SECTION_LINE_RE = re.compile(
    r"^\s*(?P<title>[A-Za-z][A-Za-z0-9 ,'-]{2,80})\s*$"
)


def _strip_quotes(s: str) -> str:
    s = s.strip()
    if len(s) >= 2 and s[0] == s[-1] and s[0] in "'\"“”‘’":
        return s[1:-1].strip()
    # mismatched curly/smart quotes
    for a, b in (('"', '"'), ("'", "'"), ("“", "”"), ("‘", "’")):
        if s.startswith(a) and s.endswith(b):
            return s[len(a) : -len(b)].strip()
    return s


def _parse_root_body(body: str) -> tuple[str, str | None]:
    """Return (rootMeaning, rootNote)."""
    text = body.strip()
    if not text:
        return "", None

    lowered = text.lower()
    if lowered.startswith("meaning"):
        text = text[7:].strip()
        if text.startswith(":") or text.startswith("："):
            text = text[1:].strip()

    # Quoted meaning first (may contain commas)
    m = re.match(r"""^[“"']([^“”"']+)[”"']\s*(?P<rest>.*)$""", text)
    if m:
        meaning = m.group(1).strip()
        rest = m.group("rest").strip()
        if rest.startswith(","):
            rest = rest[1:].strip()
        # e.g. "throw" or "hurl"
        if rest.lower().startswith("or "):
            or_m = re.match(
                r"""^or\s+[“"']([^“”"']+)[”"']\s*(?P<tail>.*)$""",
                rest,
                re.IGNORECASE,
            )
            if or_m:
                meaning = f"{meaning} or {or_m.group(1).strip()}"
                rest = or_m.group("tail").strip()
                if rest.startswith(","):
                    rest = rest[1:].strip()
        note = rest or None
        return meaning, note

    # Unquoted: split first comma into meaning / note
    if "," in text:
        left, right = text.split(",", 1)
        return _strip_quotes(left), right.strip() or None
    return _strip_quotes(text), None


def _section_root_key(title: str) -> str:
    parts = re.findall(r"[A-Za-z]+", title)
    if not parts:
        return "SECTION"
    # "Words from Mythology" → MYTHOLOGY
    return parts[-1].upper()


def parse_unit_txt(text: str) -> tuple[int | None, list[dict]]:
    """Parse unit draft text → (unit_id|None, roots payload)."""
    unit_id: int | None = None
    roots: list[dict] = []
    current: dict | None = None
    last_word: dict | None = None

    def ensure_root(root: str, meaning: str, note: str | None) -> None:
        nonlocal current, last_word
        current = {
            "root": root.strip(),
            "rootMeaning": meaning.strip(),
            "rootNote": note.strip() if note else None,
            "words": [],
        }
        roots.append(current)
        last_word = None

    for raw in text.splitlines():
        line = raw.rstrip()
        if not line.strip():
            continue

        header = UNIT_HEADER_RE.match(line)
        if header:
            unit_id = int(header.group("num"))
            continue

        word_m = WORD_LINE_RE.match(line)
        if word_m and current is not None:
            word = word_m.group("word").strip()
            definition = word_m.group("body").strip()
            last_word = {"word": word, "definition": definition}
            current["words"].append(last_word)
            continue

        root_m = ROOT_LINE_RE.match(line)
        if root_m:
            meaning, note = _parse_root_body(root_m.group("body"))
            ensure_root(root_m.group("root").upper(), meaning, note)
            continue

        # Thematic section without colon, e.g. "Words from Mythology"
        section_m = SECTION_LINE_RE.match(line)
        if section_m and not line.strip().startswith("-"):
            title = section_m.group("title").strip()
            # Avoid treating continuation prose as a section
            if last_word is not None and not title[:1].isupper():
                last_word["definition"] = (
                    f"{last_word['definition']} {title}".strip()
                )
                continue
            ensure_root(_section_root_key(title), title, None)
            continue

        # Continuation of previous word definition
        if last_word is not None and current is not None:
            last_word["definition"] = (
                f"{last_word['definition']} {line.strip()}".strip()
            )

    # Drop empty roots
    roots = [r for r in roots if r["root"] and r["words"]]
    return unit_id, roots


def parse_unit_file(path: Path) -> tuple[int, list[dict]]:
    text = path.read_text(encoding="utf-8")
    unit_id, roots = parse_unit_txt(text)
    if unit_id is None:
        m = re.search(r"(\d+)", path.stem)
        if not m:
            raise ValueError(f"Cannot infer unit id from {path.name}")
        unit_id = int(m.group(1))
    if not roots:
        raise ValueError(f"No roots parsed from {path}")
    return unit_id, roots


def discover_unit_txt_files(resources_dir: Path) -> list[Path]:
    files = sorted(resources_dir.glob("Unite*.txt")) + sorted(
        resources_dir.glob("Unit*.txt")
    )
    # de-dupe while preserving order
    seen: set[Path] = set()
    out: list[Path] = []
    for p in files:
        rp = p.resolve()
        if rp in seen:
            continue
        seen.add(rp)
        out.append(p)
    return out
