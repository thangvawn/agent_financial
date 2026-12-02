# Quanta Studio dùng chung giao diện Paper Trading

Ngày 26/11/2026. Trên [Simulation Lab local](http://localhost:8000/simulation-lab), hai chế độ dùng cùng thanh chọn mã, khung nến, bộ chuyển chế độ, biểu đồ và thanh chọn khoảng thời gian. Studio có lớp EMA, chênh lệch EMA và dấu mua/thoát từ backtest trên cùng trục thời gian. Bấm tên chiến lược hoặc biểu tượng mã để sửa. Trên desktop bảng sửa mở bên phải; trên mobile mở từ đáy và thu nhỏ vùng biểu đồ. Báo cáo có ba mục Hiệu suất, Đường vốn, Nhật ký lệnh.

## Căn cứ thiết kế

- Nguồn chính do người dùng chọn là Paper Trading tại URL trên. Đã dùng trực tiếp và đối chiếu bộ chọn, toolbar, vùng biểu đồ và bảng công cụ trên desktop/mobile. Dùng lại component thực tế của ứng dụng; dock Studio mở công cụ soạn, tham số, báo cáo và bản lưu. Phiếu lệnh thuộc Paper Trading. [Paper desktop](../../../../output/playwright/quanta-studio-ui/paper-1440.png) · [Paper mobile](../../../../output/playwright/quanta-studio-ui/paper-390.png)
- Nguồn bổ sung là [biểu đồ Vela](https://vela.luxalgo.com/chart/baqqgmp1exzb2w6fvonof6z1). Lần này xem lại ảnh tĩnh từ đợt khảo sát Paper. Tham khảo ngăn di động dưới biểu đồ và nút thao tác ở chân trang; ứng dụng dùng điều khiển backtest và dữ liệu của Northstar. [Ảnh Vela](../../../../output/qa/simlab-chart-workspace/vela-panel.png)
- [Studio trước thay đổi](../../../../output/playwright/simulation-strategy-2026-11-26/studio-390.png) · [Studio mới trên điện thoại](../../../../output/playwright/quanta-studio-ui/studio-390.png) · [Studio mới trên desktop](../../../../output/playwright/quanta-studio-ui/studio-1440.png) · [Bảng mã](../../../../output/playwright/quanta-studio-ui/editor-390.png) · [Báo cáo](../../../../output/playwright/quanta-studio-ui/report-1440.png)

## Kiểm chứng

Chromium trên localhost ở 320, 390, 900 và 1440 px. Thanh công cụ của hai chế độ có cùng vị trí/chiều cao ở cả bốn kích thước. Đã thử chuyển qua lại, đổi mẫu, sửa mã, chạy bằng Ctrl+Enter và nút Chạy, chỉnh tham số, xem đường vốn, lọc lệnh lỗ, lưu rồi mở bản lưu, mở/đóng Quant và phân biệt công cụ chọn giá LO của Paper. Kiểm tra kích thước chart khi mở ngăn sửa và xem lại ảnh sáng/tối. Dữ liệu lịch sử từ API local, phiên và tài khoản giấy là fixture trình duyệt. [Kết quả trình duyệt](../../../../output/playwright/quanta-studio-ui/checks.json)

ESLint, kiểm tra cú pháp 87 file CSS, 200 frontend test và Vite build đạt. [Lint](../../../../output/playwright/quanta-studio-ui/lint.log) · [CSS](../../../../output/playwright/quanta-studio-ui/css.log) · [Frontend unit](../../../../output/playwright/quanta-studio-ui/unit.log) · [Build](../../../../output/playwright/quanta-studio-ui/build.log)
