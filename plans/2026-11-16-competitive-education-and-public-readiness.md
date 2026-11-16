# Kế hoạch Hoàn thiện Tính cạnh tranh, Khả thi Public & Định hướng Education — Northstar Finance Lab

Ngày: 2026-11-16 · Trạng thái: Đã hoàn tất & Kiểm chứng (Vertical Slices + Chromium E2E)

## 1. Định vị Cạnh tranh & Tầm nhìn Public Beta
Northstar Finance Lab định vị thành **Nền tảng Học & Thực hành Tài chính Doanh nghiệp Việt Nam Có Kiểm Chứng (Verifiable Finance Education & Research Lab)** — kết hợp:
- **Giáo trình BCTC & Đầu tư nền tảng chuẩn Tiếng Việt** (42 bài giảng qua 10 khóa học chuyên đề, kết hợp Socratic AI Coach & Checkpoint chấm điểm bảo mật).
- **Phòng thực hành liên hoàn (Unified Learning Loop):** `Bài giảng Video/Sách → Kiểm tra kiến thức → Thực hành BCTC thật (FPT/HPG/VCB/VNM) → Ghi chú học tập & Xuất Markdown → Backtest định lượng có giả định minh bạch`.
- **Tính trung thực dữ liệu (Evidence-First AI):** Mọi con số định lượng (VaR, CVaR, AUC, Brier) phải truy xuất được tới dữ liệu lịch sử thật hoặc manifest kiểm định mô hình thật, kèm `data_mode`, `as_of`, `observations`.

## 2. Lát cắt Triển khai (Tất cả file tạo mới/sửa đổi < 200 dòng)

| Slice | Phạm vi & File tác động | Tiêu chí nghiệm thu (AC) |
|---|---|---|
| **EDU-QUANT-01** | `quant_adapter.py`, `quant_templates.py`, `quant_specialist.py` | `QuantRiskMetricsTool` đọc dữ liệu giá thật (`data/watchlist_prices/*.parquet`, `v3_VNINDEX_max_1d.json`); `QuantModelReportTool` đọc `data/models/latest_model.manifest.json`; gắn rõ `data_mode`, `as_of`, `observations`, không còn `freshness: "latest"` hay số liệu cố định giả tạo. |
| **EDU-CUR-02** | `catalog_foundations.py`, `catalog_masterclasses.py`, `catalog.py` | Chuẩn hóa 12 bài nền tảng sang Tiếng Việt có dấu; bổ sung 10 bài chuyên đề & ánh xạ đủ 42 mã bài học Frontend (`bctc-l1..l4`, `val-l1..l4`, `macro-l1..l5`, `vnstock-l1..l5`, `quant-l1..l4`, `bond-l1..l4`, `deriv-l1..l4`, `fintech-l1..l4`, `psych-l1..l4`, `wealth-l1..l4`). |
| **EDU-LOOP-03** | `CoursePracticeBridge.jsx`, `CourseLessonNotesPanel.jsx`, `CoursePlayerTabContent.jsx`, `quantaBacktestSimulator.js` | Khép kín tab `Ghi chú` (auto-save localStorage, chèn mốc video `[mm:ss]`, xuất `.md`), cầu nối thực hành trực tiếp từ bài học sang BCTC/Simulation/Market theo mã CK mẫu, và hỗ trợ cấu hình `slippageBps` (mặc định `0` giữ tương thích R11). |
| **EDU-QA-04** | `tests/test_ai_tutor_tools.py`, `frontend/src/__tests__/learningCatalog.test.js` | Backend isolated tests + Frontend unit/lint/css/build xanh 100%, kiểm tra `wc -l < 200` trên mọi file chạm tới. |

## 3. Lộ trình Kiểm chứng Public Tiếp theo (Sau đợt này)
- Khóa triệt để secret/IP ngoài phạm vi và nối cổng thanh toán VietQR + Tier quota theo [master-execution-roadmap.md](./2026-11-14-master-execution-roadmap.md).
- Chạy Playwright E2E trên trình duyệt thật kiểm tra luồng *Learn Hub → Checkpoint → BCTC Lab → Ghi chú* ở cả `1440×900` và `390×844`.
