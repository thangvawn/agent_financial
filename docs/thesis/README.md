# Bộ hồ sơ Báo cáo Luận văn — Northstar Finance Lab

Thư mục này chứa trọn bộ báo cáo học thuật, sơ đồ kiến trúc, biểu đồ thực nghiệm định lượng, ảnh chụp màn hình ứng dụng thực tế và tệp `.docx` đóng gói hoàn chỉnh của dự án **Northstar Finance Lab**, được biên soạn và đối chiếu trực tiếp từ mã nguồn, cơ sở dữ liệu SQLite và phiên bản Docker đang vận hành.

## 1. Cấu trúc tài liệu báo cáo (`chapters/`)

| Tệp | Nội dung chính | Tham chiếu hình / dữ liệu |
| --- | --- | --- |
| [00_mo_dau.md](chapters/00_mo_dau.md) | Phần Mở đầu: Lý do chọn đề tài, 5 mục tiêu nghiên cứu, đối tượng/phạm vi & ngoài phạm vi, phương pháp, đóng góp và bố cục báo cáo | `VSDC`, `Quanta DSL / AutoQuant` |
| [01_chuong_1_ly_thuyet.md](chapters/01_chuong_1_ly_thuyet.md) | Chương 1: Khảo sát 4 sản phẩm (*TradingView, FireAnt, FiinTrade, LuxAlgo Vela*), thị trường VN `T+2.5`, VAR (`AIC`), XGBoost/GARCH/HMM, TreeSHAP, hệ đa tác tử 2 lớp, công nghệ (`React 19, Vite 8, FastAPI, SQLite WAL/FTS5`), nguồn dữ liệu và pháp lý | Bảng 1.1, Bảng 1.2 |
| [02_chuong_2_he_thong.md](chapters/02_chuong_2_he_thong.md) | Chương 2: Phân tích yêu cầu (`FR-01..FR-16`, `NFR-01..NFR-05`), kiến trúc 5 lớp, ADR, ERD & từ điển dữ liệu DB thật, pipeline DataHub, Quanta DSL/AutoQuant, LangGraph + 5 Specialist SSE + Trading Office, API thật, Design Tokens `--pt-*`, 6 không gian chức năng & vận hành Docker | Hình 2.1 – 2.6 (`assets/diagrams/`) |
| [03_chuong_3_thuc_nghiem.md](chapters/03_chuong_3_thuc_nghiem.md) | Chương 3: Thực nghiệm cấp thị trường (`VN-Index`), cấp cổ phiếu Holdout (`FPT, HPG, VCB`), kiểm chứng SSE grounding/refusal, kết quả test `373/376` backend & `220/220` frontend, benchmark 14 API, 4 lỗi thực tế đã sửa & thảo luận hạn chế | Hình 3.1 – 3.6 (`assets/charts/`), `data/experiment_metrics.json` |
| [04_ket_luan.md](chapters/04_ket_luan.md) | Kết luận và Kiến nghị: Đối chiếu kết quả với 5 mục tiêu, giới hạn áp dụng và hướng phát triển | Bảng K.1 |
| [05_tai_lieu_tham_khao.md](chapters/05_tai_lieu_tham_khao.md) | 47 tài liệu tham khảo chuẩn trích dẫn IEEE (Học thuật, Kỹ thuật, Nguồn dữ liệu, Sản phẩm & Case-study) | `[1]..[47]` |
| [06_phu_luc.md](chapters/06_phu_luc.md) | Phụ lục A (Sơ đồ & danh mục bảng DB), Phụ lục B (Endpoint & mẫu JSON), Phụ lục F (Mã nguồn tiêu biểu), Phụ lục G (Hướng dẫn cài đặt/chạy lại) | — |
| [06_phu_luc_e_screenshots.md](chapters/06_phu_luc_e_screenshots.md) | Phụ lục E: 9 ảnh chụp màn hình giao diện thực tế tại `http://127.0.0.1:8000` kèm mô tả chi tiết | Hình E.1 – E.9 (`assets/screenshots/`) |

## 2. Tài nguyên trực quan (`assets/`) & Dữ liệu kiểm chứng (`data/`)

- **6 Sơ đồ kiến trúc (`diagrams/*.mmd` → `assets/diagrams/*.png`)**:
  - `01_system_architecture.png` (Kiến trúc tổng thể 5 lớp)
  - `02_use_case.png` (Biểu đồ ca sử dụng tổng quát)
  - `03_data_flow_fpt.png` (Luồng dữ liệu đầu-cuối phân tích mã FPT)
  - `04_database_erd.png` (Sơ đồ ERD các bảng cốt lõi SQLite)
  - `05_ai_multi_agent_architecture.png` (Hệ đa tác tử 2 lớp: LangGraph + 5 Specialist SSE + Trading Office)
  - `06_backtest_pipeline.png` (Bộ máy Backtest Quanta DSL & AutoQuant Holdout T+2.5)
- **6 Biểu đồ thực nghiệm 300 DPI (`assets/charts/*.png`)**:
  - `01_vnindex_volatility_regime.png`, `02_shap_feature_importance.png`, `03_backtest_equity_fpt_hpg_vcb.png`, `04_backtest_drawdown_metrics.png`, `05_api_latency_benchmark.png`, `06_test_verification_summary.png`
- **9 Ảnh chụp ứng dụng thực tế (`assets/screenshots/*.png`)**:
  - `01_home_dashboard.png` → `09_ai_specialist_chat.png`
- **Dữ liệu số gốc**: `data/experiment_metrics.json` (`1,69 MB`)
- **Tệp Word hoàn chỉnh**: [`Northstar_Finance_Lab_Bao_Cao_Hoan_Thien.docx`](Northstar_Finance_Lab_Bao_Cao_Hoan_Thien.docx)

## 3. Lệnh tái tạo báo cáo

```bash
# 1. Thu thập lại toàn bộ số liệu thực nghiệm (yêu cầu app đang chạy ở localhost:8000)
PYTHONPATH=src .venv/bin/python scripts/thesis/run_all_collections.py

# 2. Vẽ lại 6 biểu đồ số liệu 300 DPI
.venv/bin/python scripts/thesis/generate_charts.py

# 3. Render lại 6 sơ đồ Mermaid sang PNG và chụp lại 9 ảnh ứng dụng
node scripts/thesis/render_diagrams.mjs
node scripts/thesis/capture_screenshots.mjs

# 4. Đóng gói lại file .docx hoàn chỉnh
.venv/bin/python scripts/thesis/build_docx.py
```
