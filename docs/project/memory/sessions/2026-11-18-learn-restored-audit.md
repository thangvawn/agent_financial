# Learn Hub sau khi khôi phục và dùng thử

Ngày 18/11/2026. Đã khôi phục giao diện và nội dung trước lần thiết kế lại Learn. Đã build lại và xác nhận trang thực tế có 10 khóa cùng các tab cũ. Bản sửa ghi chú bài học có trước lần thiết kế lại vẫn còn trong workspace.

## Phạm vi trải nghiệm

Dùng Chromium với một tài khoản QA riêng trên localhost:8000, desktop 1440×900 và viewport mobile 390×844. Đọc danh mục, mở khóa BCTC, chuyển bài, đánh dấu hoàn thành, quay lại khóa, dùng bàn phím để lưu khóa, tìm sách, mở reader và lọc nghiên cứu. Trình duyệt dùng frontend, xác thực, danh mục, kệ sách và trạng thái nguồn thật của bản local. Đã đăng xuất tài khoản QA. Quan sát về video chỉ xác nhận nội dung khung nhúng, chưa xác nhận phát hết bài. Số PDF truy cập được phản ánh thời điểm kiểm tra.

## Những vấn đề cần xử lý theo thứ tự

| Ưu tiên | Thao tác và kết quả quan sát | Thay đổi đề xuất và cách nghiệm thu |
| --- | --- | --- |
| 1 · Khả năng đọc | Vào Sách & Tài liệu với bộ lọc mặc định PDF toàn văn. Có 4 thẻ sách nhưng sau khi kiểm tra 8/8 nguồn, số PDF đọc được là 0. Mở Nhà Đầu Tư Thông Minh thấy “Không còn tại nguồn”; ba thẻ còn lại báo tạm chưa kết nối. | Xác minh và sửa nguồn sử dụng được. Ưu tiên bản mở được; khi thiếu, cho thấy trạng thái cùng hành động chuyển định dạng hoặc đọc tại nguồn có sẵn. Nghiệm thu bằng cách mở PDF từ đầu đến khi reader hiển thị tệp thật. |
| 1 · Nội dung khóa BCTC | Hai bài có mục tiêu khác nhau, bài 1 “Giải mã Bảng CĐKT, KQKD & Lưu chuyển tiền tệ” (45 phút) và bài 4 “Nhận diện dấu hiệu bóp méo & Bút toán ảo” (25 phút), được gán cùng một URL video. Khung nhúng của bài 1 hiển thị video của Accounting Stuff với tiêu đề nhắc tới 8 phút. | Kiểm tra từng bài với nguồn, ngôn ngữ, thời lượng video và học liệu đi kèm. Nếu dùng chung video, chỉ rõ đoạn nào áp dụng cho từng bài và phân biệt thời gian tự học với thời lượng video. |
| 1 · Mục lục mobile | Bấm Mục lục hai lần trong khóa BCTC. Desktop lần lượt hiển thị 4, 0, 4 bài. Mobile hiển thị 0, 0, 0 bài. | Cho mở danh sách bài bằng một lần chạm, chọn trực tiếp bài 3 và trở về nội dung bài. |
| 2 · Học tiếp | Đánh dấu hoàn thành bài 1, chuyển bài 2, quay về danh mục. Thẻ ghi 25% hoàn thành. Mở lại khóa vẫn về bài 1, cả trên desktop và mobile. | Nhớ bài đang học. Nghiệm thu bằng việc mở lại đúng bài 2, đồng thời giữ tiến độ và cho phép vào bài khác từ liên kết trực tiếp. |
| 2 · Tìm và giữ ngữ cảnh trong thư viện | Với 120 bài nghiên cứu, chọn trạng thái sách “Đã kiểm tra · đọc được” làm danh sách còn 0. Khi tìm một nhan đề ở “Tất cả định dạng”, mở reader rồi quay lại, ô tìm kiếm bị xóa và định dạng trở về PDF. Trên mobile, mép trên thẻ sách đầu ở y≈1029 trong viewport cao 844 px. | Chỉ hiện bộ lọc áp dụng cho loại tài liệu đang xem. Gộp kiểm tra nguồn trong tùy chọn phụ. Giữ kết quả tìm kiếm khi trở về. |
| 2 · Tìm và lưu khóa | Gõ “bao cao tai chinh” được 0 kết quả, gõ có dấu được 1 khóa. Sắp theo thời lượng cho 51, 45, 42 phút trước khóa 2,5 giờ. Nhấn Enter trên nút lưu mở trình học; quay lại, nút vẫn là “Lưu khóa học”. | Chuẩn hóa dấu tiếng Việt và đơn vị thời lượng. Tách hành động mở và lưu thành hai nút độc lập mà người dùng bàn phím có thể dùng. |

Đề xuất giữ bố cục danh mục để làm mốc đối chiếu. Đợt tiếp theo nên xử lý các luồng có điểm kết thúc quan sát được: mở được tài liệu, chọn đúng bài trên điện thoại và quay lại đúng bài dở. Các thay đổi trên bảng mới là đề xuất.

[Bằng chứng thao tác](../../../../output/qa/learn-restored-audit/results.json) · [Trạng thái nguồn](../../../../output/qa/learn-restored-audit/media.json) · [Dữ liệu bốn bài BCTC từ API](../../../../output/qa/learn-restored-audit/bctc-catalog.json) · [Trình phát và thời lượng](../../../../output/qa/learn-restored-audit/video-1440.png) · [Mục lục mobile sau hai lần chạm](../../../../output/qa/learn-restored-audit/toc-after-two-taps-390.png) · [Thư viện mobile](../../../../output/qa/learn-restored-audit/library-390.png) · [202 kiểm thử frontend](../../../../output/qa/learn-restored-audit/unit.log)
