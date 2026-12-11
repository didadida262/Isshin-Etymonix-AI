from __future__ import annotations

from datetime import datetime
from html import escape
from uuid import UUID

from app.models.answer_record import AnswerRecord
from app.models.study_round import StudyRound


def _is_wrong(verdict: str) -> bool:
    return "正确" not in (verdict or "")


def _stamp(dt: datetime | None) -> str:
    if dt is None:
        return "unknown"
    return dt.strftime("%Y%m%d_%H%M")


def build_wrong_words_doc(
    *,
    round_: StudyRound,
    answers: list[AnswerRecord],
    lang: str = "zh",
) -> tuple[bytes, str, int]:
    """
    Build a Word-openable .doc (HTML Word) of wrong answers in a round.
    Returns (file_bytes, filename, wrong_count).
    """
    wrong = [a for a in answers if _is_wrong(a.verdict)]
    zh = lang != "en"
    unit_id = round_.unit_id
    count = len(wrong)

    title = (
        f"Unit {unit_id} · 错误词导出（{count}）"
        if zh
        else f"Unit {unit_id} · Wrong words ({count})"
    )
    col_no = "题号" if zh else "#"
    col_word = "单词" if zh else "Word"
    col_root = "词根" if zh else "Root"
    col_def = "标准释义" if zh else "Definition"
    col_answer = "你的回答" if zh else "Your answer"
    col_feedback = "评语" if zh else "Feedback"
    empty = "—"

    rows: list[str] = []
    for i, a in enumerate(wrong, start=1):
        root_line = " · ".join(x for x in (a.root, a.root_meaning) if x) or empty
        rows.append(
            "<tr>"
            f'<td style="border:1px solid #ccc;padding:8px;vertical-align:top;">{i}'
            f'<br/><span style="color:#888;font-size:11px;">Q{a.round_no}</span></td>'
            f'<td style="border:1px solid #ccc;padding:8px;vertical-align:top;font-weight:600;">'
            f"{escape(a.word)}</td>"
            f'<td style="border:1px solid #ccc;padding:8px;vertical-align:top;">'
            f"{escape(root_line)}</td>"
            f'<td style="border:1px solid #ccc;padding:8px;vertical-align:top;">'
            f"{escape(a.definition or empty)}</td>"
            f'<td style="border:1px solid #ccc;padding:8px;vertical-align:top;">'
            f"{escape(a.user_explanation or empty)}</td>"
            f'<td style="border:1px solid #ccc;padding:8px;vertical-align:top;">'
            f"{escape(a.feedback or empty)}</td>"
            "</tr>"
        )

    started = round_.started_at.isoformat() if round_.started_at else ""
    html = f"""<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>{escape(title)}</title>
<!--[if gte mso 9]><xml>
 <w:WordDocument>
  <w:View>Print</w:View>
  <w:Zoom>100</w:Zoom>
 </w:WordDocument>
</xml><![endif]-->
<style>
  body {{ font-family: "PingFang SC","Microsoft YaHei",Arial,sans-serif; font-size: 12pt; color: #111; }}
  h1 {{ font-size: 18pt; margin: 0 0 8pt; }}
  p.meta {{ color: #555; font-size: 10pt; margin: 0 0 16pt; }}
  table {{ border-collapse: collapse; width: 100%; }}
  th {{ border: 1px solid #999; background: #f3f4f6; padding: 8px; text-align: left; font-size: 11pt; }}
</style>
</head>
<body>
  <h1>{escape(title)}</h1>
  <p class="meta">{escape(started)} · Unit {unit_id}</p>
  <table>
    <thead>
      <tr>
        <th>{col_no}</th>
        <th>{col_word}</th>
        <th>{col_root}</th>
        <th>{col_def}</th>
        <th>{col_answer}</th>
        <th>{col_feedback}</th>
      </tr>
    </thead>
    <tbody>
      {"".join(rows)}
    </tbody>
  </table>
</body>
</html>
"""
    # BOM helps Word detect UTF-8
    payload = ("\ufeff" + html).encode("utf-8")
    filename = f"etymonix_wrong_u{unit_id}_{_stamp(round_.started_at)}.doc"
    return payload, filename, count
