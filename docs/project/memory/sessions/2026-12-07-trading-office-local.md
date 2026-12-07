# Trading Office kết nối lại trên localhost

Ngày 07/12, Chromium tái hiện thông báo “Mất kết nối” tại [Simulation Lab → Văn phòng 3D](http://127.0.0.1:19640/simulation-lab?mode=office). Bootstrap trả HTTP 503. Backend chạy trực tiếp trên Mac đang tìm socket của Docker/Linux; worker Office thật chưa chạy cho bản local.

Đã cấu hình đường dẫn socket local và chạy wheel TradingAgents của dự án trong Python 3.12 riêng. Worker lưu phiên theo tài khoản trong thư mục riêng của dự án. Xem [hướng dẫn khởi động lại](../../../../integrations/trading-office/README.md). Giao diện dùng chu kỳ thăm dò có sẵn để tự thử lại khi dịch vụ tạm mất kết nối lúc mở tab.

Nghiệm thu trên Chromium ở 1440 × 900:

- Tab 3D tải danh sách 12 agent; bootstrap, phiên và danh mục model OpenAI trả HTTP 200.
- Chọn NVDA, ngày 04/12/2026, phân tích thị trường, một vòng tranh luận; gửi biểu mẫu và theo dõi phiên live hoàn tất với 54 sự kiện và 4 báo cáo. [Kết quả](../../../../output/qa/office-connection-20261207/live.json)
- Trên build cuối, giả lập HTTP 503 cho lần bootstrap đầu của riêng trình duyệt QA. Tab đang mở tự gọi lại sau khoảng 10 giây, nhận 200 từ worker thật và hiển thị “Đã đồng bộ” với phiên đã lưu. [Nhật ký phục hồi](../../../../output/qa/office-connection-20261207/reconnect.json) · [Ảnh giao diện](../../../../output/qa/office-connection-20261207/auto-reconnected.png)

Bản sửa đã chạy và kiểm chứng trên local. Đợt này không triển khai VPS.
