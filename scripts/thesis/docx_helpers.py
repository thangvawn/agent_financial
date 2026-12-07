"""Helper functions for converting thesis Markdown & PNG assets to styled DOCX."""
from __future__ import annotations

import re
from pathlib import Path

from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Inches, Pt, RGBColor
from PIL import Image

from math_renderer import clean_inline_math, render_display_equation

INLINE_RE = re.compile(r"(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)")


def configure_document(doc) -> None:
    """Configure margins, default font, and heading styles for thesis DOCX."""
    for sec in doc.sections:
        sec.top_margin = Inches(0.85)
        sec.bottom_margin = Inches(0.85)
        sec.left_margin = Inches(1.1)
        sec.right_margin = Inches(0.85)
    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(12)
    normal.paragraph_format.line_spacing = 1.25
    normal.paragraph_format.space_after = Pt(5)
    for level, size, color in [(1, 16, (15, 45, 95)), (2, 14, (25, 65, 130)), (3, 12.5, (35, 80, 145))]:
        st = doc.styles[f"Heading {level}"]
        st.font.name = "Times New Roman"
        st.font.size = Pt(size)
        st.font.bold = True
        st.font.color.rgb = RGBColor(*color)


def add_inline_runs(paragraph, text: str) -> None:
    """Render bold, italic, Unicode math, and inline code runs cleanly into a paragraph."""
    cleaned = clean_inline_math(text)
    cleaned = re.sub(r"\[([^\]]+)\]\((https?://[^)]+)\)", r"\1 (\2)", cleaned)
    pos = 0
    for m in INLINE_RE.finditer(cleaned):
        if m.start() > pos:
            paragraph.add_run(cleaned[pos : m.start()])
        tok = m.group(0)
        if tok.startswith("**") and tok.endswith("**"):
            r = paragraph.add_run(tok[2:-2])
            r.bold = True
        elif tok.startswith("`") and tok.endswith("`"):
            r = paragraph.add_run(tok[1:-1])
            r.font.name = "Courier New"
            r.font.size = Pt(10.5)
        elif tok.startswith("*") and tok.endswith("*"):
            r = paragraph.add_run(tok[1:-1])
            r.italic = True
        pos = m.end()
    if pos < len(cleaned):
        paragraph.add_run(cleaned[pos:])


def add_code_block(doc, lines: list[str]) -> None:
    """Insert a shaded monospace code block."""
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0.2)
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.05
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="F3F4F6"/>')
    p._p.get_or_add_pPr().append(shd)
    r = p.add_run("\n".join(lines))
    r.font.name = "Courier New"
    r.font.size = Pt(9.5)


def add_markdown_table(doc, table_lines: list[str]) -> None:
    """Parse Markdown pipe table lines and create a styled Word table."""
    rows_raw: list[list[str]] = []
    for idx, ln in enumerate(table_lines):
        cells = [c.strip() for c in ln.strip().strip("|").split("|")]
        if idx == 1 and all(set(c) <= set("-: ") for c in cells):
            continue
        rows_raw.append(cells)
    if not rows_raw:
        return
    cols = max(len(r) for r in rows_raw)
    tbl = doc.add_table(rows=len(rows_raw), cols=cols)
    tbl.style = "Table Grid"
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    for r_i, row in enumerate(rows_raw):
        for c_i in range(cols):
            val = row[c_i] if c_i < len(row) else ""
            cell = tbl.cell(r_i, c_i)
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.1
            add_inline_runs(p, val)
            for run in p.runs:
                run.font.size = Pt(10)
                if r_i == 0:
                    run.bold = True
            if r_i == 0:
                shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="E8EEF7"/>')
                cell._tc.get_or_add_tcPr().append(shd)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def add_image_with_caption(doc, chapter_path: Path, rel_img: str, caption: str) -> None:
    """Resolve image relative to chapter file and embed fitted to Word page bounds."""
    img_path = (chapter_path.parent / rel_img).resolve()
    if not img_path.exists():
        p = doc.add_paragraph(f"[Thiếu ảnh: {rel_img} — {caption}]")
        p.runs[0].italic = True
        return
    with Image.open(img_path) as im:
        w_px, h_px = im.size
    max_w_in, max_h_in = 6.2, 8.1
    ratio = h_px / max(w_px, 1)
    width_in = max_w_in
    if width_in * ratio > max_h_in:
        width_in = max_h_in / ratio
    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_before = Pt(6)
    p_img.paragraph_format.space_after = Pt(2)
    p_img.add_run().add_picture(str(img_path), width=Inches(width_in))
    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_after = Pt(8)
    rc = p_cap.add_run(caption)
    rc.italic = True
    rc.font.size = Pt(10.5)


def add_equation_image(doc, latex: str, eq_dir: Path, eq_num: str | None = None) -> None:
    """Render display LaTeX formula as STIX PNG and embed centered at matching text scale."""
    eq_path = render_display_equation(latex, eq_dir, eq_num=eq_num)
    with Image.open(eq_path) as im:
        w_px, _ = im.size
    width_in = min(6.0, max(1.8, w_px / 260.0))
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(6)
    p.add_run().add_picture(str(eq_path), width=Inches(width_in))


def add_title_cover(doc) -> None:
    """Create a clean formal thesis title section on page 1."""
    for text, size, bold, after in [
        ("BÁO CÁO ĐỒ ÁN / LUẬN VĂN TỐT NGHIỆP", 16, True, 8),
        ("NORTHSTAR FINANCE LAB", 20, True, 6),
        ("Nền tảng phân tích rủi ro định lượng, học tập tài chính và mô phỏng giao dịch chứng khoán Việt Nam tích hợp hệ đa tác tử AI giải thích được", 13, True, 18),
        ("Tài liệu tổng hợp kiến trúc, lý thuyết, thiết kế hệ thống, thực nghiệm và bằng chứng kiểm chứng từ mã nguồn thực tế.", 11, False, 12),
    ]:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(after)
        r = p.add_run(text)
        r.font.size = Pt(size)
        r.bold = bold
        if not bold:
            r.italic = True
    doc.add_page_break()


def add_page_number_footer(doc) -> None:
    """Attach centered dynamic page numbering to the document footer."""
    footer = doc.sections[0].footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), "PAGE")
    p._p.append(fld)
