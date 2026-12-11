"""The JATS source adapter must preserve full prose or select the PDF fallback."""

import pytest

from risk_dashboard.modules.learning.research.joss_text import jats_to_tex

DOI = "10.21105/joss.12345"
XML = b"""<article xmlns:xlink="http://www.w3.org/1999/xlink">
<front><journal-meta><journal-title-group>
<journal-title>Journal of Open Source Software</journal-title>
</journal-title-group></journal-meta>
<article-meta><article-id pub-id-type="doi">10.21105/joss.12345</article-id>
<title-group><article-title>Financial series</article-title></title-group>
<contrib-group><contrib contrib-type="author">
<string-name>Ada Example</string-name></contrib></contrib-group>
<permissions><license xlink:href="https://creativecommons.org/licenses/by/4.0/">
<license-p>CC BY 4.0</license-p></license></permissions>
</article-meta></front><body><sec><title>Summary</title>
<p>Opening sentence (<xref ref-type="bibr" rid="ref-a">Example, 2020</xref>) with a complete
ending.</p>
<p>Second paragraph cites <ext-link xlink:href="https://example.org/data">the data</ext-link>.</p>
</sec></body><back><ref-list><ref-list><ref id="ref-a"><element-citation><source>Evidence</source>
<year>2020</year><uri>https://example.org/paper</uri></element-citation></ref>
</ref-list></ref-list></back></article>"""


def test_complete_legacy_article_and_preserved_links():
    tex = jats_to_tex(XML, DOI).decode()
    for fragment in (
        "Ada Example",
        "Financial series",
        "Opening sentence (Example, 2020) with a complete ending.",
        r"Second paragraph cites the data (\url{https://example.org/data}).",
        r"Evidence, 2020, \url{https://example.org/paper}",
        r"CC BY 4.0 (\url{https://creativecommons.org/licenses/by/4.0/})",
    ):
        assert fragment in tex


@pytest.mark.parametrize(
    ("before", "after"),
    [
        (DOI.encode(), b"10.21105/joss.00001"),
        (b"Ada Example", b""),
        (b"Financial series", b""),
        (b"creativecommons.org/licenses/by/4.0/", b"example.org/other-license"),
        (b'rid="ref-a"', b'rid="missing"'),
        (b"<p>Opening", b"<p><inline-formula/>Opening"),
        (b"</sec>", b"<fig/></sec>"),
        (b"</front>", b"<abstract><p>Important.</p></abstract></front>"),
        (b"<article xmlns", b'<!DOCTYPE article [<!ENTITY a "example">]><article xmlns'),
    ],
)
def test_fallback_when_incomplete_or_unsupported(before, after):
    assert jats_to_tex(XML.replace(before, after), DOI) is None


def test_xml_text_is_literal_even_when_it_contains_tex_syntax():
    xml = XML.replace(b"Opening sentence", rb"Example \test{amount} $2 &amp; 10% # x_y ^ ~")
    tex = jats_to_tex(xml, DOI).decode()
    assert (
        r"Example \textbackslash{}test\{amount\} \$2 \& 10\% \# x\_y "
        r"\textasciicircum{} \textasciitilde{}" in tex
    )
