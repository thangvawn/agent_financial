"""Vietnamese issuer identification shared with the isolated Office wheel."""

import re

# Public short names for issuers in the Office picker. All other .VN listings
# use the legal name supplied by Northstar's exchange reference table.
_NAMES = {
    "FPT": ("Tập đoàn FPT", "FPT Corporation"),
    "FRT": ("FPT Retail", "FPT Digital Retail", "Bán lẻ Kỹ thuật số FPT"),
    "FOX": ("FPT Telecom", "Viễn thông FPT"),
    "FTS": ("FPT Securities", "Chứng khoán FPT"),
    "HPG": ("Hòa Phát", "Hoa Phat Group"),
    "MWG": ("Thế Giới Di Động", "Mobile World Investment"),
    "SSI": ("Chứng khoán SSI", "SSI Securities"),
    "VCB": ("Vietcombank",),
    "VIC": ("Vingroup",),
}
_FPT_SUBSIDIARY = re.compile(
    r"\b(?:FPT\s+(?:Retail|Telecom|Securities|Digital Retail|Shop|Long Châu)"
    r"|(?:Bán lẻ(?: Kỹ thuật số)?|Viễn thông|Chứng khoán)\s+FPT)\b",
    re.I,
)


def vn_code(ticker):
    match = re.fullmatch(r"([A-Z][A-Z0-9]{2})\.VN", ticker.upper())
    return match[1] if match else None


def issuer_names(code, legal_name=""):
    return tuple(dict.fromkeys(filter(None, (*_NAMES.get(code, ()), legal_name))))


def issuer_matcher(code, names, *, domestic_press=False):
    escaped = re.escape(code)
    alternatives = [re.escape(n) for n in names]
    alternatives += [rf"(?:\$|(?:HOSE|HSX|HNX|UPCOM)\s*:\s*){escaped}", rf"{escaped}\.VN"]
    if domestic_press:
        alternatives += [rf"(?:cổ phiếu|mã)\s+{escaped}"]
        # In Vietnamese issuer headlines these names also occur as uppercase tickers.
        if code in _NAMES and domestic_tag_identifies(code):
            alternatives.append(rf"(?-i:{escaped})")
    pattern = re.compile(r"(?<!\w)(?:" + "|".join(alternatives) + r")(?!\w)", re.I)

    def match(text):
        # Preserve offsets for excerpts while discarding subsidiary-only mentions.
        if code == "FPT":
            text = _FPT_SUBSIDIARY.sub(lambda m: " " * len(m[0]), text)
        return pattern.search(text)

    return match


# The feed's ticker tags are inferred from capitalized words. Currency codes
# and common business abbreviations can also be listed securities in Vietnam.
def domestic_tag_identifies(code):
    return code not in {
        "USD",
        "CAD",
        "EUR",
        "JPY",
        "AUD",
        "CEO",
        "CFO",
        "CTO",
        "GDP",
        "CPI",
        "ETF",
        "API",
        "AI",
        "IDC",
        "FCC",
        "FOX",
        "GTA",
        "VAT",
        "BOT",
    }


def subsidiary_only(code, headline, matches):
    return code == "FPT" and _FPT_SUBSIDIARY.search(headline) and not matches(headline)
