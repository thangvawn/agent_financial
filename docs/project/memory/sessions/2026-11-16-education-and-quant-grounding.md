# Hoàn thiện Education Loop, Giáo trình Tiếng Việt & Quant AI Grounding — 16/11/2026

- Trạng thái: **Đã hoàn tất & Kiểm chứng theo phạm vi** (kèm Chromium E2E trên QA server cô lập).

## Thay đổi chính

- **EDU-QUANT-01 (AI Định lượng dựa trên dữ liệu thật):** `QuantRiskMetricsTool` đọc lợi suất từ `data/watchlist_prices/*.parquet` và fallback sang `data/global_market_prices/history/v3_*_max_1d.json`, gắn `data_mode`, `as_of`, `observations`, `freshness`; `QuantModelReportTool` đọc `data/models/latest_model.manifest.json`. Chuẩn hóa template câu trả lời trong `quant_templates.py` để vượt qua kiểm duyệt số học `EvidenceAndNumericReviewer`.
- **EDU-CUR-02 (Giáo trình Tiếng Việt & 42 mã Frontend):** Tách catalog thành `catalog_builders.py`, `catalog_paths.py`, `catalog_foundations.py`, `catalog_masterclasses.py`; chuẩn hóa 12 bài nền tảng sang Tiếng Việt có dấu, thêm 10 bài chuyên đề và ánh xạ đầy đủ 42 mã bài học của 10 khóa Frontend.
- **EDU-LOOP-03 (Vòng lặp Học → Ghi chú → Thực hành):** Hoàn thiện `CourseLessonNotesPanel.jsx` (auto-save `localStorage`, chèn mốc `[mm:ss]`, khung 3 bước, sao chép/tải `.md`), bổ sung `CoursePracticeBridge.jsx` + `coursePracticeMap.js` điều hướng 1 chạm sang BCTC/Simulation/Market theo mã VN30 mẫu, và thêm `slippageBps` (mặc định `0`) vào `quantaBacktestSimulator.js`.
- **EDU-QA-04 (Chuẩn kích thước file & Test phạm vi):** 16 file liên quan đều dưới 200 dòng (tối đa 192 dòng); bổ sung test trong `tests/test_ai_tutor_tools.py` và `frontend/src/__tests__/learningCatalog.test.js`.

## Kiểm chứng thực tế

- Backend isolated: `11/11` pass (`tests/test_ai_tutor_tools.py` + `tests/test_learning.py`).
- Frontend: `eslint .` (0 lỗi), `lint:css` (72 file, 0 lỗi), `test:unit` (`198/198` pass, 9 suites), `vite build` đạt.
- Chromium E2E trên QA server cô lập (`1440×900` và `390×844`, DB tạm đã dọn sau khi chạy): mở `/learn` → khóa `bctc-301` → tab Checkpoint Tiếng Việt có dấu (`Bảng Cân đối Kế toán`) chấm điểm & xác nhận hoàn thành → tab Ghi chú chèn mốc + khung 3 bước lưu `localStorage` → nút `Thực hành BCTC (FPT)` chuyển sang BCTC Lab đúng mã `FPT`; 0 `pageerror`, 0 HTTP 5xx, 0 tràn ngang.
- Chưa chạy: toàn bộ test suite backend của repo.
