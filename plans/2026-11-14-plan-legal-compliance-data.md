# Kế hoạch Thực thi Pháp lý, Tuân thủ & Bản quyền Dữ liệu (Legal, Compliance & Data-Licensing)

**Mục tiêu:** Giải quyết triệt để các rủi ro chặn thương mại hóa (IP sách/video, dữ liệu thị trường không phép, rủi ro tư vấn chứng khoán trái phép theo Luật CK 2019, và tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân) trước khi thu phí B2C/B2B cho wedge **VN BCTC Mastery + Socratic AI Coach**.

**Nguyên tắc:** Không cắt giảm kiểm soát pháp lý để đẩy tiến độ; mọi đầu việc phải có tiêu chí nghiệm thu (AC) kiểm chứng được qua CLI/DB/API/UI.

---

## Tổng quan Lộ trình theo Sprint

| Sprint | Trọng tâm | Ngưỡng mở khóa (Gate) |
|---|---|---|
| **Sprint 0 (Tuần 1 — Blocker)** | Dọn sạch tài sản vi phạm IP/NC, ngắt nguồn dữ liệu lậu trên luồng thu phí, khóa prompt `buy\|hold` | 0 file/route vi phạm bản quyền hoặc gọi `buy\|hold` còn phục vụ người dùng |
| **Sprint 1 (Tuần 2–3)** | Guardrail Luật CK/UBCKNN toàn bề mặt, tuân thủ NĐ 13/2023 (Terms/Privacy, Consent đăng ký, `DELETE /auth/account`, xóa secret files) | Đủ hồ sơ PDPD & disclaimer đồng bộ trên Auth, Learn Hub, BCTC, AI Tutor |
| **Sprint 2 (Tuần 4–6)** | Chuẩn hóa dữ liệu giáo dục lịch sử, hợp đồng adapter B2B broker feed & đàm phán API dữ liệu thương mại (FiinGroup/Vietstock/SSI) | Tách hoàn toàn paid surface khỏi `yfinance`/scraping; sẵn sàng pilot B2B2C |

---

## 1. Dọn dẹp Bản quyền Nội dung & Học liệu (IP & Content Licensing — Sprint 0 Blocker)

### 1.1. Danh sách tài sản phải gỡ bỏ / vô hiệu hóa ngay
- **PDF có bản quyền lưu trực tiếp trong repo:**
  - `data/learning_assets/books/the-intelligent-investor.pdf` (1.8 MB) và bản sao `frontend/public/learning-assets/books/the-intelligent-investor.pdf` (1.8 MB).
  - `how to read a financial statement.pdf` (484 KB) tại thư mục gốc repo.
  - Gỡ entry `b-intelligent-investor` và các link `archive.org` không thuộc public domain trong `frontend/src/features/learn-hub/content/demoBooks.js`.
- **Catalog Archive.org & Crawler:**
  - Xóa 297 dòng `source = 'archive_org'` trong bảng `learning_books` của `data/db/northstar.db` (giữ hoặc kiểm định lại 27 dòng `curated_books` và 3 dòng `gutenberg` public domain).
  - Vô hiệu hóa/gỡ crawler chứa đầu sách có bản quyền: `src/risk_dashboard/modules/learning/crawlers/sources/archive_org.py`, `curated_investing_books.py`, `curated_economics_books.py`; siết `src/risk_dashboard/modules/learning/api/reader_proxy.py` chỉ proxy allowlist domain hợp lệ (hoặc tắt proxy file ngoài).
- **Tài sản `CC BY-NC-SA 4.0` (Cấm thương mại hóa B2C/B2B):**
  - Gỡ 3 file OpenStax PDF (`openstax-principles-finance-2e.pdf`, `openstax-principles-macroeconomics-3e.pdf`, `openstax-principles-microeconomics-3e.pdf`) khỏi `frontend/public/learning-assets/books/` nếu phục vụ trên gói trả phí, cập nhật `openstax-pdf-sources.json`, `OPENSTAX-SOURCES.md` và `frontend/src/features/learn-hub/content/fullPdfBooks.js`.
  - Rà soát `src/risk_dashboard/modules/learning/crawlers/sources/mit_ocw.py`, `open_courses_data.py`, `youtube_curated.py` và bảng `learning_videos`: gỡ embed MIT OCW/Yale (`CC BY-NC-SA`) và video YouTube thương mại không có quyền nhúng/phân phối lại trên gói thu phí.
