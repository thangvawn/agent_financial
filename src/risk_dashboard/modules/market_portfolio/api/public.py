from __future__ import annotations

import json
import logging
import os
import re
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path
import pandas as pd
from fastapi import APIRouter, Body, Depends, HTTPException, Query

from risk_dashboard.platform.database.config import project_root
from risk_dashboard.platform.security.commercial_guard import non_commercial_feed_disabled

from risk_dashboard.modules.market_portfolio.application.identity import resolve_market_principal, legacy_portfolios
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal
from risk_dashboard.modules.data_hub.application.services import DataHubService
from risk_dashboard.modules.data_hub.api.public import get_vn_snapshot
from risk_dashboard.modules.market_portfolio.application.disclosed_owners import annual_disclosure
from risk_dashboard.modules.market_portfolio.application.company_reference import company_page, listed_company
from risk_dashboard.modules.market_portfolio.application.services import MarketPortfolioService
from risk_dashboard.modules.market_portfolio.schemas import (
    CancelOrderRequest,
    PlaceOrderRequest,
    ResetPortfolioRequest,
    WatchlistAddRequest,
)

router = APIRouter(prefix="/market-portfolio", tags=["Market & Portfolio"])
_service = MarketPortfolioService()


# ── Market data proxies (keep data-hub paths as source of truth) ─────────────

_LOG = logging.getLogger(__name__)
_PROJECT_ROOT = project_root()
VN_MARKET_CACHE_DIR = _PROJECT_ROOT / "data" / "vn_market"
_VALID_TICKER_RE = re.compile(r"^[A-Z0-9._-]{1,16}$")
_TICKER_CACHE_TTL_SECONDS = 86400


def _validate_ticker_symbol(symbol: str) -> str:
    clean = symbol.upper().strip()
    if not _VALID_TICKER_RE.fullmatch(clean) or ".." in clean:
        raise HTTPException(status_code=400, detail="Mã cổ phiếu không hợp lệ.")
    return clean


def _ticker_cache_path(category: str, symbol: str) -> Path:
    base_dir = (VN_MARKET_CACHE_DIR / category).resolve()
    path = (base_dir / f"{symbol}.json").resolve()
    if not path.is_relative_to(base_dir):
        raise HTTPException(status_code=400, detail="Mã cổ phiếu không hợp lệ.")
    return path


def _read_ticker_cache(path: Path) -> dict | None:
    if not path.exists():
        return None
    try:
        if time.time() - path.stat().st_mtime > _TICKER_CACHE_TTL_SECONDS:
            return None
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except (OSError, ValueError):
        return None


def _write_ticker_cache(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path: str | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            dir=path.parent,
            suffix=".tmp",
            delete=False,
        ) as tmp:
            tmp_path = tmp.name
            json.dump(payload, tmp, ensure_ascii=False, default=str)
        os.replace(tmp_path, path)
    except OSError as exc:
        _LOG.warning("Failed to write ticker cache %s: %s", path, exc)
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass


def _json_safe_provider_value(value):
    if value is None:
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    if hasattr(value, "item"):
        try:
            value = value.item()
        except (TypeError, ValueError):
            pass
    if hasattr(value, "isoformat"):
        return value.isoformat()
    return value


def _fetch_vnstock_company_df(clean_symbol: str, method_name: str) -> pd.DataFrame | None:
    if non_commercial_feed_disabled():
        return None
    try:
        if method_name == "officers":
            return None
        from vnstock import Reference
        ref = Reference("fhsc").company(clean_symbol)
        df = ref.info() if method_name == "overview" else ref.shareholders()
        if method_name == "shareholders" and isinstance(df, pd.DataFrame):
            df = df.rename(columns={"total_shares": "shares_owned", "rate": "ownership_percentage"})
        return df if isinstance(df, pd.DataFrame) and not df.empty else None
    except Exception as exc:
        _LOG.info("Company source %s %s: %s", method_name, clean_symbol, type(exc).__name__)
        return None


