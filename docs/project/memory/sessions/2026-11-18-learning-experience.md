# Khóa học và thư viện tài chính trên /learn

**Bản thiết kế này đã được hoàn tác theo yêu cầu.**

Ngày 18/11/2026. Phạm vi gồm tìm khóa, bắt đầu học, học tiếp, làm bài tự kiểm tra và mở học liệu. Người học có thể dùng một doanh nghiệp giả định để nối ba báo cáo tài chính. Tiêu chí nghiệm thu là tìm được khóa bằng tiếng Việt có hoặc không dấu, làm bài có phản hồi, quay lại đúng bài, đọc PDF và trở về đúng ngữ cảnh ở cả hai kích thước màn hình.

## Đối chiếu sản phẩm

| Nguồn chính thức | Quan sát trên trang công khai | Quyết định cho Northstar |
| --- | --- | --- |
| [Học viện DGO của VNDIRECT](https://dgoacademy.vndirect.com.vn/kien-thuc-giao-dich/) | Chuỗi kiến thức giao dịch nêu đối tượng, kết quả học và có nút bắt đầu. | Đặt khóa nhập môn, ba câu hỏi người học sẽ trả lời và thời lượng ngay trên trang đầu. Mỗi bài nêu một kỹ năng có thể tự kiểm tra. |
| [Zerodha Varsity](https://zerodha.com/varsity/modules/) | Mỗi mô-đun có chủ đề, mô tả ngắn, số chương và đường vào nội dung đọc hoặc video nếu có. | Cho xem chủ đề, trình độ, số bài và thời lượng trước khi mở khóa. Khóa nhập môn có giáo trình ngay trong ứng dụng và sổ tay PDF để đọc riêng. |
| [Investor.gov của SEC](https://www.investor.gov/introduction-investing) | Nội dung nhập môn dẫn tới các câu hỏi đầu tư, công cụ tính toán và bài trắc nghiệm. | Kết thúc mỗi tình huống bằng một phép tính hoặc câu hỏi diễn giải, kèm lời giải. Giữ đường sang BCTC Lab để đối chiếu với doanh nghiệp thật. |

Các quan sát dựa trên trang công khai. Phần áp dụng là quyết định thiết kế của dự án. Bài đọc, số liệu An Minh, câu hỏi và sổ tay do Northstar biên soạn cho ứng dụng.

## Luồng đã triển khai

- Danh mục có tìm kiếm không dấu, lọc chủ đề, trình độ, sắp xếp và xem riêng khóa đã lưu.
- Trang đầu ưu tiên bài mở gần nhất; tiến độ và vị trí bài được lưu theo phiên trên trình duyệt. Liên kết đến một bài cụ thể được ưu tiên khi mở từ trang khác.
- Khóa “Lần đầu đọc báo cáo tài chính” gồm ba bài đọc, mỗi bài khoảng năm phút. Người học luyện biên lợi nhuận gộp, phương trình kế toán và dòng tiền hoạt động. Sổ tay ba trang dùng cùng dữ liệu, mở được từ khóa học và trong thư viện.
- Bản mobile có bộ chọn khu vực học tập, mục lục bài học và bộ lọc chủ đề tài liệu. Trở lại từ PDF giữ nguyên bài/tab hoặc bộ lọc đã chọn.

## Kiểm chứng

Trên Chromium tại localhost:8000, thử desktop 1440 px và mobile 390/320 px, gồm giao diện sáng và tối. Tìm và lưu khóa, lọc, trả lời đúng/sai, đánh dấu hoàn thành, đổi bài, tải lại rồi học tiếp, mở PDF từ khóa học và thư viện. Đối chiếu SHA-256 của PDF nhận được trong reader với tệp ba trang trong dự án. Danh mục và PDF được phục vụ bởi ứng dụng local; dùng phiên và kệ sách giả lập để tránh ghi vào tài khoản thật. Video ngoài ứng dụng chỉ kiểm tra đường mở bài và khung nhúng.

[Ảnh danh mục](../../../../output/qa/learn-workspace/catalog-1440.png) · [Ảnh bài học trên điện thoại](../../../../output/qa/learn-workspace/lesson-390.png) · [Ảnh thư viện](../../../../output/qa/learn-workspace/library-390.png) · [Log Chromium](../../../../output/qa/learn-workspace/browser.log) · [Frontend unit](../../../../output/qa/learn-workspace/unit.log)
