# Review logic bot và Learn Hub · 07/12/2026

Báo cáo này ghi kết quả trước khi sửa. Xem [bản sửa và kết quả dùng thử trên local](../project/memory/sessions/2026-12-07-bots-learnhub-fixes.md).

Đội gồm ba reviewer độc lập và một người tổng hợp. Phạm vi gồm năm bot chuyên môn (BCTC, Tin tức, Quant, Market, Learn), trợ lý video, luồng Office chuyển nhận định sang AutoQuant, checkpoint, tiến độ học, thư viện và ghi chú A4. Sáu phát hiện P1 ảnh hưởng trực tiếp đến kết quả đánh giá, dữ liệu học viên hoặc độ tin cậy của kết quả. Chín phát hiện P2 ảnh hưởng một tác vụ hoặc điều kiện cụ thể. Đây là đánh giá mã local với SQLite QA, Chromium và phản hồi mô hình giả lập khi cần.

## 1. P1 · Khóa học · Chỉ cần chọn đáp án đầu để đạt điểm tối đa

Gọi checkpoint một lần cho từng bài trong 10 khóa. Chọn phương án đầu được 100 điểm ở 42/42 lượt, với 18 nội dung câu hỏi khác nhau. Người học có thể hoàn tất cả bộ mà không đọc câu hỏi.

