# PHỤ LỤC

*(Ghi chú: Theo đề cương tổng thể báo cáo, Phụ lục C, D và E thuộc phần thực nghiệm, kiểm chứng và ảnh chụp giao diện sẽ được tổng hợp riêng trong chương thực nghiệm; tài liệu này cung cấp đầy đủ **Phụ lục A, B, F và G** gắn trực tiếp với kiến trúc và mã nguồn hệ thống.)*

---

## PHỤ LỤC A — MÔ TẢ KIẾN TRÚC CHI TIẾT VÀ SƠ ĐỒ ERD CỠ LỚN

### A.1. Chi tiết phân vùng module trong Backend (`src/risk_dashboard/`)

Hệ thống Backend được tổ chức theo cấu trúc Modular Monolith kết hợp các dịch vụ tách tiến trình, chia thành 6 nhóm thư mục chính:

| Thư mục gốc | Vai trò kiến trúc | Các mô-đun / thành phần tiêu biểu |
| --- | --- | --- |
| `api/` | HTTP Entrypoint & Middleware | `main.py` (`app = create_app()`), `middleware.py` (`APIKeyMiddleware`, `RequestLoggingMiddleware`) |
| `app/` | Khởi tạo, Cấu hình & Registry | `bootstrap/app_factory.py`, `bootstrap/lifecycle.py` (`on_startup`), `config/settings.py`, `registry/registry.py`, `registry/product_domains.py` |
| `data/` & `pipeline/` | Connectors & ETL đa tần suất | `interfaces.py` (`MarketSource`, `MacroSource`), `etl.py` (`align_mixed_frequency`), `universe_fetch.py`, `financials.py`, `panel_materialize.py` |
| `platform/` | Hạ tầng dùng chung (Cross-cutting) | `database/connection.py` (`connect_db`, `open_db`), `database/migrate.py`, `ai_runtime/`, `model_runtime/`, `runtime/panel_store.py`, `security/rate_limit.py` |
| `engines/` | Lõi tính toán độc lập | `engines/quant/` (`xgb_engine.py`, `var_engine.py`, `shap_explain.py`, `advanced_engine.py`, `eod_pipeline.py`) và `engines/agents/` (`graph.py`, `narrative.py`, `reviewer.py`, `router.py`) |
| `modules/` | 17 Vertical Slice Modules | `auth`, `home_onboarding`, `learning`, `ai_tutor`, `financials_product`, `data_hub`, `market_portfolio`, `news_intelligence`, `pro_lab`, `agentic_core`, `quant_risk`, `analytics_monitoring`, `trust_safety`, `admin_cms`, `internal_ops`, `system_surface`, `legacy_gate` |

### A.2. Sơ đồ ERD cỡ lớn (Phân nhóm đầy đủ 50+ bảng SQLite)

Sơ đồ thực thể liên kết đầy đủ được xuất tại [04_database_erd.mmd](../diagrams/04_database_erd.mmd) và hiển thị dưới dạng hình ảnh độ phân giải cao trong **Hình 2.4** (`../assets/diagrams/04_database_erd.png`). Để phục vụ tra cứu chi tiết toàn bộ các bảng đã qua 27 bước di trú (`001_baseline` → `027_specialist_chats_all_agents`), Bảng A.1 liệt kê đầy đủ danh sách bảng theo từng phân hệ:

