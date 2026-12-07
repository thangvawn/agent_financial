# Nghiệm thu báo cáo ngày 07/12/2026

Đã sửa checkpoint, đồng bộ tiến độ đọc theo tài khoản, khôi phục khóa/bài và mã BCTC qua đăng nhập. Danh mục API hợp nhất khóa từ DB với chương trình học tích hợp. Thư viện phân biệt HTML và PDF, bảng BCTC giữ đơn vị ở cột cố định, lịch Fed thể hiện riêng trường thiếu.

Trên DB QA riêng, Chromium kiểm tra checkpoint 1/4, đăng nhập lại ở trình duyệt thứ hai, tài khoản khác 0/4, lưu khi mất mạng, tài liệu HTML và cuộn bảng trên viewport 390 px. API cấp checkpoint cho 42 bài thuộc 10 khóa. Bộ kiểm tra đạt 220 test frontend và 40 test backend liên quan. Build, ESLint, CSS và kiểm tra cú pháp supervisor đều đạt.

Lệnh `python -m risk_dashboard.cli.financial_coverage --refresh` đối chiếu lịch công bố của Vietcap. Sau khi kiểm tra trên bản sao, 108 bộ dữ liệu của nhà cung cấp được cập nhật tại local. Cả 108 mã có Q3/2026 và giá trị cho sáu trường kiểm tra ở kỳ mới nhất. Bản sao các bản ghi tài chính trước cập nhật nằm tại `data/backups/financial-release-t8egzyjy`. Bốn quý tổng tài sản VCB khớp bảng cân đối hợp nhất. Q4/2025 dùng số dư đầu kỳ đã hồi tố trong báo cáo Q3/2026.

- [Nghiệm thu trình duyệt](../../../../output/qa/fixes-20261207/browser.json)
- [Kiểm tra API](../../../../output/qa/fixes-20261207/api-checks.json)
- [Đối chiếu VCB](../../../../output/qa/fixes-20261207/vcb-filings.json)
- [Danh sách 108 mã](../../../../output/qa/fixes-20261207/coverage.csv)
- [Gói cập nhật runtime cho VPS hiện hữu](../../../../output/qa/fixes-20261207/northstar-20261207.tar.gz)
- [Manifest SHA-256](../../../../output/qa/fixes-20261207/release-manifest.json)

## Triển khai VPS ngày 07/12

Lúc 11:38 giờ Việt Nam đã xác nhận bản phát hành qua HTTPS tại [Northstar](https://website-complex-anyway-mortgages.trycloudflare.com/). Gói có SHA-256 `cc963d28b5031425691f0454b60bbcf4cdfa42c7967151c17957c7c3d1e2d4a4`. VPS đã thay 146 file và cập nhật hai bảng tài chính trong một giao dịch cho 108 mã. Các file và bản ghi tài chính phục vụ quay lui ở `/opt/northstar/.releases/20261207-cc963d28/previous`. Bài kiểm tra cài đặt và quay lui đã chạy trên bản local riêng.

Origin và HTTPS công khai đều trả đúng SHA-256 của index.html, 108 mã, bốn kỳ tổng tài sản VCB, 10 khóa và 42 bài. Bên ngoài VPS đã kiểm tra thêm đăng nhập bằng tài khoản QA của báo cáo, đọc tiến độ và tải checkpoint BCTC. [Kết quả HTTPS](../../../../output/qa/fixes-20261207/production-check.json)

Cổng Nodaroo trên `dv1.nodaroo.fun:27191` chỉ quảng bá phương thức SSH password. Theo lựa chọn của người dùng, đã thiết lập macOS Keychain cho đúng host, cổng và tài khoản. Lệnh `ssh-dv1` trong `~/.local/bin` đã mở phiên SSH độc lập và xác nhận tài khoản root.

Phép đo từ máy Mac lấy mẫu mỗi 5 phút đã ghi lượt đầu lúc 11:38:31 với cả năm yêu cầu HTTP 200. Trong quá trình triển khai cũng quan sát timeout, HTTP 502 và 530 qua Quick Tunnel. Chờ đủ mẫu để đánh giá 24 giờ; phép đo phụ thuộc máy Mac còn hoạt động và có mạng. VPS đang dùng hostname tạm; chưa có cấu hình hostname dành riêng. [Nhật ký đo](../../../../output/qa/fixes-20261207/production-24h.jsonl)
