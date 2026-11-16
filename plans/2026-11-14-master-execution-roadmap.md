# Master 90-Day Execution Roadmap — Northstar Finance Lab

Ngày: 2026-11-14 · Trạng thái: Kế hoạch tích hợp (`WORKFLOW.md`: tác vụ kiến trúc/kinh doanh mới đi qua `proposed -> ready` tại các Decision Gate).
Tài liệu nguồn:
- Product, UX & GTM: [`2026-11-14-plan-product-ux-gtm.md`](file:///Users/mac/Documents/Du%CC%9B%CC%A3%20a%CC%81n%20Agent%20Ta%CC%80i%20chi%CC%81nh/plans/2026-11-14-plan-product-ux-gtm.md) (65 dòng)
- Engineering, Architecture & Infra: [`2026-11-14-plan-tech-infra-cleanup.md`](file:///Users/mac/Documents/Du%CC%9B%CC%A3%20a%CC%81n%20Agent%20Ta%CC%80i%20chi%CC%81nh/plans/2026-11-14-plan-tech-infra-cleanup.md) (54 dòng)
- Legal, Compliance & Data-Licensing: [`2026-11-14-plan-legal-compliance-data.md`](file:///Users/mac/Documents/Du%CC%9B%CC%A3%20a%CC%81n%20Agent%20Ta%CC%80i%20chi%CC%81nh/plans/2026-11-14-plan-legal-compliance-data.md) (108 dòng)

---

## 1. Điều phối Phụ thuộc Xuyên nhóm (Cross-Plan Reconciliation)

1. **Tài sản PDF (`legal_ops` chạy trước `tech_lead S2.1`):** Sprint 0 xóa triệt để `the-intelligent-investor.pdf`, `how to read a financial statement.pdf`, 297 dòng `archive_org`, stub `.mp4` và 3 file `openstax-*.pdf` (`CC BY-NC-SA 4.0`) khỏi phân phối thương mại. Sang Sprint 1–2, `S2.1` chỉ di chuyển phần học liệu hợp pháp còn lại sang `data/learning_assets/books/` phục vụ qua `LearningAssetStaticFiles`.
2. **Khóa `pro_lab` & `AuthPage.jsx` (`S0.1` -> `Legal` + `WEDGE`):** `tech_lead S0.1` commit 68 thay đổi hiện hữu trước; kế tiếp `legal_ops` xóa prompt `buy|hold` + đặt `PRO_LAB_LOCAL_TEST_OPEN=0`, song song `WEDGE-01/02` gắn feature flag ẩn `pro_lab` & `news_social`. Mọi sửa đổi trên `AuthPage.jsx` (`UX-P1-05` + PDPD `/terms`, `/privacy`, opt-in consent) gộp thành **1 vertical slice** để tránh xung đột.
3. **Ổn định `BctcLabPage.jsx` & `public.py` trước khi tách Monolith:** `UX-P0-04`, `UX-P1-06`, `UX-P1-10` sửa lỗi UI/API trên `financials_product/api/public.py` và `BctcLabPage.jsx` xong ở Sprint 1, sau đó `S2.2` (lazy-load) & `S3.1` (tách 2,192L `public.py`) mới thực hiện ở Sprint 2.
4. **Cơ chế Gating `proposed -> ready` (`WORKFLOW.md`):** Các đầu việc vệ sinh Git, bảo mật, bản quyền và lỗi UX P0/P1 chuyển `ready` ngay. Các hạng mục chạm mô hình doanh thu (`Tier/VietQR`), `LH-PRINT-01`, gỡ `quant_research` (`S3.3`), và pilot B2B2C giữ ở `proposed` tới khi vượt qua Gate 1 & Gate 2.

---

## 2. Lộ trình Thực thi 90 Ngày (4 Sprint)

### Sprint 0: Stop the Bleeding & Commit (Ngày 1–7)
*Trọng tâm: Khóa sạch rò rỉ bản quyền/secret, chốt Git baseline, ngắt scraping & ngôn ngữ tư vấn.*

| Thứ tự | Đầu việc tích hợp (Vertical / Infra Slice) | Owner | Phụ thuộc | Tiêu chí xong (AC) |
|---|---|---|---|---|
| **0.1** | `S0.1` Commit nguyên tử 68 file (5 nhóm), `S0.2` xóa `src/data/`, `S0.3` prune `vn_screener/snapshots` (<=3) & xóa `.bak`, `S0.4` thêm `backup_sqlite.sh` + `make backup-db` | Backend / DevOps | — | `git status` sạch; `test ! -d src/data`; `PRAGMA integrity_check` pass |
| **0.2** | Xóa `client_secret_*.json`, `gen-lang-client-*.json`; làm sạch `.env.example` (`ADMIN_TRADING_LAB_KEY=""`, `PRO_LAB_LOCAL_TEST_OPEN=0`) | DevOps / Legal | 0.1 | Không còn file secret untracked; `.env.example` sạch placeholder |
| **0.3** | IP Blocker Cleanup: xóa PDF lậu/OpenStax NC/stub `.mp4`, xóa 297 dòng `archive_org` trong `learning_books`, khóa `reader_proxy.py` allowlist & crawler NC | Legal / Content / BE | 0.1 | `learning_books` = `0` `archive_org`; `GET /api/v1/public/learning/catalog?kind=book` sạch bản quyền |
| **0.4** | Ngắt `buy|hold` & `Portfolio Manager` trong `pro_lab/api/ai_prompts.py`; tắt flag `ENABLE_SOCIAL_WORKER=0` & ngắt `yfinance`/scraping trên paid surface; triển khai `WEDGE-01` (`/api/v1/public/system/capabilities` + domain flags) | Backend / Legal | 0.1 | `grep -rnE "buy\|hold\|Portfolio Manager"` = `0`; endpoint ẩn trả `403/404` |

> **Gate 0 (Cuối Ngày 7 — Go/No-Go vào Sprint 1):** `git status` sạch; 0 file secret/IP vi phạm trong repo & DB; `PRO_LAB_LOCAL_TEST_OPEN=0`; `make backup-db` chạy thành công; isolated backend tests pass. **No-Go** nếu còn tài sản vi phạm bản quyền hoặc `pro_lab` `buy|hold` chưa khóa.

---

### Sprint 1: Core Wedge Polish + Legal/CI Green (Ngày 8–21)
*Trọng tâm: Hợp nhất trải nghiệm "VN BCTC Mastery + Socratic Learn Hub", xanh CI Ruff/FE, hoàn tất PDPD & Guardrail SSC.*

| Thứ tự | Đầu việc tích hợp | Owner | Phụ thuộc | Tiêu chí xong (AC) |
|---|---|---|---|---|
| **1.1** | `S1.1` Dọn 3,830 lỗi Ruff (vá `F821`/`F811` trước -> `--fix` an toàn -> dọn theo module) & mở khóa `lint` trong `.github/workflows/ci.yml`; `S1.3` gỡ 4 deps thừa ở `pyproject.toml` | Backend / QA | Gate 0 | `.venv/bin/ruff check src/ tests/` & `ruff format --check` = 0 lỗi |
| **1.2** | `S1.2` Tách `docker-compose.override.yml`, gỡ `redis`; `S1.4` gắn `CORSMiddleware` (`app_factory.py`) + rate limiter dùng chung (`api/middleware.py`); `S2.4` thống nhất `DEFAULT_GEMINI_MODEL` & quota hook | Platform / Infra | 1.1 | `docker compose -f docker-compose.yml config -q` pass; rate limit auth/AI có unit test |
| **1.3** | `WEDGE-02` & `WEDGE-03`: Ẩn `Simulation Lab` & `News` khỏi `NAV_FLOW`, chuyển `market-portfolio` sang Read-Only VN30 context gắn vào BCTC/Learn Hub | Product / FE | 0.4 | Playwright `1440px`/`390px`: top nav chỉ còn 3 trụ cột; 0 nút đặt lệnh ảo |
| **1.4** | P0 UX Fixes (`UX-P0-01..04`): thay ảnh Webflow ở `HomePage.jsx`, onboarding -> `/learn`, fix header `390px`, fix BCTC `404 /model` & `MiniMarginChart` & `direct-gateway` | Frontend / BE | 1.3 | 0 request `website-files.com`; 0 HTTP 404 tại `/bctc`; `scrollWidth === 390` |
| **1.5** | PDPD + SSC + P1 Auth/Learn/BCTC (`UX-P1-05,06,08,09,10`): trang `/terms` & `/privacy`, opt-in `account_consents` (`DEFAULT 0`), `DELETE /api/v1/public/auth/account` (hoặc `/me/account`), banner & output guard `trust_safety`, sửa BCTC formula bar, checkpoint có dấu, bỏ `/dashboard-static/` & `2×` API calls | Fullstack / Legal | 1.4 | Đăng ký mới lưu `memory=0, analytics=0`; xóa account purge DB + uploads; mỗi API init gọi 1 lần |
| **1.6** | Đóng gói Tầng 1 **Historical Educational Sample Dataset** (VN30 EOD/BCTC chuẩn nguồn) + viết bộ giáo trình VN BCTC tự biên soạn thay thế học liệu bị gỡ | Content / Data | 0.3 | Learn Hub & BCTC chạy đủ bài học/case VN30 với nhãn ngày chốt công khai |

> **Gate 1 (Cuối Ngày 21 — Go/No-Go Public Beta & Sprint 2):** CI `lint` + `test` + `frontend-lint` xanh 100%; Playwright P0/P1 pass trên `1440×900` & `390×844`; hồ sơ PDPD (Terms/Privacy/Consent/Delete/Cross-border notice) & SSC output guard đạt nghiệm thu. **Decision Gate (`proposed -> ready`)**: Product Owner chốt bảng giá Pro (`149k/tháng`, `399k/4 tháng`), hạn mức Free (5 AI/ngày) và phạm vi `LH-PRINT-01`.

---

### Sprint 2: Monetization + Bundle/Monolith Refactor (Ngày 22–49)
*Trọng tâm: Kích hoạt đường thu tiền (VietQR + Tier/Quota), nối liền Unified Wedge Journey, giảm tải bundle & tách monolith.*

| Thứ tự | Đầu việc tích hợp | Owner | Phụ thuộc | Tiêu chí xong (AC) |
|---|---|---|---|---|
| **2.1** | `S2.1` Dỡ PDF hợp pháp còn lại khỏi `frontend/public/` sang `data/learning_assets/books/`; `S2.2` lazy-load sub-tabs (`LearningHomePage`, `MarketPortfolioPage`, `BctcLabPage`); `S2.3` gộp 2–3 Google Fonts, `@layer` CSS, chuẩn hóa React Query | Frontend / Infra | Gate 1 | Bundle `dist` không còn PDF nặng; `npm run lint && lint:css && test:unit && build` pass |
| **2.2** | **Tier Enforcement + VietQR (PayOS/SePay) & VNPay Slice**: Thay `tier="community"` (`dependencies.py:54`) bằng DB `tier` + `ai_runtime` quota/ngày; webhook thanh toán nâng `pro` tức thì (<5s) | Fullstack / PM | Gate 1 (`ready`) | Integration test sandbox QR -> webhook mở quota `pro` không cần logout |
| **2.3** | **Unified Wedge Journey & `LH-PRINT-01`**: Nối `FinancialWorkflowContext` (*Course -> BCTC Ratio Lab -> Socratic AI -> Checkpoint -> A4 Export*); triển khai `MarketDataProvider` adapter cho Tầng 2 (B2B Broker feed) | Fullstack / Product | 2.1, 2.2 | E2E Playwright đi hết 5 bước cho FPT/HPG; xuất bản in A4 tiếng Việt đủ trang |
| **2.4** | `S3.1` Tách 3 BE Monolith (`financials_product/api/public.py`, `pro_lab/services.py`, `global_market_feed.py`) & `S3.2` tách `GlobalTerminalPage.jsx` + dọn `home.css` (<900L) | Backend / Frontend | 1.5, 2.1 | Module tách <300L/file; toàn bộ `test_financial_analysis.py`, `test_bctc_remediation.py`, `test_pro_lab.py` pass |

> **Gate 2 (Cuối Ngày 49 — Go/No-Go Thương mại B2C & Pilot B2B2C):** Thanh toán VietQR sandbox/prod hoạt động end-to-end; Unified Journey đạt E2E pass; monolith đã tách & test xanh; ký/duyệt spec `MarketDataProvider` & DPIA chuyển dữ liệu AI. **Decision Gate (`proposed -> ready`)**: Phê duyệt xóa/lưu trữ `quant_research` (`S3.3`) và chốt 1–2 đối tác Pilot (ĐH/CFA hoặc CTCK).

---

### Sprint 3: B2B2C Pilots + Postgres/ML Scale (Ngày 50–90)
*Trọng tâm: Triển khai Cohort ĐH/CFA & White-label CTCK, gỡ legacy, nâng cấp ML & sẵn sàng PostgreSQL.*

| Thứ tự | Đầu việc tích hợp | Owner | Phụ thuộc | Tiêu chí xong (AC) |
|---|---|---|---|---|
| **3.1** | **Track A Pilot (ĐH / CFA Cohort 100–300 HV)**: Bulk invite CSV/mã lớp `cohort_b2b`, dashboard giảng viên theo dõi tỷ lệ đạt Checkpoint & lỗi sai phổ biến | Fullstack / PM | Gate 2 | Import 100 tài khoản cohort thành công; dashboard hiển thị đúng tiến độ & top lỗi |
| **3.2** | **Track B Pilot (White-Label CTCK — nếu kích hoạt)**: Tenant theme tokens (`AppShell`) + kết nối feed chính chủ CTCK qua `MarketDataProvider` + khóa cứng disclaimer Luật CK 2019 | Backend / FE / Legal | Gate 2 + HĐ dữ liệu | Demo tenant CTCK chạy 0 scraping, có log consent PDPD theo phiên |
| **3.3** | `S3.3` Gỡ cross-deps & lưu trữ `community`, `goals`, `financial_health`, `guided_investing` (+ `quant_research` nếu chốt); `S3.4` chuyển `pickle` -> `skops`/manifest JSON & bỏ khóa `scikit-learn<1.7` | Backend / ML | Gate 2 | `run_isolated_tests.py` toàn repo pass; `train_job` & `eod_pipeline` không dùng `pickle` |
| **3.4** | `S3.5` Chuẩn bị SQLite -> PostgreSQL: trừu tượng hóa repository dialect, thiết lập Alembic migration, tách queue `emitter.py` & rate-limit state khỏi RAM | Platform / Infra | 3.3 | Migration chạy được trên DB sạch; multi-worker uvicorn không mất state rate-limit |

> **Gate 3 (Ngày 90 — Nghiệm thu Giai đoạn 1):** Retention tuần 4 Pilot ĐH/CFA **>= 25%** và **>= 1 hợp đồng/LOI trả phí** (hoặc chuyển đổi Pro B2C dương); 0 sự cố pháp lý/bản quyền; hạ tầng sẵn sàng multi-worker PostgreSQL & hợp đồng Licensed Vendor API (FiinGroup/Vietstock/SSI) nếu mở rộng B2C Pro Realtime.

---

## 3. Phân bổ Nhóm & Kiểm soát Rủi ro Chính

| Nhóm / Owner | Trách nhiệm xuyên suốt Sprint 0–3 | Rủi ro lớn nhất & Phương án chặn |
|---|---|---|
| **Product / PM** | Wedge gating, Unified Journey, KPI Pilot ĐH/CFA & CTCK | *Scope creep quay lại terminal:* Chặn mọi feature ngoài wedge qua `FeatureFlagService` tại Gate 1–2 |
| **Frontend Team** | UX P0/P1, lazy-load, React Query, `@layer` CSS, tách `GlobalTerminalPage` | *Conflict trên `BctcLabPage`/`AuthPage`:* Khóa thứ tự P0/P1 xong trước Sprint 2 refactor |
| **Backend / Platform** | Git hygiene, Ruff CI, CORS/Rate-limit, AI quota, tách monolith, `skops`/PG | *Break regression khi tách 2,192L `public.py`:* Chạy `run_isolated_tests.py` theo từng lát cắt |
| **Legal / Content** | Xóa IP vi phạm, biên soạn BCTC VN30, guardrails SSC, hồ sơ PDPD & DPIA | *Vướng bản quyền OpenStax NC/dữ liệu:* Cấm tuyệt đối mở gói thu phí trước khi Gate 0 & Gate 1 xanh |
| **DevOps / QA** | `backup-db`, split Docker Compose, CI green, Playwright `1440`/`390` gates | *CI giả xanh / DB test đụng dữ liệu thật:* Bắt buộc dùng `run_isolated_tests.py` & `vite build` thực tế |
