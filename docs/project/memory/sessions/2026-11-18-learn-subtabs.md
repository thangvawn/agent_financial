# Đồng bộ các tab con của Learn với danh mục Khóa học

**Cập nhật sau khi thiết kế:** Đã gỡ hai tab Quanta Docs và Gia sư AI khỏi điều hướng Learn theo yêu cầu. Bốn mục hiện tại là Khóa học, Sách & Tài liệu, Kệ sách của tôi và Thi thử CFA. Đã mở cả bốn mục trên Chromium ở 1440 và 390 px. [Log kiểm tra](../../../../output/qa/learn-four-tabs/browser.log)

Ngày 18/11/2026. Người dùng chọn danh mục Khóa học hiện tại làm mẫu. Thay đổi năm điểm đến của Learn. Danh mục, dữ liệu và thẻ của 10 khóa vẫn là bản được khôi phục trước đó.

- Sách & Tài liệu, Kệ sách, Quanta Docs, Gia sư AI và sảnh Thi thử CFA dùng chung điều hướng và tiêu đề. Mobile có bộ chọn điểm đến. Khi đã vào phòng thi, thao tác thoát vẫn yêu cầu xác nhận và lần mở tiếp theo khôi phục bài.
- Thư viện đưa tìm kiếm, loại tài liệu và chủ đề lên trước. Trạng thái và tác vụ kiểm tra nguồn nằm dưới mục Nguồn sách. Bộ lọc nguồn sách không loại bài nghiên cứu. Khi quay lại từ reader, thư viện còn nguyên tìm kiếm. Thư viện báo khi chưa xác nhận được PDF và cho đổi định dạng; tình trạng mở được của từng nguồn phụ thuộc nguồn gốc.
- Kệ cá nhân phân biệt kệ trống với kết quả lọc trống. Quanta cho tìm bài trong giáo trình và mở trực tiếp hàm hoặc namespace từ danh mục tra cứu; Studio mô tả đúng phạm vi kiểm tra cấu trúc. Gia sư có ví dụ tiếng Việt chỉnh sửa được trước khi gửi. Nếu không tìm thấy học liệu cho câu hỏi giải thích, dịch vụ báo thiếu tài liệu thay vì trả bài ROE mặc định.
- Sảnh CFA nêu rõ số câu, thời gian và khác biệt giữa luyện tập với thi thử. Mục tiêu là chọn được cách làm bài, xem hướng dẫn và vào phòng thi ngay.

## Kiểm chứng thực tế

Chromium local: dùng tài khoản QA riêng trên localhost:8000, API và danh mục thật. Chụp cả sáu tab trước khi sửa ở 1440/390 px. Sau khi sửa đã mở đủ năm điểm đến ở 1440×900, 390×844 và 320×844; có thử giao diện sáng và tối. Đã thử lọc sách, lọc bài nghiên cứu, mở và đóng reader, giữ từ khóa, mở hộp thêm PDF ở kệ, soạn câu hỏi, mở bài Quanta, tra hàm sma, kiểm tra mã mẫu trong Studio, chọn luyện tập CFA, trả lời một câu, thoát rồi mở lại. Trên mobile 390 px, đầu thẻ sách đầu tiên nằm ở khoảng y=578 so với y=1029 ở lượt kiểm tra bản cũ. Gia sư trên API local trả nội dung ROE cho câu hỏi ROE và báo không tìm thấy bài khi hỏi chỉ tiêu giả định XYZ_98765.

[Trước](../../../../output/qa/learn-subtabs/overview-before.jpg) · [Sau trên desktop](../../../../output/qa/learn-subtabs/overview-after-1440.jpg) · [Sau trên mobile](../../../../output/qa/learn-subtabs/overview-after-390.jpg) · [Log Chromium](../../../../output/qa/learn-subtabs/after.log) · [Frontend unit](../../../../output/qa/learn-subtabs/unit.log) · [Backend gia sư với DB tạm](../../../../output/qa/learn-subtabs/tutor-tests.log).