- **Stub media lỗi:** Xóa `data/learning_assets/videos/tap-1-nhap-mon-tai-chinh.mp4` (164 bytes) và bản ghi tham chiếu tương ứng.

### 1.2. Chiến lược thay thế sạch (Clean Replacement)
- **Giáo trình BCTC tiếng Việt tự biên soạn:** Đầu tư bộ bài học, case study VN30 và ghi chú HTML do team sở hữu 100% IP (mở rộng mô hình `common-sense-investing-notes.html`, `psychology-of-money-notes.html`, `systems-thinking-finance-notes.html` sau khi kiểm tra không vi phạm trích dẫn nguyên văn).
- **Nguồn mở cho phép thương mại:** Chỉ giữ/nhập tài liệu **Public Domain** (Project Gutenberg, tài liệu UBCKNN/Bộ Tài chính phát hành công khai) hoặc **CC BY 4.0** (ghi nhận tác giả đầy đủ).
- **Hợp tác NXB / Đối tác nội dung:** Nếu cần sách/khóa học bản quyền trong tương lai, chỉ kích hoạt sau khi có hợp đồng cấp phép (publisher licensing agreement) cho phân phối điện tử.

**Acceptance Criteria (IP Cleanup):**
1. Lệnh kiểm tra tồn tại file cho `the-intelligent-investor.pdf`, `how to read a financial statement.pdf`, `tap-1-nhap-mon-tai-chinh.mp4`, và 3 file `openstax-*.pdf` trả về rỗng; `git status` không còn tệp vi phạm.
2. Truy vấn `SELECT source, COUNT(*) FROM learning_books GROUP BY source` trên `data/db/northstar.db` trả về `0` dòng `archive_org`.
3. `GET /api/v1/public/learning/catalog?kind=book` và `GET /api/v1/public/learning/assets?kind=books` (cùng UI Learn Hub) chỉ trả về tài liệu tự biên soạn hoặc Public Domain/CC BY 4.0; mọi route cũ tới PDF đã xóa trả `404`/`410`, không crash UI.

---

## 2. Lộ trình Thương mại hóa Dữ liệu Thị trường (Sprint 0–2)

### 2.1. Ngắt nguồn scraping / non-commercial khỏi mọi bề mặt thu phí
- **Sprint 0:** Kiểm kê và gắn cờ feature flag tắt trên sản phẩm thương mại đối với các luồng dùng:
  - `yfinance` (non-commercial ToS) trong `src/risk_dashboard/modules/data_hub/application/global_market_feed.py`, `src/risk_dashboard/pipeline/market_factory.py`, `macro_factory.py`, `panel_materialize.py`.
  - API không chính thức / scraping (`iboard-query.ssi.com.vn`, `trading.vietcap.com.vn`, `vnstock` guest tier) trong `vn_market_feed.py` và `src/risk_dashboard/modules/market_portfolio/application/derivatives_feed.py`.
  - Exa MCP ẩn danh (`mcp.exa.ai` trong `src/risk_dashboard/modules/news_intelligence/infrastructure/social_public_search.py`) và RSS scraping (`rss_producer.py`) — tắt `ENABLE_SOCIAL_WORKER=0` mặc định ở production.

### 2.2. Kiến trúc 3 tầng dữ liệu hợp pháp (Sprint 0–2)
1. **Tầng 1 — Historical Educational Sample Datasets (Sprint 0–1, cho B2C EdTech & University):**
   - Đóng gói snapshot BCTC & dữ liệu giá lịch sử (EOD chốt kỳ, trễ >= T+1 hoặc dữ liệu theo năm/quý đã công bố công khai trên HOSE/HNX/UBCKNN) làm bộ dữ liệu mẫu cố định cho `bctc` và `learn-hub`.
   - Hiển thị rõ nguồn công bố BCTC, ngày chốt dữ liệu và trạng thái tĩnh (không giả lập realtime).
2. **Tầng 2 — B2B Broker-Supplied Live Feeds (Sprint 1–2, cho White-label CTCK):**
   - Xây dựng interface `MarketDataProvider` chuẩn trong `data_hub` để CTCK đối tác (đã có giấy phép dữ liệu Sở GDCK) truyền feed giá/sự kiện doanh nghiệp qua API key nội bộ của đối tác.
