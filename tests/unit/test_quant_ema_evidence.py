"""Grounded EMA values and last-bar crossings in the Quant Copilot snapshot."""

import pytest

from risk_dashboard.modules.agentic_core.application.quant_copilot_service import (
    _fallback_response,
    compute_bar_snapshot,
)


def bars(closes):
    return [dict(close=close, volume=100) for close in closes]


def test_explicit_periods_receive_quanta_values_from_the_supplied_window():
    snapshot = compute_bar_snapshot(bars([100] * 200 + [121]), "Xem EMA 20/50/200")
    ema = snapshot["ema"]
    assert set(ema["values"]) == {20, 50, 200}
    assert ema["values"][20] == pytest.approx({"previous": 100, "current": 102})
    assert ema["values"][50]["current"] == pytest.approx(100 + 42 / 51)
    assert ema["values"][200]["current"] == pytest.approx(100 + 42 / 201)
    assert [pair["cross"] for pair in ema["pairs"]] == ["up", "up", "up"]
    assert "ema" not in compute_bar_snapshot(bars([100] * 50), "RSI hiện tại?")


@pytest.mark.parametrize(
    ("closes", "relation", "cross"),
    [
        ([100, 100, 100, 94], "below", "down"),
        ([94, 96, 98, 100], "above", "none"),
        ([100, 100, 100, 100], "equal", "none"),
        ([100, 100, 104, 102], "equal", "none"),
    ],
)
def test_cross_requires_an_actual_change_at_latest_bar(closes, relation, cross):
    ema = compute_bar_snapshot(bars(closes), "EMA(1) so với EMA(3)")["ema"]
    assert ema["pairs"] == [{"fast": 1, "slow": 3, "relation": relation, "cross": cross}]


def test_only_mature_values_can_support_a_crossover():
    price_bars = bars([100] * 49 + [104])
    snapshot = compute_bar_snapshot(price_bars, "EMA20, 50 và 200")
    ema = snapshot["ema"]
    assert ema["values"][50]["current"] is not None
    assert ema["values"][50]["previous"] is None
    assert ema["values"][200] == {"current": None, "previous": None}
    assert all(pair["cross"] is None for pair in ema["pairs"])
    assert ema["pairs"][0]["relation"] == "above"
    response = _fallback_response({"ticker": "FPT", "action_type": "analyze"}, snapshot)
    assert "Cần 51 nến" in response["answer"]
    assert "EMA(200) cần 200 nến, hiện có 50" in response["answer"]
    assert response["suggested_order"] is None


def test_unrelated_numbers_are_excluded_and_empty_data_has_no_values():
    snapshot = compute_bar_snapshot([], "EMA20 và EMA 50 với RSI 14, khối lượng 200")
    assert set(snapshot["ema"]["values"]) == {20, 50}
    assert snapshot["ema"]["pairs"][0]["cross"] is None


def test_missing_prior_close_cannot_move_a_cross_to_the_latest_bar():
    snapshot = compute_bar_snapshot(bars([100] * 6 + [None, 120]), "EMA1/3")
    ema = snapshot["ema"]
    assert ema["pairs"] == [{"fast": 1, "slow": 3, "relation": "above", "cross": None}]
    assert ema["values"][3] == {"previous": None, "current": 110}

    snapshot = compute_bar_snapshot(bars([100] * 6 + [120, None]), "EMA1/3")
    assert snapshot["count"] == 0
    assert snapshot["ema"]["values"][3] == {"previous": 110, "current": None}
    assert snapshot["ema"]["pairs"][0]["cross"] is None


def test_compact_window_with_chart_seed_matches_the_full_displayed_series():
    history = bars([700 + 2 * n if n < 300 else 350 for n in range(580)])
    question = "EMA20 và EMA200 đã cắt nhau chưa?"
    full = compute_bar_snapshot(history, question)["ema"]
    prior = compute_bar_snapshot(history[:-260], question)["ema"]
    compact = compute_bar_snapshot(
        history[-260:],
        question,
        {
            "close_count": prior["bars"],
            "seeds": {period: item["current"] for period, item in prior["values"].items()},
        },
    )
    assert compact["ema"] == full
