import json
from pathlib import Path

from risk_dashboard.modules.financials_product.application import build_company_financial_workspace
from risk_dashboard.modules.financials_product.application.company_workspace import _derive_period
from risk_dashboard.schemas.financials import FinancialDataset


def _fixture_dataset() -> FinancialDataset:
    payload = json.loads((Path(__file__).parent / "fixtures" / "sample_financial_dataset.json").read_text())
    return FinancialDataset.model_validate(payload)


def test_company_workspace_exposes_one_complete_product_contract():
    workspace = build_company_financial_workspace(_fixture_dataset(), period_mode="quarter")

    assert workspace["schema_version"] == "2.0"
    assert workspace["company"]["ticker"] == "FPT"
    assert {item["key"] for item in workspace["headline_metrics"]} >= {"revenue", "net_income", "operating_cash_flow"}
    assert set(workspace["statements"]) == {"income", "balance", "cash_flow"}
    assert workspace["statements"]["income"]["periods"][-1] == "2025-Q4"
    assert workspace["quality"]["latest"]["free_cash_flow"] == 1_030_000_000_000
    assert workspace["data_provenance"]["coverage"]["total_periods"] == 5


def test_company_workspace_annualizes_flow_and_snapshot_fields():
    workspace = build_company_financial_workspace(_fixture_dataset(), period_mode="year")
    income = workspace["statements"]["income"]
    revenue = next(row for row in income["rows"] if row["key"] == "revenue")
    balance = workspace["statements"]["balance"]
    assets = next(row for row in balance["rows"] if row["key"] == "total_assets")

    assert income["periods"] == ["2024", "2025"]
    assert revenue["values"][-1]["value"] == 61_450_000_000_000
    assert assets["values"][-1]["value"] == 78_000_000_000_000


def test_company_workspace_prefers_lossless_provider_statement_rows():
    dataset = _fixture_dataset().model_copy(update={
        "raw_statements": {
            "balance": {
                "label": "Cân đối kế toán",
                "periods": ["2025-Q4", "2025-Q3"],
                "rows": [{
                    "key": "bsa1",
                    "label": "TÀI SẢN NGẮN HẠN",
                    "level": 0,
                    "is_group": True,
                    "emphasis": True,
                    "source": "reported",
                    "values": [
                        {"period": "2025-Q4", "value": 10_000},
                        {"period": "2025-Q3", "value": 9_000},
                    ],
                }],
            },
        },
    })

    workspace = build_company_financial_workspace(dataset, period_mode="quarter")

    assert workspace["statements"]["balance"]["rows"][0]["key"] == "bsa1"
    assert workspace["statements"]["balance"]["rows"][0]["is_group"] is True
    assert workspace["statements"]["balance"]["periods"] == ["2025-Q4", "2025-Q3"]


def test_company_workspace_exposes_transparent_evaluation_framework():
    workspace = build_company_financial_workspace(_fixture_dataset(), period_mode="quarter")

    evaluation = workspace["evaluation"]
    assert evaluation["framework"] == "Northstar evidence-weighted screening v1"
    assert evaluation["overall"]["status"] in {"good", "watch", "risk"}
    assert 0 <= evaluation["overall"]["score"] <= 100
    assert evaluation["overall"]["confidence"] in {"low", "medium", "high"}
    assert {item["key"] for item in evaluation["categories"]} == {
        "profitability", "growth", "efficiency", "liquidity", "leverage", "cash_quality",
    }
    assert sum(item["weight_pct"] for item in evaluation["categories"]) == 100
    assert evaluation["models"]["piotroski_f"]["score"] is not None
    assert len(evaluation["methodology"]["sources"]) == 3


def test_company_evaluation_uses_peer_median_as_evidence():
    peer_payload = {
        "metrics": [{
            "field": "roe_pct",
            "peer_median": 5.0,
            "rank": 1,
            "total_peers": 4,
        }],
        "peer_tickers": ["AAA", "BBB", "CCC"],
    }

    workspace = build_company_financial_workspace(
        _fixture_dataset(),
        period_mode="quarter",
        peers=peer_payload,
    )
    profitability = next(item for item in workspace["evaluation"]["categories"] if item["key"] == "profitability")
    roe = next(item for item in profitability["metrics"] if item["key"] == "roe_pct")

    assert roe["peer_median"] == 5.0
    assert roe["peer_count"] == 4
    assert any("peers" in item for item in roe["evidence"])


def test_workspace_does_not_impute_missing_operands_for_derived_metrics():
    source = _fixture_dataset().periods[0].model_dump(mode="json")

    missing_capex = _derive_period({**source, "capex": None})
    assert missing_capex["free_cash_flow"] is None
    assert missing_capex["fcf_margin_pct"] is None

    missing_inventory = _derive_period({**source, "inventory": None})
    assert missing_inventory["quick_ratio"] is None

    missing_invested_capital_input = _derive_period({**source, "cash": None})
    assert missing_invested_capital_input["roic_pct"] is None

    missing_net_debt_input = _derive_period({**source, "debt": None})
    assert missing_net_debt_input["net_debt_to_ebitda"] is None


def test_ytd_compares_matching_quarters_even_when_last_year_has_a_reported_total():
    periods = [
        {"year": y, "quarter": q, "period": f"{y}-Q{q}", "revenue": value}
        for y, q, value in [(2025, 1, 10), (2025, 2, 10), (2025, 3, 90), (2025, 4, 90),
                             (2026, 1, 15), (2026, 2, 15)]
    ]
    periods.append({"year": 2025, "period": "2025", "revenue": 200})
    def check(rows, expected):
        dataset = FinancialDataset(ticker="QA", source="test", periods=rows)
        workspace = build_company_financial_workspace(dataset, period_mode="year", limit=4)
        revenue = next(m for m in workspace["headline_metrics"] if m["key"] == "revenue")
        assert revenue["value"] == 30 and revenue["yoy_pct"] == expected
        assert workspace["controls"]["partial_year_quarters"] == {"2026": [1, 2]}
        growth = next(g for g in workspace["evaluation"]["categories"] if g["key"] == "growth")
        assert next(m for m in growth["metrics"] if m["key"] == "revenue_growth_yoy_pct")["value"] == expected
    check(periods, 50)
    check([p for p in periods if p["period"] != "2025-Q1"], None)


def test_legacy_dataset_prefers_raw_net_sales_when_period_spelling_differs():
    payload = {
        "ticker": "QA", "source": "direct-gateway",
        "periods": [{"period": "2025-Q1", "quarter": 1, "year": 2025, "revenue": 120, "gross_profit": 30}],
        "raw_statements": {"income": {"periods": ["Q1/2025"], "rows": [
            {"key": "isa1", "label": "Sales", "values": [{"period": "Q1/2025", "value": 120}]},
            {"key": "isa3", "label": "Net sales", "values": [{"period": "Q1/2025", "value": 100}]},
        ]}},
    }
    workspace = build_company_financial_workspace(FinancialDataset.model_validate_json(json.dumps(payload)),
                                                 period_mode="year")
    values = {row["key"]: row["values"][0]["value"] for row in workspace["statements"]["income"]["rows"]}
    assert (values["revenue"], values["cost_of_goods_sold"]) == (100, 70)
