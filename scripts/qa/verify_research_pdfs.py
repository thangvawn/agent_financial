"""Inspect the two named CC BY acceptance papers after research_hub_e2e.mjs."""

import argparse
import hashlib
import json
import unicodedata
from pathlib import Path

import pypdfium2 as pdfium


def inspect(path):
    texts = []
    with pdfium.PdfDocument(path) as doc:
        count = len(doc)
        for page in doc:
            text_page = page.get_textpage()
            texts.append(text_page.get_text_bounded())
            text_page.close()
            page.close()
        page = doc[0]
        bitmap = page.render(scale=1)
        preview = bitmap.to_pil().copy()
        bitmap.close()
        page.close()
    return count, "".join(unicodedata.normalize("NFC", " ".join(texts)).split()), preview


def main(directory):
    records = []
    anchors = {
        "upload": ["c(E,F):=sup", "2020", "46C05", "47A05"],
        "arxiv": ["[Str98]", "(p,u1,", "BΣ"],
    }
    for scenario, samples in anchors.items():
        source_count, source, before = inspect(directory / f"{scenario}-original.pdf")
        result = directory / f"{scenario}-translated.pdf"
        count, target, after = inspect(result)
        preserved = {s: s in source and s in target for s in samples}
        if source == target or before.tobytes() == after.tobytes():
            raise ValueError(f"{scenario}: PDF did not change")
        if sum(c in "đươấềệỹặ" for c in target.lower()) < 10 or not all(preserved.values()):
            raise ValueError(f"{scenario}: check Vietnamese output and sample anchors: {preserved}")
        if scenario == "upload" and source_count != count:
            raise ValueError("Page-preserving PDF route changed the page count")
        after.save(directory / f"{scenario}-first-page.png")
        records.append(
            {
                "route": scenario,
                "original_pages": source_count,
                "translated_pages": count,
                "sha256": hashlib.sha256(result.read_bytes()).hexdigest(),
                "changed_render": True,
                "vietnamese_text": True,
                "preserved_samples": preserved,
            }
        )
    (directory / "pdf-checks.json").write_text(json.dumps(records, ensure_ascii=False, indent=2))
    print("Both PDFs render with Vietnamese text and preserved sample formulas/numbers/citations.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    main(parser.parse_args().directory)
