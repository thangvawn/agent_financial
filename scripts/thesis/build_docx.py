"""Compile all thesis Markdown chapters and PNG assets into a single DOCX."""
from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.shared import Inches

from docx_helpers import (
    add_code_block,
    add_equation_image,
    add_image_with_caption,
    add_inline_runs,
    add_markdown_table,
    add_page_number_footer,
    add_title_cover,
    configure_document,
)

ROOT = Path(__file__).resolve().parents[2]
CHAPTERS_DIR = ROOT / "docs/thesis/chapters"
EQ_DIR = ROOT / "docs/thesis/assets/equations"
OUT_DOCX = ROOT / "docs/thesis/Northstar_Finance_Lab_Bao_Cao_Hoan_Thien.docx"

CHAPTER_ORDER = [
    "00_mo_dau.md",
    "01_chuong_1_ly_thuyet.md",
    "02_chuong_2_he_thong.md",
    "03_chuong_3_thuc_nghiem.md",
    "04_ket_luan.md",
    "05_tai_lieu_tham_khao.md",
    "06_phu_luc.md",
    "06_phu_luc_e_screenshots.md",
]

IMG_RE = re.compile(r"^!\[([^\]]*)\]\(([^)]+)\)\s*$")
NUM_LIST_RE = re.compile(r"^\s*\d+\.\s+(.*)$")


def render_markdown_file(doc: Document, md_path: Path, ch_prefix: str) -> int:
    """Render one Markdown file into the Word document and return embedded image count."""
    lines = md_path.read_text(encoding="utf-8").splitlines()
    i, n = 0, len(lines)
    img_count, eq_idx = 0, 0
    while i < n:
        line = lines[i]
        stripped = line.strip()
        if not stripped or stripped == "---":
            i += 1
            continue
        if stripped.startswith("$$") and stripped.endswith("$$") and len(stripped) > 4:
            eq_idx += 1
            add_equation_image(doc, stripped[2:-2], EQ_DIR, eq_num=f"{ch_prefix}.{eq_idx}" if ch_prefix else None)
            img_count += 1
            i += 1
            continue
        if stripped.startswith("```"):
            i += 1
            code_lines: list[str] = []
            while i < n and not lines[i].strip().startswith("```"):
                code_lines.append(lines[i])
                i += 1
            add_code_block(doc, code_lines)
            i += 1
            continue
        if stripped.startswith("|") and i + 1 < n and lines[i + 1].strip().startswith("|"):
            tbl_lines: list[str] = []
            while i < n and lines[i].strip().startswith("|"):
                tbl_lines.append(lines[i])
                i += 1
            add_markdown_table(doc, tbl_lines)
            continue
        img_m = IMG_RE.match(stripped)
        if img_m:
            add_image_with_caption(doc, md_path, img_m.group(2), img_m.group(1))
            img_count += 1
            i += 1
            continue
        if stripped.startswith("#### "):
            p = doc.add_heading(level=4)
            add_inline_runs(p, stripped[5:].strip())
        elif stripped.startswith("### "):
            p = doc.add_heading(level=3)
            add_inline_runs(p, stripped[4:].strip())
        elif stripped.startswith("## "):
            p = doc.add_heading(level=2)
            add_inline_runs(p, stripped[3:].strip())
        elif stripped.startswith("# "):
            p = doc.add_heading(level=1)
            add_inline_runs(p, stripped[2:].strip())
        elif stripped.startswith("> "):
            quote_lines = [stripped[2:]]
            while i + 1 < n and lines[i + 1].strip().startswith("> "):
                i += 1
                quote_lines.append(lines[i].strip()[2:])
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.35)
            add_inline_runs(p, " ".join(quote_lines))
        elif stripped.startswith(("- ", "* ")):
            p = doc.add_paragraph(style="List Bullet")
            add_inline_runs(p, stripped[2:].strip())
        elif NUM_LIST_RE.match(line):
            m = NUM_LIST_RE.match(line)
            p = doc.add_paragraph(style="List Number")
            add_inline_runs(p, m.group(1).strip())
        else:
            p = doc.add_paragraph()
            add_inline_runs(p, stripped)
        i += 1
    return img_count


def main() -> None:
    doc = Document()
    configure_document(doc)
    add_title_cover(doc)
    add_page_number_footer(doc)

    total_imgs = 0
    for idx, fname in enumerate(CHAPTER_ORDER):
        path = CHAPTERS_DIR / fname
        assert path.exists(), f"Missing chapter file: {path}"
        if idx > 0:
            doc.add_page_break()
        ch_num = fname.split("_", 1)[0].lstrip("0") or "0"
        total_imgs += render_markdown_file(doc, path, ch_num if fname.startswith(("01_", "02_", "03_")) else "")

    OUT_DOCX.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(OUT_DOCX))
    size_mb = OUT_DOCX.stat().st_size / (1024 * 1024)
    print(f"Built {OUT_DOCX} ({size_mb:.2f} MB), embedded {total_imgs} images across {len(CHAPTER_ORDER)} files.")


if __name__ == "__main__":
    main()