| Nhóm miền dữ liệu | Danh sách bảng trong `northstar.db` |
| --- | --- |
| **1. Định danh & Phân quyền** | `accounts`, `account_sessions`, `access_role_assignments`, `access_tokens`, `app_kv` |
| **2. Trang chủ & Định hướng** | `onboarding_sessions`, `onboarding_profiles`, `home_states`, `home_journey_cards`, `home_journey_feedback` |
| **3. Học viện Learn Hub** | `learning_home_states`, `learning_lesson_progress`, `learning_cms_documents`, `learning_topics`, `learning_courses`, `learning_videos`, `learning_books`, `learning_papers`, `learning_resource_topics`, `learning_crawl_runs`, `learning_fts_index` (FTS5), `learning_agent_checkpoints`, `learning_verified_events`, `learning_progress_receipts`, `learning_video_transcripts`, `learning_video_quizzes`, `learning_video_checkpoints` |
| **4. Phân tích BCTC** | `company_financial_datasets`, `company_financial_periods`, `bctc_evidence_memos`, `bctc_upload_ownership`, `student_income_statement_notes` |
| **5. Thị trường & Hàng hóa** | `mp_watchlist_items`, `mp_paper_accounts`, `mp_orders`, `mp_holdings`, `commodity_instruments`, `commodity_quotes` |
| **6. Tin tức & Social** | `news_articles`, `news_fetch_runs`, `saved_news`, `source_health`, `news_highlight_snapshots`, `news_feed_snapshots`, `social_sources`, `social_jobs`, `social_posts`, `social_post_sources`, `social_post_revisions`, `social_saved_posts`, `social_feed_snapshots`, `social_worker_state`, `telegram_news_deliveries`, `telegram_news_translations`, `telegram_market_deliveries`, `telegram_market_delivery_chunks` |
| **7. Simulation Lab & Quanta** | `quanta_versions`, `quanta_backtests`, `quanta_paper`, `quanta_research`, `quanta_office_drafts`, `pro_lab_blueprints`, `pro_lab_experiments`, `pro_lab_experiment_runs`, `pro_lab_workspaces`, `pro_lab_audit_logs`, `simulation_experiment_specs`, `simulation_action_proposals`, `simulation_action_receipts` |
| **8. Multi-Agent & Specialist SSE** | `agentic_runs`, `agentic_steps`, `agentic_tool_calls`, `agentic_artifacts`, `agentic_action_proposals`, `agentic_action_receipts`, `agentic_memory_proposals`, `agentic_memory_items`, `specialist_chats`, `specialist_chat_turns`, `ai_conversation_sessions`, `ai_messages`, `ai_feedback`, `ai_event_logs` |
| **9. Quản trị, Giám sát & Di trú** | `cms_content_items`, `cms_content_versions`, `cms_review_tasks`, `cms_publish_events`, `cms_ai_generation_logs`, `cms_analytics_snapshots`, `trust_safety_audit_logs`, `trust_safety_incidents`, `analytics_events`, `analytics_kpi_snapshots`, `ops_metric_snapshots`, `ops_alert_events`, `ingest_runs`, `schema_migrations` |

---

## PHỤ LỤC B — DANH MỤC ENDPOINT CHÍNH KÈM MẪU REQUEST/RESPONSE

Các mẫu JSON dưới đây được trích khớp chính xác từ Pydantic schemas và router trong `src/risk_dashboard/`.

### B.1. Đăng nhập tài khoản (`POST /api/v1/public/auth/login`)

* **Schema**: `LoginRequest` → `AuthSessionResponse` (`modules/auth/schemas/auth.py`).
* **Request JSON**:
```json
{
  "email": "sinhvien@northstar.edu.vn",
  "password": "MatKhauAnToan123"
}
```
* **Response JSON (200 OK)**:
```json
{
  "session_id": "sess_9a8f12c4e7b041d28c5531a8",
  "profile": {
    "account_id": "acc_01J9X7K2M4P5Q6R8",
    "email": "sinhvien@northstar.edu.vn",
    "name": "Nguyen Van A",
    "session_mode": "server_account"
  }
}
```

### B.2. Bản đồ nhiệt thị trường VN30 (`GET /api/v1/public/data-hub/vn-market/heatmap`)

* **Router**: `modules/data_hub/api/public.py` (`get_vn_heatmap`).
* **Response JSON (200 OK)**:
```json
{
  "items": [
    {
      "symbol": "FPT",
      "name": "CTCP FPT",
      "sector": "Công nghệ thông tin",
      "price": 136500.0,
      "change_pct": 1.87,
      "market_cap": 200500.0,
      "volume": 3421000
    }
  ],
  "total": 30,
  "as_of": "2026-11-28T08:00:05+00:00",
  "last_success_at": "2026-11-28T08:00:05+00:00",
  "age_seconds": 12.4,
  "source": "ssi",
  "freshness": "fresh",
  "stale_reason": null,
  "refresh_requested": false,
  "market_session": "closed",
  "refresh_interval_seconds": 300,
  "units": {
    "price": "VND",
    "value": "VND",
    "market_cap": "billion VND",
    "volume": "shares"
  }
}
```

### B.3. Chạy mô hình rủi ro định lượng EOD (`POST /eod/run`)