3. **Tầng 3 — Licensed Vendor API (Sprint 2, khi mở rộng B2C Pro):**
   - Ký hợp đồng API thương mại với nhà cung cấp được cấp phép tại VN (FiinGroup / Vietstock / SSI Commercial API) trước khi mở lại tính năng dữ liệu thị trường realtime thu phí cho khách lẻ.

**Acceptance Criteria (Market Data):**
1. Cấu hình production/commercial build chạy không gọi `yfinance`, `mcp.exa.ai`, `iboard-query.ssi.com.vn`, `trading.vietcap.com.vn` hay `vnstock` guest scraper (xác minh qua log mạng & integration test mock provider).
2. Bề mặt `bctc` và `learn-hub` vận hành đầy đủ bằng bộ Historical Educational Dataset với nhãn ngày chốt & nguồn BCTC rõ ràng.
3. Tài liệu đặc tả interface `MarketDataProvider` + schema onboarding cho B2B broker feed được phê duyệt trước Sprint 2.

---

## 3. Tuân thủ Luật Chứng khoán 2019 & Guardrails UBCKNN / SSC (Sprint 0–1)

- **Gỡ khung giao dịch & khuyến nghị mua/bán (Sprint 0):**
  - Sửa `src/risk_dashboard/modules/pro_lab/api/ai_prompts.py`: xóa `"consensus": "buy|hold|reject_or_revise"`, vai trò `"Portfolio Manager — final call, position sizing"`, và mọi ngôn ngữ phát tín hiệu giao dịch trong `SWARM_SYSTEM_PROMPT` / `STRATEGY_SYSTEM_PROMPT`.
  - Đóng băng/ẩn `simulation-lab` (`pro_lab`) khỏi navigation công khai bản thương mại V1; khóa `PRO_LAB_LOCAL_TEST_OPEN=0` ở cấu hình mặc định/prod.
- **Sửa copy mâu thuẫn trên UI (Sprint 0):**
  - Sửa `frontend/src/features/auth/pages/AuthPage.jsx` (dòng 43): thay `"gợi ý chiến lược tối ưu"` và các thông điệp ngụ ý tư vấn/tổng hợp CTCK bằng thông điệp học tập phân tích BCTC & luyện tư duy tài chính.
- **Chuẩn hóa Disclaimer Giáo dục & Lịch sử toàn trình (Sprint 1):**
  - Bổ sung surface `ai_tutor`, `bctc`, `learn_hub` vào `src/risk_dashboard/modules/trust_safety/domain/policies.py` (`what_this_is`, `what_this_is_not`, `detect_risk_classes`).
  - Thống nhất banner cảnh báo cố định trên giao diện AI Tutor, BCTC Analysis Workspace và kết quả Checkpoint: *"Công cụ giáo dục dựa trên dữ liệu lịch sử công khai; không phải tư vấn đầu tư chứng khoán hoặc khuyến nghị mua/bán theo Luật Chứng khoán 2019."*
  - Bổ sung bộ lọc hậu kiểm đầu ra LLM (output guard) chặn các cụm từ khuyến nghị mã/giá mục tiêu/khuyến nghị mua-bán trước khi render.

**Acceptance Criteria (SSC Guardrails):**
1. `grep -rnE "buy\|hold|Portfolio Manager|gợi ý chiến lược tối ưu"` trên `src/risk_dashboard/modules/pro_lab/` và `frontend/src/features/auth/` trả về `0` kết quả.
2. Test tự động cho `trust_safety/domain/policies.py` và AI Tutor/BCTC verifier chứng minh output chứa khuyến nghị mua/bán cụ thể bị chặn hoặc chuyển về chế độ giáo dục + chèn disclaimer.
3. Trên bản build V1, mọi trang công khai (`AuthPage`, `Learn Hub`, `BCTC Lab`, `AI Tutor`) hiển thị disclaimer giáo dục nhất quán.

---

## 4. Tuân thủ Nghị định 13/2023/NĐ-CP (PDPD) & Vệ sinh Bảo mật (Sprint 1)

