# Global Terminal — tải Tổng quan và cập nhật bảng giá

## Nguồn công khai trên localhost, đã kiểm chứng lúc 14:29 ngày 18/11

Người dùng chọn nguồn công khai cho bản nghiên cứu cá nhân. Compose override đọc `COMMERCIAL_DATA_ONLY` từ cấu hình local, mặc định là `1`. Máy này đặt `0` trong tệp môi trường được Git bỏ qua. Đã tạo lại riêng service `app`, kiểm tra container nhận `0` và Compose cơ sở vẫn có giá trị `1`.

Chromium mở Global Terminal trên cổng 8000 với danh tính thử và API thị trường thật. Khi giữ nguyên trang, bảng giá SSI chuyển từ 14:29:21 sang 14:29:51 giờ Việt Nam. Cả hai bản có 1.520 mã trên HOSE, HNX và UPCoM. Giá FPT chuyển từ 47.050 sang 47.000 đồng, khối lượng từ 15.444.900 lên 15.453.800 cổ phiếu. VNINDEX và VN30 có bản cập nhật riêng qua Entrade lúc 14:29:28. Nhóm chỉ số quốc tế vẫn có dữ liệu từ phiên trước. [Bằng chứng hai lần lấy giá tự động](../../../../output/qa/global-terminal-refresh/local-public.log).

## Chẩn đoán trước khi bật nguồn công khai

Ngày 18/11/2026, kiểm tra trang `http://localhost:8000/global-terminal`. Màn hình mặc định là Tổng quan thị trường.

**Thời gian tải.** Lúc đầu trang đợi phản hồi global-terminal 5,49 giây rồi mới gắn component bản đồ, dù API heatmap trả được 1.520 mã trong 0,26 giây. Phản hồi tổng hợp lấy cả tin tức. Trang còn yêu cầu bảng cổ phiếu phân trang và lịch sử VNINDEX toàn kỳ trong khi hai khối này chưa mở. Sau sửa, Tổng quan mở bản đồ ngay, lấy chỉ số riêng qua topic, chỉ tải bảng chi tiết khi cần. Trên localhost, lượt đo topic chỉ số mất 0,02 giây cho khoảng 14 KB. Hai lượt Chromium từ lúc điều hướng đến lúc hiện mốc giá mất khoảng 2,5–2,6 giây, bao gồm khởi động ứng dụng.

**Nguồn giá.** Lúc kiểm tra, bản ghi SSI gần nhất trong Docker là 13:47:17 ngày 14/11/2026, giờ Việt Nam. Chế độ `COMMERCIAL_DATA_ONLY=1` tắt scheduler nguồn công khai. Bản đồ hiện thời điểm lấy giá và lý do dùng bản lưu. Khi được dùng nguồn trực tiếp, thao tác tải lại yêu cầu cập nhật nền rồi đọc lại snapshot. Hai luồng giá và chỉ số độc lập. Mốc lấy giá là thời điểm tải thành công của hệ thống.

**Kiểm chứng.** [18 test backend trong DB tạm](../../../../output/qa/isolated-tests/20261118T072223Z-b00181c6/pytest.log), [202 test frontend](../../../../output/qa/global-terminal-refresh/unit.log), [ESLint](../../../../output/qa/global-terminal-refresh/lint.log), [CSS](../../../../output/qa/global-terminal-refresh/css.log) và [build](../../../../output/qa/global-terminal-refresh/build.log) đạt. [Chromium trên trang đang phục vụ](../../../../output/qa/global-terminal-refresh/browser.log) dùng danh tính thử trong trình duyệt và các API giá local thật. Ca bổ sung trì hoãn chỉ số và giả lập snapshot mới đã xác nhận bản đồ hiển thị độc lập và tự nhận mốc giá mới. [Ảnh trạng thái dữ liệu trên localhost](../../../../output/qa/global-terminal-refresh/overview.png).