**Nghiệm thu sau sửa.** Hoán vị lựa chọn lúc tạo checkpoint, giữ nguyên thứ tự của checkpoint đã cấp và chấm theo ID đáp án. Thử các lần tạo độc lập và nút tải lại. [checkpoint_service.py, dòng 106](../../src/risk_dashboard/modules/learning/application/checkpoint_service.py#L106)

## 2. P1 · Khóa học · Tiến độ lộ trình tăng lên 250%

Tài khoản QA có lộ trình 4 bài. Xác nhận 10 checkpoint ở ngoài lộ trình khiến API home trả 10 bài hoàn thành và 250%, trong khi cả 4 bài trong danh sách vẫn chưa hoàn thành.

**Nghiệm thu sau sửa.** Đếm tập ID bài đã hoàn thành thuộc lộ trình. Với ca trên phải trả 0/4; sau khi làm xong một bài trong lộ trình phải trả 1/4. [policies.py, dòng 35](../../src/risk_dashboard/modules/learning/domain/policies.py#L35)

## 3. P1 · Thư viện · Ghi chú A4 biến mất khỏi màn đọc sau đăng nhập lại

Trong Chromium, lưu ghi chú ở Lombard Street rồi mở lại cùng phiên vẫn thấy chữ. Đăng xuất và đăng nhập đúng tài khoản trên cùng trình duyệt, cùng sách: ô ghi chú trống. Nội dung cũ còn ở khóa lưu theo phiên trước.

**Nghiệm thu sau sửa.** Lưu theo tài khoản và ID tài liệu ổn định. Thử lại bằng hai phiên của cùng tài khoản và một tài khoản khác; chỉ di trú dữ liệu khi xác định được chủ sở hữu. [bookReaderModel.js, dòng 5](../../frontend/src/features/learn-hub/pages/bookReaderModel.js#L5)

## 4. P1 · Bot chuyên môn · Market kết luận danh mục có 100% tiền mặt khi thiếu giá

Trong ca dự phòng, danh mục có tiền mặt 100 và giữ FPT chưa định giá. Tổng tài sản chưa xác định nhưng bot trả tỷ trọng tiền mặt 100,0% và gắn cờ diversified.

**Nghiệm thu sau sửa.** Khi chưa biết tổng tài sản, trả tỷ trọng và mức tập trung ở trạng thái chưa xác định. Vẫn hiển thị tiền mặt và mã thiếu giá. [specialist_context.py, dòng 33](../../src/risk_dashboard/modules/agentic_core/application/specialist_context.py#L33)

## 5. P1 · Bot chuyên môn · Câu trả lời đứt giữa chừng được lưu như đã hoàn tất

Giả lập nguồn ngắt sau cụm “Doanh thu là ” trong chat BCTC. API vẫn phát done, tăng revision lên 1 và lưu “Doanh thu là” vào lịch sử. BCTC, Tin tức, Market và Learn dùng chung nhánh streaming này.

**Nghiệm thu sau sửa.** Chỉ xác nhận hoàn tất khi nhận tín hiệu kết thúc hợp lệ. Lượt bị ngắt cần có trạng thái riêng và cho thử lại mà không nhân đôi lịch sử. [specialist_prompts.py, dòng 193](../../src/risk_dashboard/modules/agentic_core/application/specialist_prompts.py#L193)

## 6. P1 · Office và AutoQuant · Quy tắc đảo chiều mua và thoát vẫn được chấp nhận

Qua API tạo giả thuyết với intent=interpret, báo cáo ghi mua khi EMA 9 cắt lên EMA 21, thoát khi cắt xuống. Khi giả lập mô hình trả hai chiều ngược lại, API trả HTTP 200 và status=ready; mã thực thi cũng mua khi cắt xuống. Bộ kiểm tra hiện gộp toán tử của cả hai vế.

**Nghiệm thu sau sửa.** Đối chiếu từng vế vào/thoát cùng toán hạng, chiều cắt, ngưỡng và tỷ trọng với trích đoạn. Bản cố tình hoán đổi trong ca này phải bị chặn trước khi có thể chạy AutoQuant. [office_rule_spec.py, dòng 80](../../src/risk_dashboard/modules/pro_lab/autoquant/office_rule_spec.py#L80)

## 7. P2 · Bot chuyên môn · Gia sư Learn được cung cấp sai số khóa và bài

Trên cùng bản sao DB, catalog trả 10 khóa/42 bài. Khi người dùng mở bctc-l1, bộ dựng ngữ cảnh cho gia sư trả 8 khóa/22 bài. Đây là số liệu cấp cho mô hình; chưa kiểm tra câu chữ của mô hình live.

**Nghiệm thu sau sửa.** Dùng cùng danh mục đã hợp nhất cho màn bài học và gia sư. Đối chiếu kết quả trên danh sách khóa và khi đang mở một bài. [learn_grounding.py, dòng 155](../../src/risk_dashboard/modules/agentic_core/application/learn_grounding.py#L155)

## 8. P2 · Bot chuyên môn · BCTC thiếu số liệu của ô người dùng đang hỏi

Màn workbook có 20 quý; ô tổng tài sản VCB Q4/2021 hiển thị 1.414.765.480.000.000 đồng. Bot lấy 12 quý gần nhất nên ngữ cảnh chỉ giữ tên kỳ đã chọn, thiếu giá trị của ô.

**Nghiệm thu sau sửa.** Đưa ô được chọn, kỳ, đơn vị và nguồn vào dữ liệu gửi cho bot trước khi giới hạn độ dài lịch sử. [specialist_reply.py, dòng 55](../../src/risk_dashboard/modules/agentic_core/application/specialist_reply.py#L55)

## 9. P2 · Bot chuyên môn · Quant trả mã chiến lược cho câu hỏi về RSI

Với 20 nến, action_type=analyze và câu “RSI(14) hiện tại bằng bao nhiêu?”, nhánh dự phòng trả mode=strategy và mã DSL, thiếu giá trị RSI.

**Nghiệm thu sau sửa.** Ưu tiên tác vụ người dùng đã chọn. Kiểm tra riêng câu hỏi đọc chỉ báo và yêu cầu tạo chiến lược có cùng từ RSI. [quant_copilot_service.py, dòng 64](../../src/risk_dashboard/modules/agentic_core/application/quant_copilot_service.py#L64)

## 10. P2 · Bot chuyên môn · Tin tức bỏ từ khóa mã cổ phiếu viết thường

Trong bước tách từ khóa tin tức, “Tin mới về FPT” trả FPT còn “Tin mới về fpt” trả danh sách rỗng. Nhánh tìm theo mã bị bỏ qua ở câu thứ hai.

**Nghiệm thu sau sửa.** Chuẩn hóa mã theo danh mục, giữ bộ lọc từ thông dụng. Hai cách viết phải tìm được cùng mã. [news_grounding.py, dòng 26](../../src/risk_dashboard/modules/agentic_core/application/news_grounding.py#L26)

## 11. P2 · Khóa học · Bài không tồn tại vẫn nhận câu hỏi của bài khác

Gửi mã absent-from-catalog-qa qua API checkpoint. Thay vì báo thiếu bài, API trả HTTP 200 và câu hỏi thuộc behavioral-finance-101.

**Nghiệm thu sau sửa.** Trả 404 cho bài không tồn tại và trạng thái riêng cho bài đang thiếu câu hỏi. Luôn kiểm tra ID bài trong phản hồi. [checkpoint_service.py, dòng 74](../../src/risk_dashboard/modules/learning/application/checkpoint_service.py#L74)

## 12. P2 · Bot video · Bot gắn mốc video cho văn bản giáo trình

Yêu cầu tóm tắt bctc-l1 khi chưa có phụ đề. Nguồn là lesson_body nhưng bot ghi “Theo đoạn video liên quan”, grounded=true và trích 00:00, 04:14. Các mốc được tính từ thời lượng ước lượng.

**Nghiệm thu sau sửa.** Ghi rõ nguồn giáo trình. Chỉ cấp liên kết tới mốc thời gian khi có văn bản kèm mốc thực. [video_agent_service.py, dòng 292](../../src/risk_dashboard/modules/learning/application/video_agent_service.py#L292)

## 13. P2 · Bot video · Một từ trùng đủ để bot xác nhận câu trả lời có căn cứ

Hỏi chi phí bay lên Mặt Trăng trên bản chép lời về bảng cân đối và dòng tiền. API trả grounded=true và trích hai câu kế toán.

**Nghiệm thu sau sửa.** Thử trường hợp có từ trùng nhưng chủ đề khác. API phải trả ngoài phạm vi và bỏ trích dẫn nếu tài liệu không trả lời được. [video_agent_service.py, dòng 516](../../src/risk_dashboard/modules/learning/application/video_agent_service.py#L516)

## 14. P2 · Thư viện · Trợ lý trang và bản xuất NotebookLM coi thông tin thư mục là nội dung sách

Với bản ghi HTML Lombard Street, yêu cầu tóm tắt trang 10 trả “Tóm tắt trích xuất trang 1-1”, gồm tên sách, tác giả và URL. Bản xuất Markdown cũng ghi đã tách 1 trang.

**Nghiệm thu sau sửa.** Theo dõi riêng trạng thái trích xuất văn bản. Chỉ cho tóm tắt theo trang hoặc xuất nội dung đã lập chỉ mục khi có văn bản thật. [library_notebook.py, dòng 126](../../src/risk_dashboard/modules/learning/infrastructure/library_notebook.py#L126)

## 15. P2 · Thư viện · Hỏi trang 451 của PDF lại nhận trang 450

Tải tệp PDF thử nghiệm 451 trang. Kệ sách nhận đủ 451. API trích đoạn trang 451 trả HTTP 200 với start_page=450, end_page=450, total_pages=450.

**Nghiệm thu sau sửa.** Giữ số trang thật độc lập với giới hạn lập chỉ mục. Trả đúng trang yêu cầu hoặc thông báo trang chưa được xử lý. [library_notebook.py, dòng 160](../../src/risk_dashboard/modules/learning/infrastructure/library_notebook.py#L160)

## Bằng chứng và giới hạn

- [Nhật ký các ca kiểm tra đích danh](../../output/qa/bots-learnhub-review-20261207/evidence.txt) ghi kết quả theo từng nhóm. Một ca xác nhận được lỗi có thể trả kết quả pytest `passed` vì ca đó chủ động kiểm tra hành vi lỗi.
- 16 test có sẵn của Trading Office và Quanta đều đạt, gồm cầu nối, lựa chọn nhà cung cấp và vòng đời nghiên cứu/giao dịch giấy. Ca riêng về đảo chiều quy tắc kiểm tra thêm điều các test đó chưa bắt.
- Ca ghi chú dùng cùng trình duyệt và tài khoản QA qua hai lần đăng nhập, trên bản local ở cổng 19640. Các ca còn lại dùng API local, bộ dựng ngữ cảnh hoặc hàm xử lý của ứng dụng. Chưa đánh giá tần suất sự cố với nhà cung cấp LLM thật, chất lượng mọi câu trả lời, hay toàn bộ vòng đời của các bot trên VPS.
