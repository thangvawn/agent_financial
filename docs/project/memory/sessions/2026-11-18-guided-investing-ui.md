# Workbook BCTC trên /guided-investing

**Biểu đồ dưới bảng.** Mỗi loại báo cáo có ba biểu đồ hiển thị đồng thời. Bảng và biểu đồ dùng chung số theo kỳ, đơn vị và kịch bản. Năm chưa đủ quý và kỳ dự phóng có nhãn riêng. Đã đối chiếu số liệu qua Chromium trên localhost ở 1440 và 390 px, thử đổi mã, năm/quý, đơn vị, kịch bản và toàn màn hình. [Ảnh desktop](../../../../output/qa/bctc-statement-charts/income-1440.png) · [Ảnh mobile](../../../../output/qa/bctc-statement-charts/cash-flow-390.png) · [Log Chromium](../../../../output/qa/bctc-statement-charts/browser.log)

**Toàn màn hình.** Đã bỏ giới hạn chiều rộng 1.560 px và thêm nút toàn màn hình trên workbook, báo cáo chi tiết và bài tập. Chromium trên localhost đã xác nhận khung phủ cả 1920×1080 và 390×844, cùng chế độ dự phòng 320×800 khi trình duyệt từ chối Fullscreen API. Thoát bằng Esc hoặc nút thoát vẫn giữ công thức đang nhập. [Log kiểm chứng](../../../../output/qa/bctc-fullscreen/browser.log)

Ngày 18/11/2026. Trang đọc báo cáo dùng bảng số liệu làm vùng chính, đặt biểu đồ xu hướng bên dưới bảng trên desktop và điện thoại. Bỏ thanh lệnh trùng thao tác. Sáu mục nội dung dùng tiếng Việt. Ở màn hình nhỏ, bộ chọn nội dung nằm ngay trong đầu bảng cạnh mã doanh nghiệp. Năm/quý, đơn vị và nút lưu vẫn truy cập được. Chọn ô để mở phần tính và kiểm tra công thức của đúng kỳ. Mỗi bảng mở trước các chỉ tiêu chính, có thể mở rộng các khoản mục nguồn.

Biểu đồ cho đổi kỳ đối chiếu, thể hiện doanh thu/lợi nhuận và các biên lợi nhuận. Hai trục thời gian của bảng và biểu đồ có chủ đích khác nhau: bảng bắt đầu từ kỳ mới nhất, biểu đồ đọc theo trình tự thời gian. Tab Kịch bản có kỳ cơ sở, giả định, số dự phóng và cách chuyển về số báo cáo. Khi chọn năm, API dùng cùng logic tổng hợp quý với workbook, kể cả kỳ đang còn thiếu quý.

Đã thử trang đang phục vụ trên Chromium ở 320, 390, 768 và 1440 px. Kiểm tra đổi mã, năm/quý, đơn vị, đọc công thức, so kỳ, mở khoản mục, chạy kịch bản, lưu rồi mở lại ghi chú, menu bằng bàn phím, vào bài tập và quay lại bảng. Sáng/tối đã xem trên desktop và mobile. Dùng API số liệu và kịch bản local thật, danh tính thử và kho lưu workbook giả lập theo mã để không ghi vào tài khoản người dùng.

[Ảnh desktop](../../../../output/qa/guided-investing-redesign/after-1440.png) · [Ảnh mobile](../../../../output/qa/guided-investing-redesign/after-390.png) · [Ảnh giao diện sáng](../../../../output/qa/guided-investing-redesign/light-1440.png) · [Log Chromium](../../../../output/qa/guided-investing-redesign/after.log)

[202 frontend tests](../../../../output/qa/guided-investing-redesign/unit.log), [17 backend tests theo phạm vi](../../../../output/qa/isolated-tests/20261118T074223Z-49bcf897/pytest.log), [ESLint](../../../../output/qa/guided-investing-redesign/lint.log), [CSS](../../../../output/qa/guided-investing-redesign/css.log) và [build](../../../../output/qa/guided-investing-redesign/build.log) đạt.
