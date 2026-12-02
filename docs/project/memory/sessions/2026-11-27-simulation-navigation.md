# Điều hướng Simulation Lab

Ngày 27/11/2026. Simulation Lab trên cổng 8000 dùng ba nhóm chức năng cho năm công cụ. Trước khi sửa, chọn Studio rồi tải lại trang sẽ quay về Paper Trading. Ở chiều rộng 390 px, người dùng phải mở ô chọn mới thấy các không gian khác. [Ảnh desktop trước khi sửa](../../../../output/qa/simulation-nav/before-1440.png) · [Ảnh điện thoại](../../../../output/qa/simulation-nav/before-390.png) · [Kết quả thử tải lại](../../../../output/qa/simulation-nav/before.json)

## Căn cứ thiết kế

- **QuantConnect** trình bày quy trình từ tạo thuật toán, chạy backtest đến chạy giấy. Trong Northstar, Studio và AutoQuant cùng xử lý một chiến lược trước khi đưa vào phiên giấy. Người dùng có thể mở thẳng báo cáo từ ứng viên AutoQuant. Danh mục dữ liệu và triển khai tiền thật của QuantConnect nằm ngoài phạm vi Simulation Lab. Đã mở và cuộn trang hướng dẫn công khai trên Chromium ở 1280 và 390 px. [Hướng dẫn gốc](https://www.quantconnect.com/docs/v2/cloud-platform/getting-started) · [Ảnh desktop](../../../../output/qa/simulation-nav/quantconnect-wide.png) · [Ảnh điện thoại](../../../../output/qa/simulation-nav/quantconnect-mobile.png)
- **TradingView** đặt vị thế, lệnh, lịch sử và nhật ký trong cùng ngữ cảnh tài khoản giấy. Northstar giữ các thao tác đó ở bàn lệnh thủ công. Một phiên tự động có phiên bản chiến lược, trạng thái và thời điểm kết thúc riêng nên có màn theo dõi riêng trong cùng nhóm. Phạm vi tham khảo là hướng dẫn Account Manager và hình minh họa công khai, đã xem trên Chromium ở 1280 và 390 px. Việc kết nối môi giới nằm ngoài phạm vi. [Hướng dẫn gốc](https://www.tradingview.com/support/solutions/43000786138-what-is-the-account-manager/) · [Ảnh desktop](../../../../output/qa/simulation-nav/tradingview-wide.png) · [Ảnh điện thoại](../../../../output/qa/simulation-nav/tradingview-mobile.png)

## Phân bổ chức năng

| Nhóm | Công cụ | Tác vụ |
| --- | --- | --- |
| Phân tích | Trading Office 3D | Mở văn phòng phân tích, đọc báo cáo và phát lại phiên. |
| Chiến lược | Studio · Backtest | Tạo hoặc sửa quy tắc, chạy trên dữ liệu lịch sử, đọc báo cáo và nhật ký lệnh. |
| Chiến lược | AutoQuant · Kiểm định | So sánh các cấu hình, xem kết quả ngoài mẫu, chọn ứng viên để mở báo cáo hoặc chạy giấy. |
| Giao dịch giấy | Lệnh thủ công | Xem biểu đồ, đặt lệnh, xem vị thế và sổ giao dịch. |
| Giao dịch giấy | Phiên chiến lược | Theo dõi, tạm dừng hoặc kết thúc phiên tự động của một phiên bản đã backtest. |

Trang mặc định mở bàn lệnh thủ công. Mỗi công cụ có liên kết riêng. Trên điện thoại, ba nhóm luôn hiện, dưới đó là công cụ của nhóm đang mở. Nút **Thiết kế backtest** trên bàn lệnh dẫn sang Studio và mở ngay biểu mẫu. Đường dẫn `/backtest-studio` cũng mở biểu mẫu. [Chiến lược trên desktop](../../../../output/qa/simulation-nav/strategy-1440.png) · [Bàn lệnh trên điện thoại](../../../../output/qa/simulation-nav/paper-390.png) · [Trading Office trên màn hình 320 px](../../../../output/qa/simulation-nav/office-320.png)

## Kiểm chứng trên cổng 8000

- Chromium ở 1440 × 900, 390 × 844 và 320 × 740. Đã thử cả năm công cụ, quay lại, tiến tới, tải lại, mở trình thiết kế, liên kết cũ và giữ tham số URL khi đổi công cụ. Canvas WebGL của Office hiển thị ở cả ba kích thước. Các luồng này hoàn tất với 0 lỗi JavaScript và không tràn ngang trang. [Kết quả điều hướng](../../../../output/qa/simulation-nav/flows.json)
- Trong trình duyệt chưa đăng nhập, đã mở liên kết đến Phiên chiến lược và đường dẫn thiết kế backtest, tải lại trang đăng nhập rồi đăng nhập bằng tài khoản QA. Cả hai quay lại đúng màn. Trên 1440 và 390 px, đã chạy và lưu backtest qua biểu mẫu và qua nút chạy trong Studio. [Kết quả đăng nhập và backtest](../../../../output/qa/simulation-nav/login-backtest.json)
- AutoQuant chạy 12 cấu hình FPT trên 499 nến ngày, gồm 249 phiên ngoài mẫu. Đã mở báo cáo trong Studio, xem nhật ký lệnh, đối chiếu kết quả phát lại, mở lại nghiên cứu và chạy giấy từ cùng ứng viên. Phiên giấy khớp mã backtest và mã phiên bản, sau đó đã kết thúc bằng tài khoản QA. [Kết quả chuyển màn](../../../../output/qa/simulation-nav/handoffs.json) · [Ảnh ứng viên FPT](../../../../output/qa/simulation-nav/research-FPT.png)
- Frontend đạt 211 unit test, ESLint, kiểm tra cú pháp 93 tệp CSS và build. Khi chạy nhiều luồng trình duyệt đồng thời, có lần `/ready` hết thời gian chờ cả bên trong container. Sau khi khởi động lại riêng dịch vụ app, từng luồng trên đã hoàn tất. Nguyên nhân dịch vụ ngừng phản hồi khi đó chưa được xác định.
