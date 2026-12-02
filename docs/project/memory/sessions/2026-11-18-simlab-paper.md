# Paper Trading trong Simulation Lab

**Cập nhật công cụ biểu đồ.** Trang mở với toàn bộ nến của khoảng đã chọn. Quant, phiếu lệnh, sổ giao dịch và chỉ báo mặc định đóng. Nút Vẽ gồm đường xu hướng, đường ngang, hình chữ nhật, Fibonacci thoái lui, mũi tên lên/xuống và ghi chú. Hình lưu trong trình duyệt theo tài khoản, mã và khung nến. Nút Chỉ báo gồm SMA 20, EMA 21, Bollinger (20, 2), khối lượng, RSI 14 và MACD (12, 26, 9).

Đã dùng Chromium trên localhost ở chiều rộng 1440, 390 và 320 px để vẽ, hoàn tác, làm lại và bật tắt chỉ báo. Đã xác nhận đóng chỉ báo trả lại diện tích cho nến. Desktop đã thử bảy công cụ, sáu chỉ báo, tải lại hình vẽ và chọn giá LO. [Nến khi mở](../../../../output/qa/simlab-drawing-tools/candles-1440.png) · [Hình vẽ và RSI](../../../../output/qa/simlab-drawing-tools/drawings-1440.png) · [Chỉ báo trên điện thoại](../../../../output/qa/simlab-drawing-tools/indicators-390.png) · [Menu Fibonacci trên Vela](../../../../output/qa/simlab-drawing-tools/vela-fibonacci.png).

Ngày 18/11/2026. Mở trực tiếp `/simulation-lab` vào Paper Trading. Nếu bài học gửi mã chiến lược, Lab mở Quanta Studio để chỉnh chiến lược.

**Sau phản hồi về bố cục.** Đã đối chiếu hai trang trong Chromium ở cùng kích thước. Trên desktop có cột Quant, thanh công cụ sát biểu đồ nến và khối lượng, phiếu lệnh bên phải và dock chuyển panel. Số dư và sổ giao dịch mở khi cần. Trên điện thoại, điểm vào là biểu đồ; nút Giao dịch dưới đáy mở ngăn lệnh và thu nhỏ biểu đồ phía trên. Nút gửi lệnh luôn hiện trong ngăn. Quant tra cứu cục bộ từ nến và vị thế. [So sánh desktop](../../../../output/qa/simlab-chart-workspace/desktop-compare.jpg) · [So sánh mobile](../../../../output/qa/simlab-chart-workspace/mobile-compare.jpg) · [Kiểm chứng bố cục](../../../../output/qa/simlab-chart-workspace/inspect.log) · [Kiểm chứng giao dịch](../../../../output/qa/simlab-chart-workspace/orders.log).

## Trải nghiệm tham chiếu

Đã mở [biểu đồ Vela do người dùng gửi](https://vela.luxalgo.com/chart/baqqgmp1exzb2w6fvonof6z1) bằng Chromium và mở Order panel. Trong phiên chưa đăng nhập, Vela hiện giới thiệu tài khoản mô phỏng cùng nút đăng nhập. Không có lệnh nào được đặt trên Vela. Bố cục bảng giao dịch dưới biểu đồ, vị thế và lệnh đang chờ được đối chiếu thêm với [tài liệu Paper Trading của LuxAlgo](https://docs.luxalgo.com/platform/charts/trading). [Ảnh phiên Vela](../../../../output/qa/simlab-paper/vela-panel.png)

## Phạm vi đã làm

Dùng chung tài khoản mô phỏng VND và sổ lệnh Market Portfolio. Tài khoản mới có 100 triệu đồng. Biểu đồ lịch sử, phiếu lệnh và sổ giao dịch dùng chung mã cổ phiếu được chọn. MP khớp theo snapshot bảng điện tại lúc gửi. LO có thể khớp ngay hoặc chờ. Khi có lệnh chờ, người dùng có thể kiểm tra từng lệnh, hủy hoặc bật tự kiểm tra cho đúng mã mỗi 30 giây trong lúc trang hiển thị. Không chạy khớp nền sau khi đóng trang. Lệnh chờ chưa phong tỏa tiền/cổ phiếu. Khi khớp, tài khoản phải còn đủ tiền/cổ phiếu. Chế độ này chưa tính phí, thuế hoặc trượt giá.

Sổ hiển thị vị thế, giá vốn, lãi/lỗ đã và chưa chốt, toàn bộ lệnh chờ và tối đa 50 lệnh gần nhất. Biểu đồ đánh dấu giá vốn và mức LO; giá phiếu lệnh có nguồn và mốc thời gian riêng. Hành động bán vị thế điền sẵn số lượng để người dùng xem trước khi gửi.

## Kiểm chứng

- Chromium và API thật tại localhost:8000 với tài khoản QA riêng. Ở 1440×960, mua rồi bán 2 FPT với snapshot SSI 46.950 đồng/cp, xác nhận tiền mặt, số lượng, chặn bán vượt vị thế. Đặt LO 1 đồng, bật kiểm tra tự động, kiểm tra lại thủ công, hủy và xác nhận lịch sử sau reload. Ở 390×844, đổi mã HPG, không cho đặt lệnh chỉ số VNINDEX, kiểm tra phím tới phiếu lệnh và không tràn ngang. [Log](../../../../output/qa/simlab-paper/browser.log) · [Ảnh desktop](../../../../output/qa/simlab-paper/paper-desktop.png) · [Phiếu lệnh mobile](../../../../output/qa/simlab-paper/paper-mobile.png).
- DB tạm: 7 ca backend, có kiểm tra giá thay đổi làm LO khớp, hai yêu cầu đồng thời, gửi lại cùng mã yêu cầu, cách ly tài khoản, hủy lệnh và tính lãi/lỗ sau bán một phần. [Kết quả](../../../../output/qa/simlab-paper/backend-tests.log).
- [202 frontend unit](../../../../output/qa/simlab-paper/frontend-tests.log), [lint](../../../../output/qa/simlab-paper/lint.log), [CSS](../../../../output/qa/simlab-paper/css.log), [build](../../../../output/qa/simlab-paper/build.log).
