# Công thức và Markdown trong khung chat nhỏ

Đã cập nhật trình hiển thị dùng chung cho trợ lý Learn, BCTC, Tin tức, Market và Quant. Markdown tạo cấu trúc tiêu đề, đoạn, danh sách, bảng và khối mã. KaTeX hiển thị phân số, lũy thừa và chỉ số trong dòng hoặc trên dòng riêng. CSS và font đi kèm bundle frontend. Thay đổi áp dụng khi mở lại tin đã lưu và khi nhận từng phần của tin mới. Nội dung gốc vẫn được lưu để có thể đọc lại.

Đã mở [Learn Hub local](http://127.0.0.1:19640/learn?course=bctc-301) trong Chromium với tài khoản QA. Trước khi sửa, hỏi về ROE nhận được phân số LaTeX và bảng Markdown. Sau khi build, mở lại chính cuộc trò chuyện này thấy phân số có tử và mẫu, hai dòng của bảng hiện 12% và 13,3%. Hỏi tiếp về giá trị hiện tại của dòng tiền 2 triệu đồng, quan sát phân số và số mũ khi OpenAI đang trả lời rồi tải lại trang. Không ghi nhận lỗi JavaScript. Khung 390 px không tràn ngang; một công thức dài trong ca đối chứng có thể cuộn riêng trong khung.

- [Ảnh chat ROE trên điện thoại](../../../../output/qa/chat-document-20261207/mobile-history.png)
- [Công thức PV trong câu trả lời mới](../../../../output/qa/chat-document-20261207/live-formula.png)
- [Số liệu quan sát trong Chromium](../../../../output/qa/chat-document-20261207/browser.json)
- [Ca kiểm tra giá USD, khối mã và công thức dài](../../../../output/qa/chat-document-20261207/format-cases.json)

Build, ESLint và kiểm tra cú pháp CSS đạt. Phạm vi bàn giao là local. Phần hiển thị hỗ trợ cú pháp toán của KaTeX; công thức sai cú pháp được giữ dưới dạng văn bản để người đọc nhận biết.
