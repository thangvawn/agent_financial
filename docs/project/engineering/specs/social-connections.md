# Kết nối bài công khai theo từ khóa — 04/11/2026

Trạng thái: **implementation verified; X live chưa có dữ liệu**. Người dùng yêu cầu nối Facebook, TikTok, X và Threads,
chọn phạm vi bài công khai theo chủ đề/từ khóa.

## Tiêu chí và đầu việc

1. Worker Linux chạy độc lập trong Compose, dùng cùng DB với API; heartbeat thật
   giải quyết thông báo collector chưa kết nối. Không mount Python macOS vào Linux.
2. Thêm bốn nền tảng vào nguồn, lọc feed và nhập liên kết; chỉ nhận URL bài gốc,
   không nhận trang hồ sơ, nhóm, link rút gọn hoặc host giả mạo.
3. Tìm theo domain qua chỉ mục Exa, ghi rõ trích đoạn và giới hạn độ phủ/thời gian.
   Hết quota hoặc cần đăng nhập phải hiện đúng lỗi, không lưu trang chặn thành bài.
4. Kiểm chứng API với DB tạm, frontend, browser và kết nối công khai thực tế.
   Tách bằng chứng fixture với kết quả live; không tuyên bố đã có dữ liệu ở nguồn
   chưa trả bài thật. Không tạo test output trong bản bàn giao.

Không dùng cookie cá nhân, không đăng nhập tự động hoặc bật dịch vụ trả phí.
Người dùng chọn miễn phí, chờ hạn mức (04/11). Quota dùng chung đã xuất hiện ở
probe; ứng dụng backoff 24 giờ, không đăng ký dịch vụ trả phí. Sau đó worker thực
tế đã lấy được Facebook, TikTok và Threads; X vẫn không trả mảng kết quả hợp lệ.
Xem [bằng chứng và giới hạn](../../memory/sessions/2026-11-04-social-connections.md).
