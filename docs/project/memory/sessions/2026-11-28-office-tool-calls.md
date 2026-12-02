# Khôi phục đường gọi công cụ Office

Ngày 28/11/2026. Đối chiếu phiên BTC-USD 27/11 với kết quả gọi qua LangGraph ToolNode của image trading-office local. Truy vấn tin 21–25/11 từng thiếu dữ liệu từ Yahoo. Chuỗi Yahoo → Google News RSS đã trả về 20 tiêu đề có nguồn và ngày hợp lệ. Cả 20 tiêu đề trong mẫu kiểm chứng ghi ngày 25/11. Đã thử riêng thiếu end_date và sai định dạng start_date, nhận ToolMessage lỗi gắn đúng ID, kèm trường cần sửa. Nhãn lỗi thực thi ở danh sách agent và trong Chat → Hoạt động đã được kiểm chứng bằng Chromium với dữ liệu dựng. [Đối chiếu ToolNode](../../../../output/qa/office-tool-recovery/graph.json) · [Kết quả giao diện](../../../../output/qa/office-tool-recovery/display.json)

Trong lượt kiểm tra này, Nitter không trả bài có tác giả và thời điểm. Reddit RSS gộp trả 404; thử theo cộng đồng có phản hồi 404 hoặc 429. Cấu hình local thiếu khóa X/Reddit nên đường có xác thực chỉ được kiểm thử với phản hồi mô phỏng. [Cấu hình](../../../../integrations/trading-office/README.md) · [6 ca công cụ trên wheel](../../../../output/qa/isolated-tests/20261128T031110Z-b7fa3590/report.json)

Giữ nguyên bản ghi và báo cáo cũ. Kiểm chứng bằng các lệnh gọi công cụ độc lập, không tạo phiên phân tích bằng LLM.