def _get_ticker_profile(symbol: str) -> dict:
    clean_symbol = _validate_ticker_symbol(symbol)
    cache_path = _ticker_cache_path("profiles", clean_symbol)
    cached = _read_ticker_cache(cache_path)
    if cached is not None:
        return cached

    df = _fetch_vnstock_company_df(clean_symbol, "overview")
    if df is not None:
        row = df.iloc[0]
        profile_data = {col: _json_safe_provider_value(row[col]) for col in df.columns}
        _write_ticker_cache(cache_path, profile_data)
        return profile_data

    listing = listed_company(VN_MARKET_CACHE_DIR, clean_symbol)
    extra, _ = company_page(clean_symbol, listing.get("exchange"))
    return {
        **listing, **extra, "symbol": clean_symbol,
        "source": extra.get("source") or ("vn_market_universe" if listing else "unavailable"),
        "data_status": "partial" if listing or extra else "unavailable",
    }


def _get_ticker_shareholders(symbol: str) -> dict:
    clean_symbol = _validate_ticker_symbol(symbol)
    cache_path = _ticker_cache_path("shareholders", clean_symbol)
    cached = _read_ticker_cache(cache_path)
    if cached is not None:
        return cached

    df = _fetch_vnstock_company_df(clean_symbol, "shareholders")
    if df is not None:
        list_items = [
            {col: _json_safe_provider_value(row[col]) for col in df.columns}
            for _, row in df.iterrows()
        ]
        payload = {"symbol": clean_symbol, "shareholders": list_items, "source": "vnstock:fhsc", "data_status": "available"}
        _write_ticker_cache(cache_path, payload)
        return payload

    disclosure = annual_disclosure(clean_symbol)
    if disclosure:
        return disclosure
    return {
        "symbol": clean_symbol,
        "shareholders": [],
        "data_status": "unavailable",
        "reason": "Nguồn cổ đông FHSC chưa trả được dữ liệu. Kiểm tra quyền kết nối FHSC.",
        "source": "disabled_commercial_mode" if non_commercial_feed_disabled() else "unavailable",
    }


def _get_ticker_officers(symbol: str) -> dict:
    clean_symbol = _validate_ticker_symbol(symbol)
    cache_path = _ticker_cache_path("officers", clean_symbol)
    cached = _read_ticker_cache(cache_path)
    if cached is not None:
        return cached

    df = _fetch_vnstock_company_df(clean_symbol, "officers")
    if df is not None:
        list_items = [
            {col: _json_safe_provider_value(row[col]) for col in df.columns}
            for _, row in df.iterrows()
        ]
        payload = {"symbol": clean_symbol, "officers": list_items}
        _write_ticker_cache(cache_path, payload)
        return payload

    listing = listed_company(VN_MARKET_CACHE_DIR, clean_symbol)
    _, officers = company_page(clean_symbol, listing.get("exchange"))
    if officers:
        payload = {"symbol": clean_symbol, "officers": officers, "source": "stockanalysis",
                   "source_url": officers[0]["source_url"], "data_status": "partial"}
        _write_ticker_cache(cache_path, payload)
        return payload
    return {
        "symbol": clean_symbol,
        "officers": [],
        "data_status": "unavailable",
        "source": "disabled_commercial_mode" if non_commercial_feed_disabled() else "unavailable",
    }


@router.get("/market-data/terminal")
def market_data_terminal(view: str = "dashboard") -> dict:
    return DataHubService().get_global_terminal(view=view)


