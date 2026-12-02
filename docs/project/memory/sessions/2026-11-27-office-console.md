# Console phân tích bằng văn bản

Ngày 27/11/2026. Console là một subtab của nhóm Phân tích trên cổng 8000. Nó dùng luồng sự kiện, bộ chọn phiên, cấu hình model và trình đọc của Trading Office. Khi mở trực tiếp subtab này, trình duyệt chỉ tải giao diện văn bản. [Mở Console](http://localhost:8000/simulation-lab?mode=office-console)

Người dùng theo dõi các sự kiện theo thứ tự ghi, lọc theo người phát hoặc loại sự kiện, đọc từng lượt tranh luận và mở dữ liệu chi tiết của công cụ. Nhật ký tải tối đa 80 mục gần nhất ở lần hiển thị đầu. Có thể xem các mục trước đó và giữ vị trí khi đang đọc. Các lệnh `/moi`, `/phien` và `/baocao` lần lượt mở biểu mẫu tạo phiên, chọn phiên và đọc báo cáo cuối. Khi có `final_trade_decision`, màn hình hiện kết luận, nút đọc và nút tải Markdown. Bản ghi thiếu đầu ra cuối có trạng thái riêng.

## Tham chiếu

- Đã mở trang job GitHub Actions của Flask ở 1280 và 390 px. Trang công khai hiển thị trạng thái, tên bước và thứ tự thực hiện. Log chi tiết của job yêu cầu đăng nhập. Console áp dụng thứ tự bước cho sự kiện và cho mở phần dữ liệu dài tại từng dòng. [Job đã xem](https://github.com/pallets/flask/actions/runs/45914889967/job/140231625419) · [Desktop](../../../../output/qa/office-console/ref-github.png) · [Mobile](../../../../output/qa/office-console/ref-github-390.png)
- Đã mở hướng dẫn observability của Langfuse, cuộn đến ảnh trace trong tài liệu và xem ở hai kích thước. Ảnh cho thấy cách phân biệt danh sách các bước với nội dung đầu vào/đầu ra. Console dùng phần mở rộng ngay dưới từng sự kiện, dành thanh kết quả cho báo cáo của cả phiên. [Tài liệu Langfuse](https://langfuse.com/docs/observability/overview) · [Desktop](../../../../output/qa/office-console/ref-langfuse.png) · [Mobile](../../../../output/qa/office-console/ref-langfuse-390.png)

## Kiểm chứng

Chromium trên web local ở 1440 × 900, 390 × 844 và 320 × 740. Đã thử truy cập trực tiếp, mở form từ dòng lệnh, chuyển giữa phiên và các tab, bộ lọc người phát, lượt tranh luận, mở chi tiết công cụ, đọc báo cáo và tải tệp khớp nội dung đã lưu. Cả ba kích thước đều mở thẳng Console với 0 yêu cầu tải chunk Three.js hoặc scene của Office. [Kết quả Chromium](../../../../output/qa/office-console/flows.json) · [Trao đổi](../../../../output/qa/office-console/discussion-1440.png) · [Mobile](../../../../output/qa/office-console/console-390.png) · [Báo cáo cuối](../../../../output/qa/office-console/report-390.png)

Phép thử dùng 41 sự kiện từ worker minh họa của dự án và bản ghi trong kho của tài khoản QA riêng. Đường tạo phiên và phát sự kiện được mô phỏng trong trình duyệt để kiểm tra cập nhật trực tiếp, lần gọi bị ngắt và việc lấy lại bản ghi cuối khi API tạm trả 503. Một bản lưu riêng có 100 sự kiện và chỉ có báo cáo giữa kỳ dùng để kiểm tra phân trang và trạng thái thiếu kết luận. Lượt này không chạy phân tích bằng model trả phí. TypeScript/Vite của Office, build Northstar, ESLint, kiểm tra cú pháp CSS và 211 unit test frontend đạt.
