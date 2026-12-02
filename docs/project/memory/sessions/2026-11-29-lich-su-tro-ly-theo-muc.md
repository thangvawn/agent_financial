# Lịch sử hội thoại theo từng trợ lý

29/11/2026 · **accepted** theo yêu cầu của người dùng về thiết kế các trợ lý chuyên biệt. Phần triển khai đã được kiểm chứng trên web local ngày 29/11/2026. [Hồ sơ kiểm chứng](2026-11-29-specialist-chat-history.md)

Mỗi tài khoản có ba không gian hội thoại riêng cho BCTC, Tin tức và Quant. Khi đổi mục, người dùng thấy danh sách và cuộc hội thoại gần nhất của trợ lý tương ứng. Họ có thể tạo nhiều cuộc hội thoại trong cùng một mục. Cùng nhắc tới FPT ở hai mục vẫn là hai lịch sử riêng.

Backend xác định tài khoản từ phiên đăng nhập và kiểm tra đúng trợ lý sở hữu cuộc hội thoại khi liệt kê, tìm kiếm, đọc, ghi tiếp hoặc xóa. Khi dựng đầu vào cho model, chỉ lấy các lượt trước và bản tóm tắt của cuộc hội thoại đang mở. Nếu bổ sung bộ nhớ dài hạn hoặc tìm kiếm ngữ nghĩa, chúng cũng phải được giới hạn theo tài khoản và trợ lý ngay lúc truy vấn. Khi xóa chat, tin nhắn và phần ghi nhớ sinh từ chat đó phải được loại khỏi các lượt sau.

Một liên kết do người dùng chủ động mở giữa các mục chỉ mang theo tài liệu hoặc đối tượng được chọn, ví dụ mã FPT và kỳ báo cáo. Đích đến dùng lịch sử của chính trợ lý ở mục đó.

## Tiêu chí nghiệm thu

- Nhập một câu đánh dấu riêng trong BCTC, chuyển sang Tin tức và Quant rồi tìm kiếm, hỏi tiếp và kiểm tra dữ liệu thực sự gửi tới model. Câu đánh dấu chỉ xuất hiện trong cuộc BCTC ban đầu.
- Quay lại BCTC sau khi tải lại trang thì tiếp tục được cuộc hội thoại cũ. Tạo cuộc BCTC mới thì có ngữ cảnh hội thoại mới.
- Thử truy cập trực tiếp một cuộc BCTC qua trợ lý Tin tức hoặc bằng tài khoản khác. Backend từ chối đọc, ghi và xóa.
- Xóa cuộc Tin tức rồi kiểm tra lại cả ba mục. Lịch sử Tin tức phản ánh thao tác xóa, các cuộc BCTC và Quant của tài khoản vẫn mở được.