@router.get("/market-data/leaders")
def get_market_leaders() -> dict:
    from datetime import date
    items = [
        {
            "id": "leader_pham_nhat_vuong",
            "name": "Phạm Nhật Vượng",
            "company": "VIC",
            "company_name": "Tập đoàn Vingroup",
            "position": "Chủ tịch HĐQT Vingroup, TGĐ VinFast",
            "birth_year": 1968,
            "hometown": "Hà Tĩnh",
            "avatar_char": "V",
            "shares_value_vnd_b": 196400,
            "bio": "Nhà sáng lập Vingroup, tỷ phú đô la đầu tiên của Việt Nam được Forbes vinh danh.",
            "insider_transactions_count": 42
        },
        {
            "id": "leader_truong_gia_binh",
            "name": "Trương Gia Bình",
            "company": "FPT",
            "company_name": "Công ty Cổ phần FPT",
            "position": "Chủ tịch HĐQT FPT, Trưởng ban Nghiên cứu Phát triển Kinh tế tư nhân",
            "birth_year": 1956,
            "hometown": "Quảng Nam",
            "avatar_char": "B",
            "shares_value_vnd_b": 15450,
            "bio": "Linh hồn của tập đoàn FPT, người đặt nền móng cho ngành công nghệ thông tin và xuất khẩu phần mềm Việt Nam.",
            "insider_transactions_count": 18
        },
        {
            "id": "leader_tran_dinh_long",
            "name": "Trần Đình Long",
            "company": "HPG",
            "company_name": "Tập đoàn Hòa Phát",
            "position": "Chủ tịch HĐQT Hòa Phát",
            "birth_year": 1961,
            "hometown": "Hải Dương",
            "avatar_char": "L",
            "shares_value_vnd_b": 46200,
            "bio": "Biệt danh 'Vua Thép' Việt Nam, dẫn dắt Hòa Phát trở thành tập đoàn sản xuất thép lớn nhất Đông Nam Á.",
            "insider_transactions_count": 29
        },
        {
            "id": "leader_nguyen_thi_phuong_thao",
            "name": "Nguyễn Thị Phương Thảo",
            "company": "VJC",
            "company_name": "Vietjet Aviation",
            "position": "Chủ tịch HĐQT Vietjet Air, Phó CTHĐQT thường trực HDBank",
            "birth_year": 1970,
            "hometown": "Hà Nội",
            "avatar_char": "T",
            "shares_value_vnd_b": 26800,
            "bio": "Nữ tỷ phú tự thân đầu tiên của Việt Nam và Đông Nam Á, người phổ cập hóa dịch vụ hàng không giá rẻ.",
            "insider_transactions_count": 15
        },
        {
            "id": "leader_ho_hung_anh",
            "name": "Hồ Hùng Anh",
            "company": "TCB",
            "company_name": "Ngân hàng Techcombank",
            "position": "Chủ tịch HĐQT Techcombank",
            "birth_year": 1970,
            "hometown": "Thừa Thiên Huế",
            "avatar_char": "A",
            "shares_value_vnd_b": 21900,
            "bio": "Doanh nhân ngân hàng hàng đầu, đưa Techcombank trở thành ngân hàng tư nhân có lợi nhuận cao nhất Việt Nam.",
            "insider_transactions_count": 22
        },
        {
            "id": "leader_nguyen_dang_quang",
            "name": "Nguyễn Đăng Quang",
            "company": "MSN",
            "company_name": "Tập đoàn Masan",
            "position": "Chủ tịch HĐQT Masan Group",
            "birth_year": 1963,
            "hometown": "Quảng Trị",
            "avatar_char": "Q",
            "shares_value_vnd_b": 18200,
            "bio": "Người kiến tạo Masan trở thành tập đoàn tiêu dùng - bán lẻ hàng đầu phục vụ nhu cầu thiết yếu hàng ngày của người Việt.",
            "insider_transactions_count": 11
        }
    ]
    return {
        "as_of": date.today().isoformat(),
        "total": len(items),
        "items": items
    }


@router.get("/market-data/instruments/{symbol}/history")
def market_data_history(symbol: str, period: str = "6mo", interval: str = "1d", refresh: bool = False) -> dict:
    return DataHubService().get_instrument_history(symbol=symbol, period=period, interval=interval, force_refresh=refresh)


@router.get("/market-data/instruments/{symbol}/profile")
def get_instrument_profile(symbol: str) -> dict:
    return _get_ticker_profile(symbol)


@router.get("/market-data/instruments/{symbol}/shareholders")
def get_instrument_shareholders(symbol: str) -> dict:
    return _get_ticker_shareholders(symbol)


