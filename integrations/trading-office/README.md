# Trading Office trong Northstar

Trong Simulation Lab, nhóm **Phân tích** có bốn subtab dùng chung phiên làm việc. **Văn phòng 3D** hiển thị cảnh Three.js, camera và thanh phát lại. **Chat** hiển thị hội thoại giữa các agent và báo cáo cuối. **Luồng phân tích** hiển thị đội ngũ và tiến trình. **Phiên đã lưu** dùng để tìm phiên, đọc và tải báo cáo. Thanh công cụ có nút tạo hoặc dừng phân tích. Có thể đổi subtab ở chế độ toàn màn hình. [Văn phòng 3D](http://localhost:8000/simulation-lab?mode=office) · [Chat phân tích](http://localhost:8000/simulation-lab?mode=office-chat) · [Luồng phân tích](http://localhost:8000/simulation-lab?mode=office-workflow) · [Phiên đã lưu](http://localhost:8000/simulation-lab?mode=office-reports)

## Chạy local trực tiếp

Khi chạy Northstar bằng Uvicorn trên macOS, cài engine một lần bằng `make install-office` (Python 3.12), sau đó chạy `make dev-office` ở một terminal riêng. Giữ tiến trình này chạy cùng backend. Worker đọc cấu hình nhà cung cấp từ môi trường hoặc `.env`, lưu phiên theo tài khoản ở `.local-dev/trading-office/sessions` và lắng nghe trên socket `.local-dev/trading-office/engine.sock`. Mở Simulation Lab → Phân tích AI → Văn phòng 3D.

Để dùng đường dẫn khác, đặt `NORTHSTAR_OFFICE_SOCKET` thành cùng một đường dẫn tuyệt đối cho cả backend và worker, trong thư mục riêng mà người chạy sở hữu. Trên Linux chạy trực tiếp với `make dev-office`, đặt biến này cho backend thành đường dẫn socket local ở trên. Docker và supervisor trên VPS mặc định dùng `/run/northstar-office/engine.sock`.

## Hội thoại trên web

Trong **Chat**, nhập mã tài sản rồi bấm **Phân tích** để chọn model và bắt đầu phiên. Bấm **Chọn phiên** để mở lại một hội thoại. Các lượt tranh luận và báo cáo hiển thị thành tin nhắn có người gửi. **Hoạt động** hiển thị chi tiết các bước chạy và công cụ theo thời gian.

Khi phiên có `final_trade_decision`, **Báo cáo cuối** xuất hiện trong hội thoại. Có thể đọc nội dung ngay tại đó, mở trình đọc hoặc tải tệp Markdown. Liên kết Console cũ cũng mở màn Chat.

## Runtime

Docker Compose chạy `trading-office` với một worker Uvicorn. Dịch vụ nhận yêu cầu qua Unix socket trong volume `office-socket`; chỉ backend Northstar chuyển tiếp các thao tác phân tích theo tài khoản đã xác thực. Bản ghi, nhật ký, checkpoint và bộ nhớ của mỗi tài khoản có thư mục riêng trong volume `office-sessions`. Giữ volume này khi cập nhật container và đưa nó vào bản sao lưu nếu cần giữ các phiên mới.

Trong **Chọn model**, chọn **Nhà cung cấp**, rồi chọn **Mô hình nhanh** và **Mô hình suy luận**. Cả hai chạy qua nhà cung cấp của phiên. Office đọc danh mục chat trực tiếp bằng khóa trên máy chủ và kiểm tra lại hai mã model trước khi tạo phiên.

| Nhà cung cấp | Biến trong cấu hình Docker Compose |
| --- | --- |
| OpenAI | `OPENAI_API_KEY` |
| Google Gemini | `GOOGLE_API_KEY` hoặc `GEMINI_API_KEY` |
| Anthropic Claude | `OFFICE_ANTHROPIC_API_KEY` (khóa API Anthropic trực tiếp dành cho Office) |
| DeepSeek | `DEEPSEEK_API_KEY` |

Với OpenAI, cả hai bộ chọn dùng ba ID `gpt-6-luna`, `gpt-6-sol`, `gpt-6-astra` và các model dòng `gpt-6.2` mà khóa hiện tại truy cập được, loại trừ các biến thể `healthcare`. Mặc định Office ưu tiên `gpt-6-luna`.

Nhà cung cấp thiếu khóa hiển thị **Chưa cấu hình**. Sau khi đổi khóa trong `.env`, cập nhật dịch vụ local bằng `docker compose up -d --no-deps trading-office`. Các mặc định `OPENAI_MODEL`, `OFFICE_QUICK_MODEL` và `OFFICE_DEEP_MODEL` dùng cho OpenAI. Phân tích bắt đầu khi người dùng gửi biểu mẫu.

## Nguồn dữ liệu cho công cụ

Trong cấu hình Office mặc định, `get_news` ưu tiên Yahoo Finance. Nếu mẫu Yahoo thiếu bài cho mã và khoảng ngày yêu cầu, engine dùng Google News RSS. Bài dự phòng phải có tiêu đề khớp mã hoặc tên tài sản, ngày xuất bản UTC trong cửa sổ, nhà xuất bản và liên kết. Kết quả là một mẫu tiêu đề; mỗi lần thành công ghi rõ nguồn trong phản hồi công cụ.

Sentiment mặc định lấy tin theo mã, StockTwits và bình luận Hacker News qua Algolia. Phần Hacker News kiểm tra tác giả, ID bài, nội dung liên quan và ngày UTC trên một trang tối đa 100 kết quả mới nhất; chọn tối đa 15 trích đoạn cho model. Báo cáo có liên kết đến bình luận gốc. Đây là mẫu ý kiến cộng đồng công nghệ. Khi phân tích BTC và đã có nguồn đầu vào dùng được, agent bổ sung chuỗi ngày **Crypto Fear & Greed Index** 0–100 của [Alternative.me](https://alternative.me/crypto/fear-and-greed-index/), kèm nguồn cạnh giá trị trong báo cáo. Mỗi quan sát chỉ nằm trong kỳ đã yêu cầu; các ngày thiếu không được điền thay.

X và Reddit là nguồn tùy chọn. Nếu có `X_BEARER_TOKEN`, Office tự dùng API X recent search; cũng có thể đặt rõ `TRADINGAGENTS_TWITTER_SOURCE=x`, `nitter` hoặc `disabled`. Với Reddit, cấu hình ứng dụng được cấp quyền bằng `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` và `REDDIT_USER_AGENT`. Để chủ động thử RSS khi không có khóa, đặt `OFFICE_ENABLE_REDDIT_RSS=1`. Khi chưa cấu hình hoặc bật hai nguồn này, Office bỏ qua chúng trước khi gọi mạng. `FRED_API_KEY` dành cho công cụ vĩ mô của News. Sau khi đổi biến trong `.env`, cập nhật cấu hình local bằng `docker compose up -d --no-deps trading-office`.

Trong Chat → Hoạt động, phản hồi thiếu nguồn có nhãn chất lượng dữ liệu. Lỗi thực thi được ghi **Lỗi gọi công cụ**. Nếu định dạng hoặc trường bắt buộc do model gửi bị sai, lời đáp công cụ mang trạng thái lỗi và chỉ dẫn để sửa trong lượt sau.

## Nguồn và build

Đã nhập source từ cây làm việc cục bộ của [AgentTrading](https://github.com/thangvawn/AgentTrading), bản phát triển dựa trên TauricResearch/TradingAgents, commit nền `ceb7170af1e72b693ae9653e27f6e0cd25564132` có thay đổi local. [Giấy phép của dự án nguồn](LICENSE) và notices của giao diện đi cùng bản tích hợp. `ui/src/scene`, trình đọc, workflow và timeline lấy từ Office gốc. Có điều chỉnh phần điều hướng, xác thực, đồng bộ sự kiện và kết nối model để chạy cùng Northstar. Chỉ phần Office phân tích được xuất qua bridge.

Bản UI đã build nằm trong `frontend/public/trading-office`. Có thể build lại bằng `npm ci && npm run build` trong `integrations/trading-office/ui`, sau đó build frontend Northstar. Engine Python được đóng gói trong `packages/`; các file Python trong wheel là source. Từ root Northstar, khi cập nhật checkout nguồn, dùng môi trường có setuptools và wheel:

```sh
.venv/bin/python scripts/office/vendor_engine.py ../Agent_Trading/tradingagents
docker compose build trading-office
docker compose up -d trading-office app
```

Công cụ đóng gói áp dụng các module và bản vá trong `provider/` và `data_sources/` cho Office. Không đóng gói thư mục dữ liệu cá nhân hay tệp môi trường. Để nhập một kho phiên cũ theo yêu cầu của chủ tài khoản, dùng `scripts/office/import_recordings.py --source <thư-mục-.office> --email <email-đã-đăng-ký>` từ thư mục dự án. Phiên đã nhập có định danh theo nội dung, nên chạy lại cùng bản ghi không nhân đôi dữ liệu. Lệnh yêu cầu quyền vận hành Docker local.
