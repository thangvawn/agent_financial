"""Prepare simple, text-only JOSS publisher JATS for the offline TeX translator."""

import re
from xml.etree import ElementTree as ET

_HREF = "{http://www.w3.org/1999/xlink}href"
_CC_BY = "https://creativecommons.org/licenses/by/4.0/"
# Some legacy JOSS exports declare the external JATS DTD. Strip this declaration
# before parsing. Reject other declarations, internal subsets and XML encodings.
_DOCTYPE = re.compile(
    r'<!DOCTYPE\s+article\s+PUBLIC\s+"-//NLM//DTD JATS \(Z39\.96\) Journal '
    r'Publishing DTD v1\.2 20190208//EN"\s+"JATS-publishing1\.dtd"\s*>'
)
_ESCAPES = str.maketrans(
    {
        "\\": r"\textbackslash{}",
        "{": r"\{",
        "}": r"\}",
        "#": r"\#",
        "$": r"\$",
        "%": r"\%",
        "&": r"\&",
        "_": r"\_",
        "~": r"\textasciitilde{}",
        "^": r"\textasciicircum{}",
    }
)
# Containers contain only children and whitespace. Text fields accept only the
# explicitly listed inline children. Anything else selects the normal PDF path.
_CONTAINERS = {
    "article": "front body back",
    "front": "journal-meta article-meta",
    "journal-meta": "journal-id journal-title-group issn publisher",
    "journal-title-group": "journal-title abbrev-journal-title",
    "publisher": "publisher-name",
    "article-meta": (
        "article-id title-group contrib-group pub-date volume issue fpage permissions kwd-group"
    ),
    "title-group": "article-title",
    "contrib-group": "contrib aff",
    "contrib": "string-name name contrib-id xref",
    "aff": "institution-wrap",
    "institution-wrap": "institution",
    "name": "surname given-names",
    "pub-date": "day month year",
    "permissions": "copyright-statement copyright-year copyright-holder license",
    "license": "license-p",
    "kwd-group": "kwd",
    "body": "sec p",
    "sec": "sec title p",
    "back": "ref-list",
    "ref-list": "ref-list ref title",
    "ref": "element-citation",
    "element-citation": (
        "person-group article-title source publisher-name publisher-loc "
        "year volume issue fpage lpage uri pub-id"
    ),
    "person-group": "string-name name",
}
_INLINE = {"ext-link", "xref"}
_FIELDS = {
    tag for children in _CONTAINERS.values() for tag in children.split()
} - _CONTAINERS.keys()
_LABELS = {
    "volume": "Volume",
    "issue": "Issue",
    "fpage": "First page",
    "lpage": "Last page",
    "issn": "ISSN",
    "kwd": "Keyword",
    "copyright-year": "Copyright year",
    "copyright-holder": "Copyright holder",
    "contrib-id": "Contributor ID",
    "article-id": "Article ID",
}


def _text(node):
    """Keep inline punctuation and word boundaries; add spaces only between metadata fields."""
    if node.tag in _CONTAINERS:
        fields = [_text(child) for child in node]
        value = ", ".join(field for field in fields if field)
    else:
        pieces = [node.text or ""]
        for child in node:
            pieces.extend((_text(child), child.tail or ""))
        value = "".join(pieces)
    href = node.get(_HREF)
    if href and href.strip() != value.strip():
        value += f" ({href})"
    if node.tag == "pub-date":
        value = "Publication date: " + ", ".join(f"{child.tag} {_text(child)}" for child in node)
    if node.tag == "contrib":
        parts = sorted(node, key=lambda child: child.tag not in {"name", "string-name"})
        value = ", ".join(_text(child) for child in parts)
    if node.tag == "contrib-id" and node.get("contrib-id-type") == "orcid":
        return "ORCID: " + value
    if node.tag == "aff":
        value = f"{node.get('id')}: {value}"
    if node.tag == "xref" and not value.strip():
        value = node.get("rid", "")
    if node.tag in _LABELS and value.strip():
        value = f"{_LABELS[node.tag]}: {value}"
    return value


def _tex(node):
    text = " ".join(_text(node).split())
    # Keep plain HTTP URLs unchanged in translation, including DOI and license
    # links. Only interpolate a restricted alphabet into the url macro.
    chunks = re.split(r"(https?://[A-Za-z0-9./?=_:-]+)(?=[\s),]|$)", text)
    return "".join(
        r"\url{" + part + "}" if index % 2 else part.translate(_ESCAPES)
        for index, part in enumerate(chunks)
    )