@router.get("/market-data/instruments/{symbol}/officers")
def get_instrument_officers(symbol: str) -> dict:
    return _get_ticker_officers(symbol)


@router.get("/market-data/vn/snapshot")
def market_data_vn_snapshot(
    sort: str = Query("change_desc", pattern="^(change_desc|change_asc|volume_desc|value_desc|symbol_asc)$"),
    exchange: str | None = Query(None, pattern="^(HOSE|HSX|HNX|UPCOM)$"),
    search: str | None = Query(None, max_length=12),
    limit: int = Query(50, ge=1, le=500),
) -> dict:
    return get_vn_snapshot(sort=sort, exchange=exchange, search=search, limit=limit)


@router.get("/market-data/derivatives/snapshot")
def get_derivatives_snapshot() -> dict:
    from risk_dashboard.modules.data_hub.application.global_market_feed import GlobalMarketFeedProducer

    from risk_dashboard.modules.market_portfolio.application.derivatives_feed import fetch_derivatives_snapshot

    vn30_price = None
    
    try:
        producer = GlobalMarketFeedProducer()
        feed = producer.snapshot(read_only=True)
        if feed.get("freshness") != "fresh":
            producer.refresh_in_background()
        indices = feed.get("groups", {}).get("indices", [])
        vn30_item = next((i for i in indices if i.get("symbol") == "VN30"), None)
        if vn30_item:
            vn30_price = vn30_item.get("price")
    except Exception:
        pass
    return fetch_derivatives_snapshot(vn30_price=vn30_price)


@router.get("/market-data/crypto/snapshot")
def get_crypto_snapshot() -> dict:
    from risk_dashboard.modules.data_hub.application.global_market_feed import GlobalMarketFeedProducer
    try:
        producer = GlobalMarketFeedProducer()
        feed = producer.snapshot(read_only=True)
        crypto = feed.get("groups", {}).get("crypto", [])
        # The top-level snapshot timestamp can be fresh while a provider
        # group is still carrying its previous quote.  Crypto has its own
        # `last_updated` timestamp, so use the oldest quote age to decide
        # whether a background refresh is needed.
        try:
            refresh_interval_seconds = max(int(os.getenv("GLOBAL_MARKET_INTERVAL_SEC", "60")), 30)
        except (TypeError, ValueError):
            refresh_interval_seconds = 60
        # CoinGecko's `last_updated` can lag the request by one or two
        # minutes. Allow that provider delay before scheduling another full
        # refresh, otherwise a stale provider timestamp would cause a refresh
        # on every browser poll.
        quote_stale_after_seconds = max(refresh_interval_seconds * 3, 180)
        crypto_is_old = bool(crypto) and any(
            _quote_age_seconds(item.get("updated_at")) > quote_stale_after_seconds
            for item in crypto
        )
        refresh_started = False
        if feed.get("freshness") != "fresh":
            refresh_started = producer.refresh_in_background()
        elif crypto_is_old:
            refresh_started = producer.refresh_crypto_in_background()
        priority = {"BTC-USD": 0, "ETH-USD": 1, "BNB-USD": 2, "SOL-USD": 3, "XRP-USD": 4, "ADA-USD": 5}
        crypto.sort(key=lambda x: priority.get(x.get("symbol", ""), 99))
        return {
            "as_of": feed.get("as_of"),
            "source": feed.get("source"),
            "freshness": feed.get("freshness"),
            "stale_reason": feed.get("stale_reason"),
            "refresh_interval_seconds": refresh_interval_seconds,
            "refresh_requested": refresh_started,
            "total": len(crypto),
            "items": crypto
        }
    except Exception as e:
        _LOG.exception("Failed to get crypto snapshot: %s", e)
        raise HTTPException(status_code=500, detail="Không thể tải dữ liệu crypto.") from e


def _quote_age_seconds(value: object) -> float:
    if not value:
        return float("inf")
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return max(0.0, (datetime.now(timezone.utc) - parsed).total_seconds())
    except (TypeError, ValueError, OverflowError):
        return float("inf")


