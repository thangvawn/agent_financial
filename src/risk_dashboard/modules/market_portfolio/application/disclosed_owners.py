"""Dated issuer disclosures covering holdings of at least five percent."""
_REPORTS = {
    "FPT": (
        "https://bctn2025.fpt.com/wp-content/uploads/2026/04/BCTN-2025.pdf",
        [("Trương Gia Bình", 117347966, 6.89), ("SCIC", 96585637, 5.67)],
    ),
    "VCB": (
        "https://portal.vietcombank.com.vn/VCBDigital/2025/BCTN/pdf/vi/VN_BCTN_Full.pdf",
        [("Ngân hàng Nhà nước Việt Nam", 6250338579, 74.8), ("Mizuho Bank Ltd.", 1253366534, 15.0)],
    ),
}


def annual_disclosure(symbol):
    report = _REPORTS.get(symbol)
    if not report:
        return None
    url, owners = report
    return {"symbol": symbol, "source": "issuer_annual_report", "source_url": url,
            "source_label": "BCTN 2025 · cổ đông từ 5%", "data_status": "historical",
            "report_year": 2025,
            "shareholders": [{"name": name, "shares_owned": shares, "ownership_percentage": pct}
                             for name, shares, pct in owners]}
