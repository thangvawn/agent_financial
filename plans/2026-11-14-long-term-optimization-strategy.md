# Chiến lược Review & Tối ưu Dài hạn — Northstar (Risk Dashboard)

Ngày: 2026-11-14 · Điều phối qua Swarm (`architect`, `fe_auditor`, `db_perf`, `security_bugs`).

## 1. Đã tối ưu trực tiếp trên workspace (Phase 1A — Không đụng 55 file đang dở)

| Hạng mục | File đã sửa / thêm | Kết quả |
|---|---|---|
| SQLite concurrency & toàn vẹn | `src/risk_dashboard/platform/database/connection.py` | Bật `PRAGMA foreign_keys=ON`, `PRAGMA busy_timeout=15000`; `journal_mode=WAL` & `synchronous=NORMAL` cho DB file; hỗ trợ sạch `:memory:`. |
| Non-blocking Ops Telemetry & Secret Check | `src/risk_dashboard/api/middleware.py`, `src/risk_dashboard/modules/analytics_monitoring/application/emitter.py` | Queue nền có giới hạn (`2048`, batch `32`, flush `0.5s`), skip static/probe, sample fast GET (`1/10`), thay `!=` bằng `hmac.compare_digest`. |
| Giữ giới hạn dung lượng Screener | `src/risk_dashboard/modules/data_hub/infrastructure/screener_store.py` | Bổ sung retention `VN_SCREENER_MAX_SNAPSHOTS=3` & `prune_snapshots()`, giữ `latest.json` (giảm phình từ 395 MB / 15 file). |
| Vá lỗi runtime `F821` | `src/risk_dashboard/engines/quant/analytics.py`, `internal_ops/application/synthesizer.py`, `market_portfolio/application/agent_tools.py` | Sửa `UnboundLocalError` biến `record` ở `AdaptiveConformalVaR.update()` và các type annotation thiếu import (`0` lỗi `F821`/`F811` trong `src/`). |
| Chặn giả mạo `account_id` qua `?session_id=` | `src/risk_dashboard/modules/auth/application/dependencies.py` | `resolve_surface_principal` chặn `acc_*`, `account_id` có sẵn trong DB, ký tự thừa/quá dài bằng HTTP 401; giữ nguyên luồng anonymous/onboarding. |
| Test hồi quy mới (<200 dòng/file) | `tests/platform/test_database_pragmas.py`, `tests/unit/test_middleware_and_emitter.py`, `tests/unit/test_screener_store_retention.py`, `tests/unit/test_adaptive_conformal_var.py`, `tests/security/test_surface_principal_hardening.py` | Bổ sung 5 bộ test chuyên biệt cho PRAGMA, async emitter, retention, conformal VaR và IDOR/session hardening. |

## 2. Cần xử lý ngay ở đợt commit kế tiếp (Phase 1B — Nằm trong/liên quan 55 file đang sửa)

1. **Sửa lỗi ghi nhầm vào `src/data/`:** `derivatives_feed.py:33` và `market_portfolio/api/public.py:28` dùng `parents[4]` (trỏ vào `src/`) thay vì `parents[5]` / `get_settings().project_root`. Chuẩn hóa về `data/vn_market/` và bỏ `src/data/` khỏi Git.
2. **Hardening BCTC & Market Profile:**
   - `market_portfolio/api/public.py:50-120`: validate `symbol` (`^[A-Z0-9._-]{1,16}$`), check `is_relative_to()`, thêm TTL + ghi atomic.
   - `financials_product/api/public.py:28-41`: bỏ `anon_upload_client` dùng chung; cấp token `anon_<uuid>` theo phiên upload và chặn `acc_*` ở `_workbook_owner`.
3. **Đồng bộ thư viện & AI config:**
   - `global_market_feed.py:1192-1195` dùng alias `"ME"`/`"YE"` (`pandas>=2.2`), cần nâng ràng buộc `pyproject.toml:13` hoặc thêm tương thích pandas 2.1.
   - `news_intelligence/application/social_service.py:608`: thêm giá trị mặc định cho `next(...)` tránh `StopIteration` 500.
   - Thống nhất `DEFAULT_GEMINI_MODEL` giữa `google_gemini.py:15` (`gemini-2.5-flash`) và `agentic_core/application/graph.py:97,203` (`gemini-3.5-flash`).
