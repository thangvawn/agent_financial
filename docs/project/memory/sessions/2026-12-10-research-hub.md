# Research Hub trong Learn Hub

Phase 1 có API riêng theo tài khoản, migration 028, worker dịch bằng OpenAI và Rosettex 1.0.10 chạy trong container tắt mạng. Luồng `/learn?tab=research` đã chạy local với một PDF upload và một arXiv có LaTeX. Tài liệu gốc, PDF đã dịch và bản nháp trước lỗi lưu trong DB dùng chung của API/worker.

Bản dịch PDF 4 trang có cảnh báo dàn trang dự phòng. Bản dịch từ TeX có 3 trang. Đã kiểm tra nội dung Việt và một số ký hiệu, số và trích dẫn, tải xuống, truy cập khác tài khoản, reload và xóa. Phạm vi xác nhận là máy local. Liên kết bài học, bookmark nghiên cứu và trợ lý hỏi đáp paper là mục tiêu giai đoạn sau.

[Thiết kế, hướng dẫn local và các giới hạn](../../../../integrations/research-hub/README.md) · [Lượt trình duyệt](../../../../output/qa/research-hub-phase1/verified.json) · [Kết quả kiểm tra PDF](../../../../output/qa/research-hub-phase1/pdf-checks.json).

## Khóa cá nhân trong Research Hub

Migration 029 thêm khóa riêng theo tài khoản và nhà cung cấp. Người dùng lưu, thay hoặc xóa khóa ngay trong Research Hub và chọn OpenAI, Gemini hoặc Anthropic khi dịch. Worker tra khóa cho từng lần gọi. Các lần xác minh provider trong bản cập nhật này dùng transport kiểm thử; các bản PDF trong hồ sơ Phase 1 được tạo ở lần kiểm chứng trước. [Kiểm thử tự phục vụ trên trình duyệt](../../../../output/qa/research-personal-keys/verified.json).

## Đổi mặc định sang gateway local, 10/12

Research Hub, Trading Office và bước tạo quy tắc từ báo cáo Office dùng gateway máy chủ `http://127.0.0.1:11500/v1` khi tài khoản chưa kích hoạt khóa riêng. Lưu khóa và kích hoạt là hai thao tác độc lập. Migration 030 giữ lựa chọn theo tài khoản và quyền tạm thời cho graph Office. Token relay nằm ngoài repo; worker Office chỉ nhận quyền gọi lại backend cho phiên của mình.

Kiểm chứng native trên DB thử: gateway trả 10 model, paper TeX 29 đoạn thành PDF tiếng Việt 3 trang, phiên FPT.VN hoàn tất với 46 sự kiện/4 báo cáo, một trích đoạn Office tạo được giả thuyết và backtest ngoài mẫu trên FPT. Trình duyệt đã chọn model, mở nghiên cứu đã lưu và thử bật/tắt khóa giữa hai tài khoản. Cổng 8000 dùng DB local của dự án; cổng 19865 là môi trường nghiệm thu riêng. [Hồ sơ chạy thật](../../../../output/qa/local-ai-routing/live.json) · [Chọn model](../../../../output/qa/local-ai-routing/office-models.png) · [Thử lựa chọn dịch vụ](../../../../output/qa/local-ai-routing/keys/verified.json).

Chatbot Quant Copilot dùng lại `OPENAI_API_KEY` của backend cho cả API trực tiếp và các lượt chat đã lưu (gồm streaming). Thay đổi lựa chọn provider trong Research Hub chỉ tác động đến dịch paper, các phiên phân tích Trading Office và bước diễn giải giả thuyết AutoQuant.

## Tin doanh nghiệp Việt Nam trong Trading Office

Phiên local `5b833a772ecaa401b2251e03` phân tích FPT.VN ngày 10/12 với Market, News và Sentiment ở độ sâu 2. Cả News và Sentiment đã lấy hai bài CafeF ngày 04/12 từ kho công khai, kèm liên kết đến bài gốc. StockTwits không khả dụng và mẫu Hacker News trống. Báo cáo Sentiment có phạm vi `press_only`, không sinh điểm tâm lý và giữ quyết định ở `REVIEW`. Chromium mở lại được phiên và cả hai bài nguồn. Với HPG.VN cùng kỳ, kho tin trống và Yahoo thiếu bài, công cụ lấy được 20 tiêu đề từ Google News RSS tiếng Việt. [Phiên FPT](../../../../output/qa/office-vn-news/live.json) · [Ảnh trình đọc](../../../../output/qa/office-vn-news/reader.png) · [Truy vấn HPG](../../../../output/qa/office-vn-news/rss.json).

## Thảo luận doanh nghiệp Việt Nam trong Trading Office

Phiên FPT.VN `963f7b66de4eece1aedbdc3d` ngày 10/12/2026 chỉ ghi `HTTPError` cho StockTwits. Lần truy vấn mới trả HTTP 404 kèm `Symbol not found`. Trong phiên `804801b5961a1240e077373f`, nguồn F247 cấp hai phản hồi đủ tác giả và ngày đăng, trong khi mẫu Hacker News trống. Báo cáo Sentiment đã được chấp nhận và có thể mở từng bình luận trong trình đọc. Office tra tối đa ba chủ đề chuyên về mã từ trang thẻ công khai trên F247 và không sử dụng luồng tìm kiếm có đăng nhập. [Phiên kiểm chứng](../../../../output/qa/office-vn-sentiment/live.json) · [Thông báo nguồn trên giao diện](../../../../output/qa/office-vn-sentiment/reader.png).

## Chat Quant và quy tắc giao cắt

Đã tái hiện lỗi câu “mua vào khi ema 20 cắt lên ema 50 và bán khi ema 50 cắt xuống ema 200” rơi vào chế độ phân tích. API chat dùng khóa OpenAI trong môi trường máy chủ. Quanta biên dịch hai vế giao cắt độc lập thành chiến lược long-only có ba đường EMA, tỷ trọng mặc định 30% khi người học chưa nêu tỷ trọng. Cả API trực tiếp và hội thoại lưu đều trả được mã. Với câu hỏi về tín hiệu hiện tại, snapshot có EMA của nến hiện tại và nến trước. Khi cắt gọn về 260 nến, web gửi giá trị khởi tạo tính từ phần lịch sử biểu đồ đứng trước cửa sổ; trên Replay chỉ dùng dữ liệu đến con trỏ.

Chromium trên cổng 19865 gửi quy tắc FPT, áp dụng mã, thấy ba đường EMA cùng kết quả bảy giao dịch đóng trong backtest, rồi mở lại hội thoại sau khi tải lại trang. Đã thử câu hỏi riêng về giao cắt gần nhất ở giao diện di động. [Kết quả kiểm chứng](../../../../output/qa/quant-chat-rules/verified.json) · [Ảnh biểu đồ và chiến lược](../../../../output/qa/quant-chat-rules/paper.png).