def _validate(node, depth=0):
    if _HREF in node.attrib and node.tag not in {"ext-link", "license", "uri"}:
        raise ValueError("unsupported linked field")
    if depth > 24:
        raise ValueError("nesting")
    container = node.tag in _CONTAINERS
    if container:
        allowed = _CONTAINERS[node.tag].split()
        if (node.text or "").strip() or any((child.tail or "").strip() for child in node):
            raise ValueError("mixed structural content")
    elif node.tag in _FIELDS or node.tag in _INLINE:
        allowed = _INLINE
    else:
        raise ValueError("unsupported field")
    for child in node:
        if child.tag not in allowed:
            raise ValueError("unsupported child")
        _validate(child, depth + 1)


def _article(xml_bytes, doi):
    if len(xml_bytes) > 1024 * 1024 or not re.fullmatch(r"10\.21105/joss\.[0-9]{5}", doi):
        raise ValueError("size or DOI")
    xml = _DOCTYPE.sub("", xml_bytes.decode("utf-8-sig"), count=1)
    xml = re.sub(r"^<\?xml\s+[^?]*\?>", "", xml, count=1)
    if "<!" in xml or "<?" in xml or "\x00" in xml:
        raise ValueError("unsupported XML declaration")
    article = ET.fromstring(xml)
    _validate(article)
    if article.tag != "article" or any(
        len(article.findall(tag)) != 1 for tag in ("front", "body", "back")
    ):
        raise ValueError("article structure")
    meta = article.find("front/article-meta")
    if meta is None or len(article.findall("front/article-meta")) != 1:
        raise ValueError("article metadata")
    ids = meta.findall("article-id[@pub-id-type='doi']")
    titles = meta.findall("title-group/article-title")
    journal = article.findtext("front/journal-meta/journal-title-group/journal-title", "")
    if " ".join(journal.split()) != "Journal of Open Source Software":
        raise ValueError("journal identity")
    if len(ids) != 1 or len(ids[0]) or (ids[0].text or "").strip() != doi:
        raise ValueError("DOI")
    if len(titles) != 1 or not _tex(titles[0]):
        raise ValueError("article identity")
    authors = meta.findall("contrib-group/contrib")
    if not authors or any(
        author.get("contrib-type") != "author"
        or not any(_tex(name) for name in author if name.tag in {"name", "string-name"})
        for author in authors
    ):
        raise ValueError("author metadata")
    licenses = meta.findall("permissions/license")
    if len(licenses) != 1 or licenses[0].get(_HREF) != _CC_BY:
        raise ValueError("license")
    refs = article.findall("back/.//ref")
    if (
        not refs
        or any(not _tex(ref) for ref in refs)
        or not any(_tex(p) for p in article.findall("body/.//p"))
    ):
        raise ValueError("missing article text")
    named = [node for node in article.iter() if node.get("id")]
    targets = {node.get("id"): node.tag for node in named}
    if len(named) != len(targets):
        raise ValueError("duplicate cross-reference identifiers")
    for link in article.iter("xref"):
        target = {"aff": "aff", "bibr": "ref"}.get(link.get("ref-type"))
        if target == "ref" and not any(char.isalpha() for char in (link.text or "")):
            raise ValueError("only inline author citations supported")
        if not target or targets.get(link.get("rid")) != target:
            raise ValueError("unresolved reference")
    return article, meta, titles[0]


def jats_to_tex(xml_bytes: bytes, doi: str) -> bytes | None:
    """Return escaped UTF-8 TeX, or None when the complete article cannot be represented."""
    try:
        article, meta, title = _article(xml_bytes, doi)
    except (ET.ParseError, UnicodeError, ValueError):
        return None

    lines = [r"\documentclass{article}", r"\usepackage{url}", r"\begin{document}", r"\sloppy"]

    def paragraph(text):
        # RosetTeX 1.0.10 can skip bare paragraphs following a section. Explicit
        # environments give the segmenter distinct blocks and preserve the prose.
        if text:
            lines.extend((r"\begin{flushleft}", text, r"\end{flushleft}"))

    def heading(text):
        lines.append(r"\section*{" + text + "}")

    heading(_tex(title))
    for group in meta.findall("contrib-group"):
        for child in group:
            paragraph(_tex(child))
    paragraph(r"\url{https://doi.org/" + doi + "}")
    for node in article.find("body").iter():
        if node.tag == "title":
            heading(_tex(node))
        elif node.tag == "p":
            paragraph(_tex(node))
    heading("References")
    for node in article.find("back").iter():
        if node.tag in {"title", "ref"}:
            paragraph(_tex(node))
    heading("Publication details")
    for group in article.findall("front/journal-meta"):
        paragraph(_tex(group))
    for item in meta:
        if item.tag in {"title-group", "contrib-group"}:
            continue
        if item.tag == "article-id" and item.get("pub-id-type") == "doi":
            continue
        paragraph(_tex(item))
    lines.append(r"\end{document}")
    return ("\n".join(lines) + "\n").encode()