4. **Sửa nhanh Frontend:**
   - Gỡ `animejs` và `autoprefixer` khỏi `frontend/package.json`.
   - `Auth3DObjectCanvas.jsx:301-309`: dispose geometries/materials khi unmount, pause rAF khi `document.hidden`, guard `h === 0`.
   - `AuthPage.jsx:14-29`: reset `googleIdentityScriptPromise = null` khi `onerror`.
   - `useSocialFeed.js:674,727`: đổi tên `const fetch` tránh che global `fetch`; đồng bộ `dataRef` trong `useEffect`.
   - `AppShellRoutes.jsx`: bọc `<ErrorBoundary key={renderedView}>` theo từng route.
5. **Làm sạch `.env.example` & `docker-compose.yml`:** Bỏ `redis` + `redis-data` không dùng; tách dev (`--reload`, `npm run build -- --watch`) sang `docker-compose.override.yml`; xóa `ADMIN_TRADING_LAB_KEY=1234`, `PRO_LAB_LOCAL_TEST_OPEN=1`, client ID thật và `OPENAI_API_KEY` thừa trong `.env.example`.

## 3. Lộ trình Dài hạn (Phase 2 & Phase 3)

### Phase 2 — Gọn kiến trúc & Hiệu năng tải trang (1–2 sprint)
- **Dỡ bỏ 91 MB PDF khỏi `frontend/public/learning-assets/books/`:** Phục vụ duy nhất từ `data/learning_assets/books/` qua mount `/learning-assets` ở `app_factory.py`, giảm ~91 MB mỗi lần `vite build` và Docker image.
- **Lazy-load sub-tabs Frontend:** Tách `lazy()` trong `LearningHomePage.jsx` (292 KB → ~50 KB đầu), `MarketPortfolioPage.jsx` (200 KB) và `BctcLabPage.jsx` (125 KB); gộp Google Fonts từ 7 xuống 2–3 họ trong `index.html`.
- **Tách CSS & Monoliths (<200–300 dòng/file):**
  - Backend: tách `financials_product/api/public.py` (2.150 L), `pro_lab/application/services.py` (1.312 L), `global_market_feed.py` (1.311 L), `engines/quant/backtest.py` (1.160 L).
  - Frontend: tách `GlobalTerminalPage.jsx` (3.108 L) & `global-terminal.css` (2.830 L), dọn rule chết trong `home.css` (3.883 L), bỏ render-phase `setState` ở `AppShell.jsx:60-63` & `BctcLabPage.jsx:357-382`, tách `<ChartLegend />` khỏi `LightweightChartPanel.jsx` để không re-render 60fps.
- **Gỡ mã legacy đã ngắt mount (~7.839 L):** Tách phụ thuộc ở `home_onboarding`, `analytics_monitoring`, `admin_cms` và test helpers, rồi lưu trữ/xóa `community`, `goals`, `financial_health`, `guided_investing`; gộp wrapper 1 file (`home`, `simulation_lab`, `watchlist_product`, `portfolio_product`); bỏ `openpyxl`, `pdfplumber`, `markitdown`, `langchain-core` khỏi `pyproject.toml`.
- **Đưa `ruff` về xanh trên CI:** Chạy `ruff check --fix` cho lỗi format/import và xử lý dần 3.835 cảnh báo để job `lint` trên GitHub Actions chạy thông suốt.

### Phase 3 — Nền tảng & Vòng đời ML/Data bền vững
- **Thay `pickle` bằng artifact có manifest:** Thay `pickle.load`/`dump` trong `eod_pipeline.py` & `train_job.py` bằng `skops`/`joblib` + JSON manifest (`sklearn_version`, `feature_schema_hash`, `sha256`), train lại `latest_model.pkl`, gỡ khóa `scikit-learn>=1.6,<1.7` và xóa shim `risk_dashboard.quant.xgb_engine` + 9 `.pkl` cũ (3/2026).
- **Chuẩn hóa Server State & Design System FE:** Dùng `@tanstack/react-query` đồng bộ thay cho custom `useEffect + AbortController` lặp lại ở nhiều page; đặt `@layer base, components, utilities` để bỏ dần 382 `!important`.
- **An toàn vận hành & Dữ liệu thật:** Thêm `CORSMiddleware`, rate-limit cho `/auth/*` & LLM/crawler, script backup SQLite định kỳ (`sqlite3 .backup`), và hoàn thiện `QSC-04/05` (data lịch sử & walk-forward backtest).