* **Schema**: `EODRequest` → `EODRunManifest` (`modules/quant_risk/api/public.py`, `schemas/snapshots.py`).
* **Request JSON**:
```json
{
  "as_of": "2026-11-28",
  "run_id": null
}
```
* **Response JSON (200 OK — rút gọn các trường trọng yếu)**:
```json
{
  "run_id": "4e1c8b2d-7a91-4b22-a311-90f8c1d4e201",
  "as_of": "2026-11-28",
  "quant": {
    "run_id": "4e1c8b2d-7a91-4b22-a311-90f8c1d4e201",
    "model_version": "skhgb-v4-hybrid",
    "decision_score": 0.42,
    "risk_score_2w": 0.44,
    "risk_regime": "neutral",
    "horizons": {
      "p_decline_1w": 0.39,
      "p_decline_2w": 0.44,
      "p_decline_1m": 0.45,
      "expected_drawdown_pct": -2.15
    },
    "shap_top": [
      {"feature_name": "usd_vnd_1m_change_pct", "share": 0.34, "direction": "increases_risk"},
      {"feature_name": "breadth_above_ma20_pct", "share": 0.28, "direction": "decreases_risk"}
    ],
    "var_summary": {"fitted": true, "n_obs": 480, "max_lag": 2, "note": "VAR đa biến ước lượng được; kênh vĩ mô và chỉ số thị trường tương tác động."},
    "dominant_feature": "usd_vnd_1m_change_pct"
  },
  "narrative": {
    "headline": "DECISION SCORE: 42/100, rủi ro 2 tuần ~44%",
    "verification_flag": true
  },
  "review": {
    "ok": true,
    "mismatches": []
  }
}
```

### B.4. Đặt lệnh Paper Trading (`POST /api/v1/market-portfolio/orders`)

* **Schema**: `PlaceOrderRequest` (`modules/market_portfolio/schemas/legacy_requests.py`). Header bắt buộc: `Authorization: Bearer <session_id>`.
* **Request JSON**:
```json
{
  "client_order_id": "550e8400-e29b-41d4-a716-446655440000",
  "symbol": "FPT",
  "side": "BUY",
  "order_type": "LO",
  "quantity": 200,
  "limit_price": 135000
}
```

### B.5. Hội thoại Trợ lý Chuyên biệt SSE (`POST /api/v1/public/agentic/chats/{agent}/{cid}/turns/stream`)

* **Router**: `modules/agentic_core/api/specialist_chats.py` (`NewTurn` với `agent = "market"`, `MarketContext`).
* **Request JSON**:
```json
{
  "request_id": "6f9619ff-8b86-d011-b42d-00cf4fc964ff",
  "revision": 0,
  "prompt": "Đánh giá rủi ro mã FPT và tỷ trọng danh mục hiện tại?",
  "context": {
    "tab": "thi_truong",
    "symbol": "FPT",
    "exchange": "HOSE"
  }
}
```
* **Response Stream (`text/event-stream`)**:
```text
event: meta
data: {"model": "gpt-4o-mini", "subject": "FPT"}

event: delta
data: {"delta": "Theo dữ liệu chốt phiên gần nhất, FPT đang giao dịch..."}

event: done
data: {"sequence": 1, "revision": 1, "subject": "FPT", "reply": {"source": "openai", "model": "gpt-4o-mini", "answer": "...", "citations": [{"label": "Bảng giá VN30 & Danh mục giấy", "url": null}]}}
```

### B.6. Kiểm định AutoQuant Holdout (`POST /api/v1/public/simulation/workspace/research`)

* **Schema**: `ResearchPlan` (`modules/pro_lab/api/quanta_workspace.py`).
* **Request JSON**:
```json
{
  "generation": "templates",
  "ticker": "FPT",
  "start": "2024-01-02",
  "holdout_start": "2025-11-03",
  "end": "2026-04-01",
  "capital": 100000000,
  "slippage_bps": 5
}
```

### B.7. Khởi tạo phiên Trading Office 12 Agents (`POST /api/v1/public/simulation/office/sessions`)

* **Schema**: `AnalysisRequest` (`modules/pro_lab/api/trading_office.py`).
* **Request JSON**:
```json
{
  "ticker": "FPT",
  "date": "2026-11-28",
  "provider": "google",
  "quick_model": "gemini-2.5-flash",
  "deep_model": "gemini-2.5-pro",
  "analysts": ["market", "social", "news", "fundamentals"],
  "depth": 2,
  "language": "Vietnamese"
}
```

---

## PHỤ LỤC F — TRÍCH ĐOẠN MÃ NGUỒN TIÊU BIỂU

### F.1. Cấu hình SQLite WAL, Khóa ngoại và Busy Timeout (`src/risk_dashboard/platform/database/connection.py`)

