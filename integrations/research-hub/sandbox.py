"""Small, fixed protocol executed inside the offline job container only."""

import json
import re
import sys
from pathlib import Path

from pypdf import PdfReader

ROOT = Path("/work")
JOB = ROOT / "job"
LIMIT = 16 * 1024 * 1024


def pdf_info(path):
    pdf = PdfReader(path)
    if pdf.is_encrypted:
        raise ValueError("PDF có mật khẩu. Hãy cung cấp bản được phép đọc.")
    count = len(pdf.pages)
    if not 1 <= count <= 100:
        raise ValueError("Mỗi tài liệu hỗ trợ từ 1 đến 100 trang.")
    if not any((page.extract_text() or "").strip() for page in pdf.pages):
        raise ValueError("PDF scan không có lớp văn bản. Hãy dùng PDF có chữ hoặc nguồn LaTeX.")
    info = pdf.metadata
    return {
        "pages": count,
        "title": str(info.title or "")[:240] if info else "",
        "author": str(info.author or "")[:400] if info else "",
    }


def sheets():
    records = []
    for sheet in sorted((JOB / "read").glob("*.md")):
        if not re.fullmatch(r"\d+\.md", sheet.name):
            raise ValueError("Tên sheet không hợp lệ.")
        for line in sheet.read_text().splitlines():
            match = re.fullmatch(r"(s\d+) (.+)", line)
            if match and not re.fullmatch(r"= s\d+", match[2]):
                records.append({"id": match[1], "text": match[2], "sheet": sheet.stem})
            elif line.startswith("  ~ ") and records:
                records[-1]["context"] = (records[-1].get("context", "") + " " + line.strip())[
                    :1200
                ]
    if not records or len(records) > 2500 or sum(len(r["text"]) for r in records) > 500000:
        raise ValueError("Tài liệu trống hoặc vượt giới hạn 2.500 đoạn / 500.000 ký tự.")
    return records


def main():
    command = sys.argv[1]
    if command in {"original", "tex"}:
        data = sys.stdin.buffer.read(LIMIT + 1)
        if not data or len(data) > LIMIT:
            raise ValueError("Nguồn vượt giới hạn 16 MB hoặc trống.")
        path = ROOT / ("original.pdf" if command == "original" else "source.tex")
        path.write_bytes(data)
        return pdf_info(path) if command == "original" else {}
    if command == "sheets":
        terms = json.load(sys.stdin)
        (JOB / "terms.md").write_text(
            "field: finance and scientific research\n\n## Terms\n\n"
            "| term | translation | note |\n|---|---|---|\n"
            + "".join(f"| {key} | {val} |  |\n" for key, val in terms.items())
            + "\n## Expressions\n"
        )
        return sheets()
    if command == "answers":
        payload = json.load(sys.stdin)
        for row in payload:
            if not re.fullmatch(r"s\d+", row["id"]) or not re.fullmatch(r"\d+", row["sheet"]):
                raise ValueError("Định danh đoạn không hợp lệ.")
            value = " ".join(row["translation"].split())
            if not value:
                raise ValueError("Bản dịch bị trống.")
            with (JOB / "out" / (row["sheet"] + ".txt")).open("a") as out:
                out.write(row["id"] + " " + value + "\n")
        return {}
    if command == "build_report":
        report = json.loads((JOB / "report.json").read_text())
        return {
            "kept": report.get("kept_reasons") or {},
            "layout": (report.get("pdf_report") or {}).get("kept", [])[:30],
        }
    if command == "result":
        path = ROOT / "translated.pdf"
        if not path.is_file() or path.stat().st_size > 32 * 1024 * 1024:
            raise ValueError("Không có PDF kết quả hợp lệ hoặc vượt 32 MB.")
        info = pdf_info(path)

        def words(file):
            return " ".join(
                " ".join((page.extract_text() or "") for page in PdfReader(file).pages).split()
            )

        if words(path) == words(ROOT / "original.pdf"):
            raise ValueError(
                "PDF đầu ra vẫn chứa nguyên văn bản gốc. Hãy dùng nguồn LaTeX hoặc PDF khác."
            )
        return info
    raise ValueError("Lệnh không hợp lệ.")


if __name__ == "__main__":
    try:
        print(json.dumps(main(), ensure_ascii=False))
    except (ValueError, OSError) as exc:
        print(json.dumps({"error": str(exc)[:300]}))
        sys.exit(1)
