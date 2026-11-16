# Kế hoạch Hoàn thiện Tính cạnh tranh, Khả thi Public & Định hướng Education — Northstar Finance Lab

Ngày: 2026-11-16 · Trạng thái: Đã hoàn tất & Kiểm chứng trên Docker (Public Wedge + A4 Print + VietQR Pro + Chromium E2E)

## 1. Định vị Cạnh tranh & Tầm nhìn Public Beta
Northstar Finance Lab định vị thành **Nền tảng Học & Thực hành Tài chính Doanh nghiệp Việt Nam Có Kiểm Chứng (Verifiable Finance Education & Research Lab)** — kết hợp:
- **Giáo trình BCTC & Đầu tư nền tảng chuẩn Tiếng Việt** (42 bài giảng qua 10 khóa học chuyên đề, kết hợp Socratic AI Coach & Checkpoint chấm điểm bảo mật).
- **Phòng thực hành liên hoàn (Unified Learning Loop):** `Bài giảng Video/Sách → Kiểm tra kiến thức → Thực hành BCTC thật (FPT/HPG/VCB/VNM) → Ghi chú học tập & Xuất Markdown/A4 → Backtest định lượng có giả định minh bạch`.
- **Tính trung thực dữ liệu (Evidence-First AI):** Mọi con số định lượng (VaR, CVaR, AUC, Brier) phải truy xuất được tới dữ liệu lịch sử thật hoặc manifest kiểm định mô hình thật, kèm `data_mode`, `as_of`, `observations`.

## 2. Lát cắt Triển khai Đợt 1 — Education & Evidence-First AI (< 200 dòng/file)

| Slice | Phạm vi & File tác động | Tiêu chí nghiệm thu (AC) |
|---|---|---|
| **EDU-QUANT-01** | `quant_adapter.py`, `quant_templates.py`, `quant_specialist.py` | `QuantRiskMetricsTool` đọc dữ liệu giá thật (`data/watchlist_prices/*.parquet`, `v3_VNINDEX_max_1d.json`); `QuantModelReportTool` đọc `data/models/latest_model.manifest.json`; gắn rõ `data_mode`, `as_of`, `observations`. |
| **EDU-CUR-02** | `catalog_foundations.py`, `catalog_masterclasses.py`, `catalog.py` | Chuẩn hóa 12 bài nền tảng sang Tiếng Việt có dấu; bổ sung 10 bài chuyên đề & ánh xạ đủ 42 mã bài học Frontend. |
| **EDU-LOOP-03** | `CoursePracticeBridge.jsx`, `CourseLessonNotesPanel.jsx`, `CoursePlayerTabContent.jsx`, `quantaBacktestSimulator.js` | Khép kín tab `Ghi chú` (auto-save localStorage, chèn mốc video `[mm:ss]`, xuất `.md`), cầu nối thực hành sang BCTC/Simulation/Market theo mã CK mẫu, và `slippageBps` (mặc định `0`). |
| **EDU-QA-04** | `tests/test_ai_tutor_tools.py`, `frontend/src/__tests__/learningCatalog.test.js` | Backend isolated tests + Frontend unit/lint/css/build xanh 100%, `wc -l < 200` trên mọi file. |

## 3. Lát cắt Triển khai Đợt 2 — Hoàn thiện Sản phẩm Public & Docker (Đã hoàn tất)
- `PUB-WEDGE-01`: Thu gọn thanh điều hướng mặc định còn 3 trụ cột (`Learn Hub`, `BCTC`, `Thị trường (VN30)`), thêm nút `+ Mở rộng` cho 2 công cụ phụ và đặt trang đích sau đăng nhập về `learning`.
- `PUB-PRINT-02`: Bổ sung `Bản in A4` xuất hồ sơ học tập & thực hành VN30 chuẩn khổ `210mm × 297mm` chống XSS ngay trong tab Ghi chú.
- `PUB-BILLING-03`: Hoàn thiện gói `Free` (`5` lượt AI/ngày, `2` case BCTC) & `Pro` (`149.000đ/tháng`, `399.000đ/4 tháng`, `150` lượt AI/ngày) với thanh toán VietQR sandbox kích hoạt scope `pro` tức thì không cần đăng xuất.
- `PUB-QA-04`: `23/23` backend isolated + `200/200` frontend unit + ESLint/CSS73/build + Chromium E2E (`1440×900` & `390×844`) trực tiếp trên Docker (`http://127.0.0.1:8080`) đạt 100%.