```python
def _configure_pragmas(conn: sqlite3.Connection, *, file_backed: bool) -> None:
    """Apply safe per-connection concurrency and integrity PRAGMAs."""
    conn.execute("PRAGMA busy_timeout=15000")
    conn.execute("PRAGMA foreign_keys=ON")
    if not file_backed:
        return
    row = conn.execute("PRAGMA journal_mode").fetchone()
    if not row or str(row[0]).lower() != "wal":
        conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
```
*(Trích lines 32–41 của `src/risk_dashboard/platform/database/connection.py`, hàm `_configure_pragmas` thực tế áp dụng các PRAGMA đồng thời trước khi kiểm tra migration).*

### F.2. Ước lượng VAR theo AIC và Giải thích TreeSHAP (`var_engine.py` & `shap_explain.py`)

```python
# src/risk_dashboard/engines/quant/var_engine.py
def fit_var_summary(panel: pd.DataFrame, maxlags: int = 4) -> VarSummary:
    data = _prep_var_df(panel)
    n_obs = len(data)
    if n_obs < maxlags + 10:
        return VarSummary(fitted=False, n_obs=n_obs, max_lag=maxlags, note="insufficient_obs")
    try:
        model = VAR(data)
        res = model.fit(maxlags=maxlags, ic="aic")
    except Exception as exc:
        return VarSummary(fitted=False, n_obs=n_obs, max_lag=maxlags, note=f"var_error:{exc}")
    return VarSummary(fitted=True, n_obs=n_obs, max_lag=int(res.k_ar), note="ok")
```

```python
# src/risk_dashboard/engines/quant/shap_explain.py
def contributions_from_tree_model(
    model: Any, row: pd.Series, feature_names: list[str]
) -> list[ShapContribution]:
    X = row[feature_names].astype(float).to_frame().T
    try:
        explainer = shap.TreeExplainer(model)
        raw = explainer.shap_values(X)
    except Exception:
        explainer = shap.Explainer(model, X)
        raw = explainer(X).values
    ...
    abs_vals = np.abs(sv)
    total = abs_vals.sum() + 1e-9
    shares = abs_vals / total
    directions = ["increases_risk" if val > 0 else "decreases_risk" for val in sv]
```

### F.3. Khớp lệnh Backtest Quanta DSL: Lô 100 cp, Phí 0,15%/0,25% và T+2.5 (`frontend/src/features/simulation-lab/utils/quantaExecution.js`)

```javascript
export const BUY_FEE = 0.0015
export const SELL_FEE = 0.0025

// ... trong hàm advanceAccount(account, bar, index, strategy, options):
const tradable = !dailyV2 || (Number.isFinite(bar.volume) && bar.volume > 0)
const order = tradable && account.pending && bar.time > account.pending.signalTime ? account.pending : null
const rate = slippageBps / 10000
if (order?.side === 'buy' && !account.position) {
  const price = bar.open * (1 + rate)
  const shares = Math.floor((account.cash * order.allocation) / (price * (1 + BUY_FEE) * 100)) * 100
  const cost = shares * price * (1 + BUY_FEE)
  ...
} else if (
  order?.side === 'sell' &&
  account.position &&
  account.session - account.position.entrySession >= (dailyV2 ? 3 : 2)
) {
  const p = account.position
  const price = bar.open * (1 - rate)
  const fee = p.shares * price * SELL_FEE
  const proceeds = p.shares * price - fee
  const pnl = proceeds - p.cost
  ...
}
```

### F.4. Cổng kiểm duyệt số liệu ClaimLedger chống ảo giác (`src/risk_dashboard/modules/agentic_core/application/review.py`)

```python
def review_claims(
    claims: tuple[Claim, ...],
    evidence: dict[str, str] | None,
) -> ReviewedArtifact:
    evidence = evidence or {}
    reviewed = tuple(_review_claim(claim, evidence) for claim in claims)
    ledger = ClaimLedger(claims=reviewed)
    accepted = tuple(claim.statement for claim in reviewed if claim.status is ClaimStatus.ACCEPTED)
    if not accepted:
        return ReviewedArtifact(
            status=ClaimStatus.BLOCKED,
            text=_NO_REVIEWED_CLAIMS,
            ledger=ledger,
        )
    return ReviewedArtifact(
        status=ClaimStatus.ACCEPTED,
        text="\n".join(accepted),
        ledger=ledger,
    )
```

---

## PHỤ LỤC G — HƯỚNG DẪN CÀI ĐẶT VÀ CHẠY LẠI HỆ THỐNG

### G.1. Yêu cầu môi trường