@router.get("/market-data/commodities/snapshot")
def get_commodities_snapshot(refresh: bool = False) -> dict:
    from risk_dashboard.modules.market_portfolio.application.commodity_feed import sync_commodity_snapshot
    try:
        return sync_commodity_snapshot(refresh=refresh)
    except Exception as e:
        _LOG.exception("Failed to get commodities snapshot: %s", e)
        raise HTTPException(status_code=500, detail="Không thể tải dữ liệu hàng hóa.") from e


# ── Watchlist ────────────────────────────────────────────────────────────────


@router.get("/watchlist/instruments")
def get_watchlist_instruments(principal: AuthPrincipal = Depends(resolve_market_principal)) -> dict:
    from risk_dashboard.modules.market_portfolio.application.watchlist_quotes import watchlist_instruments
    return {"items": watchlist_instruments()}


@router.get("/watchlist")
def get_watchlist(principal: AuthPrincipal = Depends(resolve_market_principal)) -> dict:
    return {"items": _service.list_watchlist(principal.account_id)}


@router.post("/watchlist")
@router.post("/watchlist/items")
def add_watchlist_item(
    req: WatchlistAddRequest,
    principal: AuthPrincipal = Depends(resolve_market_principal),
) -> dict:
    account_id = principal.account_id
    return _service.add_watchlist(account_id, req.symbol, req.label)


@router.delete("/watchlist/{symbol:path}")
@router.delete("/watchlist/items/{symbol:path}")
def remove_watchlist_item(
    symbol: str,
    principal: AuthPrincipal = Depends(resolve_market_principal),
) -> dict:
    return _service.remove_watchlist(principal.account_id, symbol)


# ── Mock orders ──────────────────────────────────────────────────────────────


@router.get("/paper-desk/{symbol}")
def paper_desk(symbol: str, principal: AuthPrincipal = Depends(resolve_market_principal)) -> dict:
    return _service.paper_desk(principal.account_id, _validate_ticker_symbol(symbol))


@router.post("/paper-desk/{symbol}/check")
def check_paper_limits(symbol: str, principal: AuthPrincipal = Depends(resolve_market_principal)) -> dict:
    try:
        return _service.check_symbol_orders(principal.account_id, _validate_ticker_symbol(symbol))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/orders/{order_id}/recheck")
def recheck_order(order_id: str, principal: AuthPrincipal = Depends(resolve_market_principal)) -> dict:
    try:
        return _service.recheck_order(principal.account_id, order_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/orders")
def list_orders(principal: AuthPrincipal = Depends(resolve_market_principal)) -> dict:
    return {"orders": _service.list_orders(principal.account_id)}


@router.post("/orders")
def place_order(
    req: PlaceOrderRequest,
    principal: AuthPrincipal = Depends(resolve_market_principal),
) -> dict:
    account_id = principal.account_id
    try:
        return _service.place_order(
            session_id=account_id,
            symbol=req.symbol,
            side=req.side,
            order_type=req.order_type,
            quantity=req.quantity,
            limit_price=req.limit_price,
            client_order_id=req.client_order_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/orders/{order_id}/cancel")
def cancel_order(
    order_id: str,
    req: CancelOrderRequest = Body(default_factory=CancelOrderRequest),
    principal: AuthPrincipal = Depends(resolve_market_principal),
) -> dict:
    del req
    account_id = principal.account_id
    try:
        return _service.cancel_order(account_id, order_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


# ── Portfolio / PnL ──────────────────────────────────────────────────────────


@router.get("/portfolio")
def get_portfolio(principal: AuthPrincipal = Depends(resolve_market_principal)) -> dict:
    return {**_service.portfolio_summary(principal.account_id), "legacy_portfolios": legacy_portfolios(principal.account_id)}


@router.post("/portfolio/reset")
def reset_portfolio(
    req: ResetPortfolioRequest = Body(default_factory=ResetPortfolioRequest),
    principal: AuthPrincipal = Depends(resolve_market_principal),
) -> dict:
    del req
    account_id = principal.account_id
    return _service.reset_portfolio(account_id)