- **Trang Điều khoản & Chính sách bảo mật thực tế (PDPD Điều 9, 11):**
  - Tạo route/page thật `/terms` và `/privacy` bằng tiếng Việt (nêu rõ chủ thể xử lý dữ liệu, mục đích, loại dữ liệu, thời hạn lưu trữ, quyền của chủ thể dữ liệu và đầu mối liên hệ).
  - Thay thế anchor chết `href="#terms"` / `href="#privacy"` (`e.preventDefault()`) trong `frontend/src/features/auth/pages/AuthPage.jsx` (dòng 575–581) bằng link mở trang/modal nội dung thật.
- **Đồng ý chi tiết (Granular Opt-in Consent) ngay khi đăng ký:**
  - Sửa `src/risk_dashboard/modules/auth/infrastructure/sqlite_consent.py`: đổi `DEFAULT 1` thành `DEFAULT 0` cho `memory` và `analytics` (đúng nguyên tắc opt-in, không mặc định đánh dấu).
  - Cập nhật `POST /auth/register` và `POST /auth/google` trong `src/risk_dashboard/modules/auth/api/public.py` + `AuthPage.jsx`: bắt buộc nhận & lưu bản ghi `account_consents` có timestamp, `policy_version`, tách riêng: (1) Điều khoản & xử lý dữ liệu thiết yếu để tạo tài khoản, (2) Lưu memory cá nhân hóa AI, (3) Phân tích hành vi học tập, (4) Xác nhận biết về chuyển dữ liệu sang AI bên thứ ba.
- **Thông báo chuyển dữ liệu cá nhân ra nước ngoài (PDPD Điều 25):**
  - Ghi rõ trong Chính sách bảo mật và thông báo trước khi người dùng tải lên BCTC/gửi prompt rằng truy vấn và tài liệu được gửi qua API của nhà cung cấp nước ngoài (Google Gemini API, Google OAuth, OpenAI nếu kích hoạt); lập tài liệu đánh giá tác động chuyển dữ liệu ra nước ngoài (DPIA/TIA) trước khi mở public beta thu phí.
- **Quyền xóa dữ liệu toàn diện (`DELETE /api/v1/public/auth/account` hoặc `/api/v1/public/me/account`):**
  - Thêm endpoint `DELETE /api/v1/public/auth/account` trong `src/risk_dashboard/modules/auth/api/public.py` (hoặc `DELETE /api/v1/public/me/account` & `/api/me/account` trong `src/risk_dashboard/modules/auth/api/user_rights.py`, yêu cầu xác thực phiên hiện hành + xác nhận) thực hiện xóa/thu hồi đồng bộ: `accounts`, `account_sessions`, `account_consents`, `agent_memories` (qua `MemoryService().purge_account`), `bctc_upload_ownership`, các file tương ứng trong `data/financial_uploads/`, và ghi audit log xóa không chứa PII.
- **Vệ sinh Secret Files & Biến môi trường mặc định (Sprint 0–1):**
  - Xóa và thu hồi (rotate/revoke nếu từng dùng) 2 file untracked ở repo root: `client_secret_483150503670-hd2qvbcvaq0qqre21qn94mgq21o9559k.apps.googleusercontent.com.json` và `gen-lang-client-0813271496-eb49b9f169e8.json`; thêm pattern chặn vào `.gitignore`.
  - Làm sạch `.env.example`: xóa giá trị thật của `GOOGLE_OAUTH_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID` (thay bằng placeholder), đổi `ADMIN_TRADING_LAB_KEY=1234` thành rỗng, và đặt `PRO_LAB_LOCAL_TEST_OPEN=0`.

**Acceptance Criteria (PDPD & Secret Hygiene):**
1. Đăng ký tài khoản mới qua email hoặc Google OAuth bắt buộc tạo 1 bản ghi trong `account_consents` với `memory=0, analytics=0` nếu người dùng không tick chọn thêm; link Điều khoản/Bảo mật mở nội dung thật.
2. Gọi endpoint xóa tài khoản (`DELETE /api/v1/public/auth/account` hoặc `/api/v1/public/me/account`) bằng test tích hợp xác minh xóa sạch bản ghi ở `accounts`, `account_sessions`, `account_consents`, `agent_memories`, `bctc_upload_ownership` và file vật lý trong `data/financial_uploads/`, đồng thời token/session cũ bị từ chối `401`.
3. Không còn file `client_secret_*.json` hoặc `gen-lang-client-*.json` trong workspace; `.env.example` có `PRO_LAB_LOCAL_TEST_OPEN=0` và không chứa key/client ID cứng.