* **Hệ điều hành**: macOS hoặc Linux (Docker Engine + Docker Compose v2 nếu chạy container).
* **Phiên bản phần mềm (chạy trực tiếp không qua Docker)**:
  * Python `>= 3.10` (khuyến nghị Python 3.12 theo `Dockerfile`).
  * Node.js `>= 22` và `npm` (cần cho build Frontend Vite 8 và tiến trình con `quantaRunner.mjs` của Backend).
  * Tesseract OCR (`tesseract-ocr`, `tesseract-ocr-eng`, `tesseract-ocr-vie`) nếu dùng chức năng OCR BCTC dạng ảnh/PDF scan.

### G.2. Cấu hình biến môi trường

Sao chép tệp mẫu `.env.example` thành `.env` tại thư mục gốc dự án và điền các khóa cần thiết:
```bash
cp .env.example .env
```
Các biến quan trọng trong `.env` (chi tiết xem `.env.example`):
* `RISK_DASHBOARD_DB_PATH=data/db/northstar.db` — đường dẫn cơ sở dữ liệu SQLite trung tâm.
* `AI_PROVIDER=google`, `AI_MODEL=gemini-3.5-flash`, `GEMINI_API_KEY=...` — cấu hình mô hình cho tầng `platform.ai_runtime`.
* `OPENAI_API_KEY=...` — dùng cho các trợ lý SSE trong `specialist_prompts.py` và Trading Office.
* `COMMERCIAL_DATA_ONLY=1` — đặt `0` nếu chạy thử nghiệm cục bộ cần kéo feed trực tiếp từ `vnstock`/`yfinance`/`SSI`/`VCI`.
* `API_SECRET_KEY=...` — khóa bảo vệ các endpoint `/admin/*` và `/api/v1/pro/*` (để trống ở môi trường local nếu chỉ dùng luồng public).

### G.3. Phương án 1 — Khởi chạy bằng Docker Compose (Khuyên dùng)

Dự án cung cấp `docker-compose.yml` (3 dịch vụ: `app`, `trading-office`, `social-worker`) và `docker-compose.override.yml` (thêm dịch vụ `frontend` watch build và mở cổng `8080:8000` để hot-reload trong quá trình phát triển).

1. **Build và khởi động toàn bộ cụm dịch vụ**:
   ```bash
   # Build các image (dùng Makefile để tránh lỗi Bake trên đường dẫn Unicode)
   make docker-build
   # Hoặc build cả trading-office
   docker compose build
   # Khởi chạy nền
   docker compose up -d
   ```
2. **Kiểm tra trạng thái dịch vụ**:
   ```bash
   docker compose ps
   curl -s http://localhost:8000/health   # (hoặc cổng 8080 nếu dùng override)
   ```
3. **Xem log và dừng hệ thống**:
   ```bash
   docker compose logs -f app
   docker compose down
   ```

### G.4. Phương án 2 — Cài đặt và chạy cục bộ (Python venv + Vite Dev Server)

1. **Thiết lập môi trường Python & Frontend**:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -e ".[dev,auto]"
   cd frontend && npm ci && cd ..
   ```
2. **Nạp dữ liệu thị trường và huấn luyện mô hình lần đầu**:
   ```bash
   # Tải danh sách mã VN30/VNINDEX
   .venv/bin/risk-fetch-universe
   # Tạo Parquet panel EOD và huấn luyện mô hình Quant
   .venv/bin/risk-eod-ingest
   .venv/bin/risk-train-model
   # (Tùy chọn) Tải dữ liệu BCTC và crawl học liệu Learn Hub
   .venv/bin/risk-fetch-financials
   .venv/bin/risk-learning-crawl
   ```
3. **Chạy đồng thời Backend và Frontend**:
   ```bash
   # Terminal 1: FastAPI (cổng 8000, tự động reload)
   .venv/bin/uvicorn risk_dashboard.api.main:app --reload --app-dir src --host 0.0.0.0 --port 8000

   # Terminal 2: Frontend Vite dev server (cổng 5173)
   cd frontend && npm run dev
   ```
4. **Chạy bộ kiểm thử xác minh hệ thống**:
   ```bash
   # Kiểm thử Backend cách ly (tự động cấp SQLite tạm trước khi import)
   .venv/bin/python scripts/qa/run_isolated_tests.py -- --tb=short

   # Kiểm thử Frontend (Lint, CSS, A11y, Unit test và Build)
   cd frontend && npm run lint && npm run lint:css && npm run test:unit && npm run build
   ```
