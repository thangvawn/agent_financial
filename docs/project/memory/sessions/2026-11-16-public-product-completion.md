# Hoàn thiện Sản phẩm Public (Wedge 3 Trụ cột, Bản in A4, VietQR Pro) & Docker — 16/11/2026

- Trạng thái: **Đã hoàn tất & Kiểm chứng trên Docker local (`127.0.0.1:8080`)**.

## Các lát cắt đã triển khai (100% file < 200 dòng)

- **PUB-WEDGE-01 (Tinh gọn điều hướng & trang đích):** Thanh điều hướng mặc định hiển thị 3 trụ cột (`Learn Hub`, `BCTC`, `Thị trường (VN30)`), bổ sung nút `+ Mở rộng` cho Tin tức và Mô phỏng; màn hình mặc định sau đăng nhập/đăng ký chuyển về `Learn Hub`.
- **PUB-PRINT-02 (Bản in A4 Hồ sơ học tập):** Thêm nút `Bản in A4` trong tab Ghi chú xuất tệp HTML chuẩn `210mm × 297mm` (escape HTML chống XSS) kèm ghi chú cá nhân và bài tập BCTC VN30.
- **PUB-BILLING-03 (Gói cước & Thanh toán VietQR):** Lưu trữ tier trong SQLite (`app_kv`), phân tách quyền `Free` (`5` lượt AI/ngày, `2` case BCTC) và `Pro` (`149.000đ/tháng` hoặc `399.000đ/4 tháng`, `150` lượt AI/ngày), cấp `PRO_SCOPES` tức thì ngay khi xác nhận giao dịch VietQR qua hộp thoại trên thanh điều hướng.
- **Docker Local Runtime:** Khởi động 3 container (`app` healthy, `frontend` watch build, `social-worker`); bổ sung map cổng `8080:8000` trong `docker-compose.override.yml` để tránh xung đột với tiến trình khác đang giữ `127.0.0.1:8000` trên máy.

## Kiểm chứng thực tế

- Backend isolated: `23/23` pass (`test_public_subscription_vietqr.py`, `test_auth_principal.py`, `test_ai_tutor_tools.py`, `test_learning.py`, `test_product_domains_registry.py`).
- Frontend: `eslint .` (0 lỗi), `lint:css` (73 file, 0 lỗi), `test:unit` (`200/200` pass), `vite build` đạt.
- Chromium E2E trực tiếp trên Docker `127.0.0.1:8080` (`1440×900` và `390×844`): đăng ký UI tự vào `Learn Hub`, xác nhận 3 tab → 5 tab → 3 tab, tạo mã & kích hoạt VietQR `Pro ✓`, xuất bản in A4, chuyển sang `BCTC Lab (FPT)`; 0 `pageerror`, 0 HTTP 5xx, 0 tràn ngang.
- Chưa chạy: toàn bộ test suite backend toàn repo; thanh toán VietQR hiện chạy ở chế độ sandbox nội bộ (chưa nối webhook ngân hàng thật).
