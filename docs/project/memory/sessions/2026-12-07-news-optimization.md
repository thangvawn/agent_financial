# Dòng tin và trình đọc News trên localhost

Đã tối ưu luồng chọn tin, tìm kiếm và đọc bài trên [trang Tin tức local](http://127.0.0.1:19640/news). Dòng tin tải ngay khi vào trang hoặc đổi bộ lọc. Ô tìm kiếm chờ 250 ms trong lúc gõ và gửi ngay khi nhấn Enter. Phần tin nổi bật toàn cầu có thể mở riêng để xem theo ngày, tuần hoặc tháng. Trên mobile, bộ lọc danh mục cuộn ngang, chi tiết chỉ tải lúc mở bài. Bấm lại góc nhìn đang chọn giữ nguyên bài; nhập truy vấn mới quay về danh sách kết quả. Trong cùng lần mở trang, tối đa 20 bài được giữ trong bộ nhớ một phút và kiểm tra phiên bản nguồn khi dùng lại.

Trong Chromium, trung vị 5 lượt trên mỗi kích thước trước/sau:

- Desktop 1440 × 900, từ khi phần News gắn vào DOM đến tiêu đề đầu trong dòng tin: 429 → 91 ms. Tính từ mở URL: 1.368 → 791 ms.
- Mobile 390 × 844, cùng hai phép đo: 412 → 91 ms và 1.101 → 872 ms. Mép trên bài đầu chuyển từ y=1.030 xuống y=625 tính từ đỉnh tài liệu. Request chi tiết lúc mở trang giảm từ 1 xuống 0.
- Đọc A → B → A trong một phút: lần trở lại A giảm từ 1 request chi tiết xuống 0. Gõ nhanh FPT gửi một yêu cầu tìm kiếm. Đã thao tác mở tin nổi bật tuần, mở bài liên quan, thử bộ lọc thời gian, xem thông báo rỗng và tải từ 24 lên 48 tin. Không ghi nhận lỗi JavaScript trong các lượt đo.

Backend gom các ứng viên trùng từ khóa theo cửa sổ thời gian và đếm chủ đề trong một lượt quét mỗi bài. So sánh độc lập trên cùng snapshot QA gồm 5.973 bài: trung vị trang đầu 24 tin Việt Nam giảm 141 → 72 ms, tổng hợp 259 → 108 ms, vĩ mô toàn cầu 34 → 21 ms. Đối chiếu 58 trang của 5 bộ lọc cho cùng nội dung, thứ tự, cụm và chỉ báo sau khi loại các trường sinh mới theo từng phản hồi. Đo trình duyệt trên dịch vụ local có cập nhật dữ liệu nền như khi dùng thật, còn đo service dùng snapshot cố định. Các số đo này không đại diện cho độ trễ VPS hoặc mọi nguồn RSS.

[Bảng số đo](../../../../output/qa/news-optimization-20261207/summary.json) · [Thao tác nghiệm thu](../../../../output/qa/news-optimization-20261207/journey.json) · [Ảnh mobile sau sửa](../../../../output/qa/news-optimization-20261207/after-390.png). Phạm vi bàn giao là local.
