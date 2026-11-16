# Kế hoạch Thực thi Product, UX & GTM — Northstar Finance Lab

Ngày: 2026-11-14 · Tham chiếu: Board `#16`, `#19`, [WORKFLOW.md](file:///Users/mac/Documents/Du%CC%9B%CC%A3%20a%CC%81n%20Agent%20Ta%CC%80i%20chi%CC%81nh/docs/project/engineering/WORKFLOW.md), [BACKLOG.md](file:///Users/mac/Documents/Du%CC%9B%CC%A3%20a%CC%81n%20Agent%20Ta%CC%80i%20chi%CC%81nh/docs/project/engineering/BACKLOG.md).
Nguyên tắc: Mỗi task là **1 vertical slice** (UI + API/Flags + Test), kiểm chứng hành vi qua Playwright/API, không chia ngang theo tầng DB/API/UI.

---

## 1. Product Wedge & Thu gọn Phạm vi (Sprint 0–1)

**Mục tiêu wedge:** Tập trung toàn bộ trải nghiệm vào **"VN BCTC Mastery + Socratic Learn Hub"** (`learn_hub` + `bctc` + `home` + `auth`); giảm tải nhận thức cho người mới và loại bỏ rủi ro pháp lý/dữ liệu của các phân hệ ngoài trọng tâm.

| Slice ID | Phạm vi & Cơ chế Gating | File đích | Tiêu chí nghiệm thu (AC) |
|---|---|---|---|
| **WEDGE-01** | **Backend Domain Flags & Capabilities**: Thêm cờ `RISK_FLAG__DOMAIN__PRO_LAB=0`, `RISK_FLAG__DOMAIN__NEWS_SOCIAL=0`, `RISK_FLAG__DOMAIN__MARKET_TERMINAL=0` (mặc định tắt ở public beta); expose `/api/v1/public/system/capabilities` từ `product_domains.py` + `FeatureFlagService`. | `src/risk_dashboard/app/registry/product_domains.py`, `src/risk_dashboard/platform/feature_flags/service.py`, `src/risk_dashboard/modules/system_surface/api/public.py` | API trả danh sách domain đang bật; request tới endpoint `pro_lab`/`news_social` khi flag=0 trả `403/404` nhất quán. |
| **WEDGE-02** | **Nav & Route Consolidation**: Ẩn `Simulation Lab` (`pro_lab`) và thu gọn `News` khỏi `NAV_FLOW` mặc định; giữ 3 trụ cột trên nav (`Learn Hub`, `BCTC`, `Thị trường (Chỉ đọc)`); route `/pro-lab`, `/simulation-lab`, `/news/social` hiển thị màn hình nâng cấp/đã tạm ẩn khi flag tắt. | `frontend/src/app/productRegistry.js`, `frontend/src/app/domainRoutes.js`, `frontend/src/shared/navigation/ConnectedWorkspaceNav.jsx`, `frontend/src/app/AppShell.jsx` | Playwright kiểm tra desktop `1440px` & mobile `390px`: top nav chỉ hiện đúng domain bật; truy cập URL ẩn không crash. |
| **WEDGE-03** | **Trim `market-portfolio` sang Read-Only Context**: Tắt paper-trading/order-book mặc định; giữ thẻ ngữ cảnh VN30 (giá đóng cửa, P/E, P/B, ngành) liên kết trực tiếp từ `BctcLabPage.jsx` và `CoursePlayerPage.jsx`. | `frontend/src/features/market-portfolio/`, `frontend/src/app/NavBar.jsx`, `frontend/src/features/bctc/pages/useCompanyMarketContext.js` | Từ BCTC FPT/HPG mở được context mã CK mà không thấy nút đặt lệnh ảo hay thuật ngữ môi giới. |

---

## 2. Backlog Khắc phục UI/UX P0 & P1 (Sprint 0–1)

Mọi lỗi từ `#19` được chia thành vertical slice có AC quan sát được bằng Playwright (`1440×900` & `390×844`) và API test:

| ID / Mức | Vấn đề (#19) & Giải pháp Vertical Slice | File đích | Tiêu chí nghiệm thu (Playwright / API) |
|---|---|---|---|
| **UX-P0-01** | **Hero & Landing dùng ảnh Webflow ngoài ("SPARKLE...")**: Thay toàn bộ URL `cdn.prod.website-files.com` bằng ảnh/illustration local trong `frontend/public/` hoặc SVG mockup sản phẩm VN BCTC + Learn Hub. | `frontend/src/features/home/pages/HomePage.jsx`, `frontend/src/features/home/pages/HomeSparkleSections.jsx` | Network log trên `/` có **0 request** tới `website-files.com`; ảnh hero render đủ kích thước ở cả Dark/Light. |
| **UX-P0-02** | **Onboarding người mới đẩy nhầm vào `/global-terminal`**: Đọc `payload.recommended_route` từ `completeOnboarding()` trong `AppShell.jsx` (`onOnboardingCompleted`) thay vì hardcode `AUTHENTICATED_LANDING_VIEW = 'global_terminal'`; người mới mặc định vào `/learn` (`learning`). | `frontend/src/features/home/pages/OnboardingPage.jsx`, `frontend/src/app/AppShell.jsx` (`L15, L216`), `frontend/src/features/home/services/homeOnboardingApi.js` | Playwright chọn toàn bộ option beginner -> bấm `Hoàn tất onboarding` -> URL chuyển `/learn`, render `LearningHomePage` < 1.5s. |
| **UX-P0-03** | **Mobile `390px` cắt nút `"Tạo tài khoản"` ở Header**: Thu gọn padding/gap `.connected-nav__auth-actions`, ẩn nhãn phụ hoặc gộp menu auth gọn trong `390px`. | `frontend/src/shared/navigation/ConnectedWorkspaceNav.jsx`, `frontend/src/styles/app-shell.css`, `frontend/src/styles/product-navigation.css` | Tại `390×844`, `getBoundingClientRect().right <= 390` cho mọi nút header; `scrollWidth === 390`. |
| **UX-P0-04** | **BCTC `404 /model`, jargon `direct-gateway` & biểu đồ Biên lợi nhuận mâu thuẫn**: `GET /financials/{ticker}/model` trả `200 {"ok": true, "model": null}` khi chưa có bản lưu; chuẩn hóa `sourceLabel` cho `direct-gateway`; đồng bộ key `gross_margin_pct`/`operating_margin_pct`/`net_margin_pct` giữa `MiniMarginChart` và `WorkbookTable`. | `src/risk_dashboard/modules/financials_product/api/public.py` (`L457`), `frontend/src/features/bctc/services/workbookState.js`, `frontend/src/features/bctc/pages/BctcLabPage.jsx` (`L192, L472`), `frontend/src/features/bctc/earnings-quality/model.js` | Mở `/bctc` với tài khoản mới: **0 HTTP 404** trong console; biểu đồ `MiniMarginChart` vẽ đủ 3 đường cho FPT/HPG; không hiện chuỗi `direct-gateway`. |
| **UX-P1-05** | **Register checkbox phình to & copy mâu thuẫn pháp lý**: Sửa CSS reset cho `input[type="checkbox"]` (`w-4 h-4 shrink-0`); xóa `"25,000+ Active Members"` & `"gợi ý chiến lược tối ưu"`, thay bằng copy giáo dục nhất quán; kích hoạt modal/page thật cho `#terms`/`#privacy`. | `frontend/src/features/auth/pages/AuthPage.jsx` (`L43, L404, L566-582`), `frontend/src/features/auth/pages/auth.css` | Ở `/register` `1440×900`, checkbox 16×16px thẳng hàng với 1–2 dòng text; click Điều khoản/Bảo mật mở nội dung thật. |
| **UX-P1-06** | **BCTC Formula bar đè chữ (`390px`) & Table tràn phải (`1440px`)**: Tăng cột `.bcl-cell-ref` trong `.bcl-sheet-toolbar` (`minmax(64px, max-content)`) hoặc xuống dòng gọn ở `390px`; giới hạn `.bcl-main` scroll nội bộ để cột năm không tràn viewport `1440px`. | `frontend/src/features/bctc/pages/BctcLabPage.jsx` (`L471`), `frontend/src/features/bctc/pages/bctc-lab.css` (`L286-310`) | Tại `390×844`, bounding box `.bcl-cell-ref` không giao `.bcl-fx`; tại `1440×900`, mọi ô dữ liệu nằm trong vùng cuộn của `.bcl-table-scroll`. |
| **UX-P1-07** | **Pro-Lab Mobile overflow, Backtest contrast & Slider A11y** *(khi flag bật)*: Cho phép `.simlab-header` wrap/scroll ngang gọn trên `390px`; thêm spinner + contrast đạt WCAG AA cho nút `Chạy Backtest`; thêm `aria-label` cho 4 `.slider-input`. | `frontend/src/features/simulation-lab/pages/components/SimLabHeader.jsx`, `frontend/src/features/simulation-lab/pages/components/QuantaParamSliders.jsx`, `frontend/src/features/simulation-lab/pages/styles/simlab-studio.css` | Accessibility audit (`axe`/Playwright) đạt 0 unnamed slider; tại `390px` nút `Chạy Backtest` nằm trong viewport. |
| **UX-P1-08** | **Learn Hub Course Player, Mobile Filters & Checkpoint tiếng Việt**: Sửa nút `×` sidebar tương phản tốt; chuẩn hóa có dấu câu hỏi `"Scenario thinking giúp điều gì?"` trong DB/seed; ẩn raw ID `cp_*` khỏi badge chính; chỉnh `.lh-top-actions` wrap ở `390px`; sửa icon search trong Sách. | `frontend/src/features/learn-hub/pages/LearningTopControls.jsx`, `frontend/src/features/learn-hub/pages/CoursePlayerPage.jsx`, `frontend/src/features/learn-hub/pages/learn-hub.css`, `frontend/src/features/learn-hub/components/CheckpointCard.jsx`, `src/risk_dashboard/modules/learning/infrastructure/catalog.py` (`L300`) | Playwright ở `/learn` (`390×844`): không clip select/button; mở Course Player + Checkpoint thấy tiếng Việt có dấu đầy đủ, không lộ mã `cp_...`. |
| **UX-P1-09** | **Lộ `.env` ở Economic Calendar & URL prefix `/dashboard-static/`**: Thay câu báo lỗi `FINNHUB_API_KEY` `.env` bằng thông báo thân thiện; sửa `withBasePath` trong `domainRoutes.js` & `newsLessonLinks.js` để URL trình duyệt dùng root path sạch (`/learn`, `/bctc`). | `frontend/src/features/news/pages/NewsFinnhubCalendarFull.jsx` (`L199`), `frontend/src/app/domainRoutes.js` (`L46-57`), `frontend/src/features/learn-hub/content/newsLessonLinks.js` (`L25`) | Mở `/news/economic-calendar` khi thiếu key không chứa `FINNHUB_API_KEY` hay `.env`; điều hướng in-app không chèn `/dashboard-static/`. |
| **UX-P1-10** | **Trùng lặp `2×` API call lúc khởi tạo & Polish P2**: Gỡ mount trùng trong `AppShell.jsx` (chờ `verifySession` ổn định hoặc chia sẻ cache query cho `auth/me`, `catalog`, `library`, `model`), kiểm tra `useWorkbookModel.js` tránh fetch 2 lần khi `accountId` đổi từ `''` -> `acc_*`; thống nhất xưng hô `"bạn"` trong `LearnTutorPanel.jsx`, bỏ 1 nút `Tối` thừa ở `BookReaderWorkspace.jsx`, Việt hóa nhãn bảng BCTC. | `frontend/src/app/AppShell.jsx`, `frontend/src/features/bctc/hooks/useWorkbookModel.js`, `frontend/src/features/learn-hub/pages/LearnTutorPanel.jsx`, `frontend/src/features/learn-hub/pages/BookReaderWorkspace.jsx`, `frontend/src/features/bctc/pages/BctcLabPage.jsx` | Playwright đếm network trên prod build: mỗi endpoint khởi tạo (`auth/me`, `catalog`, `model`) chỉ gọi **1 lần**/lần mở view. |

---

## 3. Kiếm tiền & Kế hoạch Pilot B2B2C (Sprint 2–3)

> **Gating (`WORKFLOW.md` / `BACKLOG.md`):** Các đầu việc Mục 3 ở trạng thái `proposed` — chỉ chuyển `ready` để triển khai sau khi chốt quyết định nghiệp vụ (bảng giá Pro, hạn mức Free, điều khoản pilot).

### 3.1 Mô hình Tier, Quota & Cổng thanh toán VN
- **Enforce Tier thật (`auth` + `ai_runtime`)**: Thay `tier="community"` cứng trong `src/risk_dashboard/modules/auth/application/dependencies.py` (`L54`) bằng cột `tier` (`free`, `pro`, `cohort_b2b`) trên tài khoản và `scope_resolver.py`; chặn quota AI theo ngày ở backend (`ai_runtime` telemetry + rate guard):
  - **Free (`0đ`)**: 5 lượt Socratic AI/ngày, 2 case BCTC mẫu (`FPT`, `HPG`), 1 bộ Mock Exam cơ bản.
  - **Pro (`149.000đ/tháng` hoặc `399.000đ/kỳ 4 tháng` cho SV)**: Không giới hạn BCTC Lab & Ratio Practice, 150 lượt Socratic AI/ngày, full CFA Mock & A4 Study Export (`LH-PRINT-01`).
- **Payment Vertical Slice**: Tích hợp **VietQR (PayOS / SePay)** làm cổng chính (QR chuyển khoản tức thì + webhook xác nhận tự động nâng `tier` + ghi ledger `subscriptions`) và **VNPay** cho thẻ nội địa/quốc tế. *AC:* User bấm Nâng cấp -> quét QR sandbox -> webhook kích hoạt `pro` trong <5s -> quota mở khóa ngay không cần logout.

### 3.2 Hành trình hợp nhất (*Unified Wedge Journey*)
Kết nối xuyên suốt qua `FinancialWorkflowContext` (`activeTicker`, `activeLessonId`) để không đứt mạch học:
1. **Concept Lesson (`CoursePlayerPage.jsx`)**: Học khái niệm (VD: *Biên lợi nhuận & Chất lượng dòng tiền*) kèm link *"Thực hành ngay trên BCTC FPT"*.
2. **BCTC Ratio Lab (`BctcLabPage.jsx` -> `RatioPracticeLab.jsx`)**: Tự nhập công thức & đọc chỉ số thật từ BCTC đã chuẩn hóa (ẩn dữ liệu dự đoán).
3. **Socratic AI Coach (`LearnTutorPanel.jsx` / `BctcAgentPanel.jsx`)**: AI gợi mở bằng câu hỏi dựa trên ô số liệu user đang chọn, tuyệt đối không đưa khuyến nghị `mua/bán`.
4. **Zero-Leakage Checkpoint (`CheckpointCard.jsx`)**: Trả lời câu hỏi kiểm chứng năng lực (server chấm, không lộ đáp án ở client payload).
5. **A4 Study Export (`BookReaderWorkspace.jsx` / `NotePaper.jsx` — gắn `LH-PRINT-01`)**: Đóng gói ghi chú + công thức + kết quả checkpoint thành bản in/PDF A4 tiếng Việt chuẩn.

### 3.3 Tiêu chí Sẵn sàng Pilot B2B2C (University/CFA & Broker White-Label)
1. **Track A — Trường ĐH Tài chính & Trung tâm CFA (100–300 học viên/cohort, 0 CAC)**:
   - Bulk invite qua CSV/mã lớp (`cohort_b2b`), dashboard giảng viên xem tỷ lệ hoàn thành Checkpoint & lỗi sai phổ biến.
   - Bộ dữ liệu BCTC lịch sử VN30 sạch bản quyền (loại bỏ sách lậu/OpenStax NC).
   - **Ngưỡng đạt Day 90:** Retention tuần 4 **>= 25%** và ít nhất **1 hợp đồng/LOI trả phí** theo học kỳ.
2. **Track B — Công ty Chứng khoán (White-Label F0 Academy)**:
   - Tenant config đổi logo/màu/domain nhanh qua `AppShell` theme tokens + `FeatureFlagService`.
   - Adapter market feed nhận API chính chủ của CTCK đối tác (thay thế hoàn toàn scraping `vnstock`/Vietcap/SSI).
   - Khóa cứng guardrail Luật Chứng khoán 2019 (không `buy/hold` signal) & lưu bằng chứng đồng ý PDPD (Nghị định 13/2023/NĐ-CP) theo từng phiên đăng ký.
