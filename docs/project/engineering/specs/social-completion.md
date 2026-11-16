# Hoàn thiện Social — 04/11/2026

Trạng thái: **done / verified theo phạm vi**. Yêu cầu: đọc logic, thiết kế và hoàn thiện
`/dashboard-static/news/social` trong phạm vi tính năng Social đã có.

## Tiêu chí nghiệm thu

- Chủ đề được mở có đúng tập bài, phiên bản và thứ tự từ danh sách đã lọc;
  snapshot thuộc tài khoản, hết hạn có đường tải lại rõ ràng.
- Lưu/bỏ lưu phản ánh đúng trên danh sách và khung đọc; thao tác ở trang sau
  không làm quay về đầu. Đổi tài khoản không giữ dữ liệu/tác vụ của phiên trước.
- Quản lý nguồn và nhập liên kết hiển thị đúng chờ/chạy/thành công/thất bại,
  không báo đã xếp lịch khi không có nguồn bật. Không giả dữ liệu khi collector vắng.
- Desktop dùng bố cục danh sách–khung đọc; mobile có đường quay lại ở cả trạng thái
  tải/lỗi. Bộ lọc, nguồn, trạng thái trống và nội dung dài không tràn màn hình.
- Kiểm chứng API với DB tạm, frontend test/lint/CSS/build và thao tác browser.

## Đầu việc

1. Cố định tập bài/phiên bản của reader theo snapshot danh sách; kiểm tra ownership,
   thời hạn và các trường hợp nguồn bị tắt, chỉ lưu một bài trong nhóm.
2. Hoàn thiện vòng thao tác nguồn, bookmark, import và thông báo công việc nền.
3. Rà soát bố cục, khả năng truy cập, mobile, lỗi và race bằng browser; ghi bằng chứng.

Không mở rộng sang LLM/dịch, nền tảng mới hay độ phủ toàn thị trường.
Không push/publish/deploy. Browser QA và artifact nằm ngoài bản bàn giao.

Nghiệm thu: 33 backend Social, 183 frontend (6 Social chạy lại sau sửa), lint/CSS/build,
18 nhóm Chromium; [bằng chứng và giới hạn](../../memory/sessions/2026-11-04-social-completion.md).
