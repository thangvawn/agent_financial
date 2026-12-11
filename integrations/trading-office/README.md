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

Trading Office, bước diễn giải trích đoạn Office sang AutoQuant và Research Hub dùng chung lựa chọn dịch vụ của tài khoản. Riêng chatbot Quant Copilot dùng `OPENAI_API_KEY` từ môi trường backend. Mặc định là gateway `http://127.0.0.1:11500/v1`, model ưu tiên `gpt-6-luna`. Trong **Chọn model**, Office lấy danh sách model từ chính dịch vụ đang dùng. Có thể dùng hai model khác nhau cho hai vai trò trong một phiên. Trong **Cấu hình dịch vụ AI** người dùng lưu khóa, bấm **Kích hoạt** để chuyển sang OpenAI/Gemini/Anthropic, hoặc bấm **Dùng gateway local** để quay lại. Các phép đo trên nến và backtest vẫn do Quanta tính.

API liên hệ gateway qua địa chỉ `NORTHSTAR_LOCAL_AI_URL` và token dành riêng cho relay (`NORTHSTAR_LOCAL_AI_TOKEN_FILE`, mặc định `~/.config/northstar/local-gateway.token`, quyền 0600). Chỉ cài token này ở API và worker dịch. Mỗi phiên Trading Office nhận một quyền gọi tạm thời giới hạn theo tài khoản, model và thời hạn. Trong DB chỉ lưu mã băm của quyền. Tiến trình graph gọi lại API Northstar qua `NORTHSTAR_OFFICE_MODEL_BRIDGE_URL`, mặc định `http://127.0.0.1:8000/api/v1/public/simulation/office/llm/v1` khi chạy native và `http://app:8000/api/v1/public/simulation/office/llm/v1` trong Compose. Nếu API chạy ở cổng khác, đặt URL này cho tiến trình Office trước khi khởi động.

**Kiểm tra native.** Chạy backend, `make dev-office` và worker Research Hub. Tài khoản đã đăng nhập mở `/simulation-lab?mode=office` và bấm **Chọn model**. Nếu relay trả 401, kiểm tra token của relay trên máy chủ. Nếu giao diện báo thiếu bộ chạy Office, kiểm tra hai tiến trình cùng sử dụng `NORTHSTAR_OFFICE_SOCKET`. Khi chọn model khác nhà cung cấp đang kích hoạt, API từ chối yêu cầu cũ và yêu cầu mở lại hộp chọn.

**Docker Desktop.** Container phải dùng `host.docker.internal` để tới relay trên host. Tệp opt-in `integrations/trading-office/compose.local-ai.yml` cấu hình URL này và mount riêng tệp token chỉ đọc cho backend. Dùng nó sau `docker-compose.yml` và `docker-compose.override.yml`. Kiểm tra tài khoản chạy backend đọc được tệp. Trên Linux, relay chỉ bind địa chỉ loopback thường không thể nhận kết nối từ bridge Docker; chế độ native ở trên dùng được loopback trực tiếp.

[Bằng chứng thực nghiệm native](../../output/qa/local-ai-routing/live.json) · [Ảnh Office](../../output/qa/local-ai-routing/office-models.png) · [Kết quả AutoQuant đã lưu](../../output/qa/local-ai-routing/autoquant-saved.png).

## Nguồn dữ liệu cho công cụ

Với cổ phiếu Việt Nam có hậu tố `.VN`, công cụ `get_news` đọc kho tin công khai Northstar trước. Backend chuyển cho từng phiên tối đa 64 tiêu đề trong khoảng từ 30 ngày trước đến hết ngày phân tích. Mỗi truy vấn tiếp tục lọc theo khoảng ngày UTC mà tác tử yêu cầu và thời điểm Northstar đã biết tin. Tác tử có thể trích dẫn từng bài theo nhà xuất bản, ngày đăng và liên kết gốc.

Migration `031_press_observation` ghi thời điểm Northstar thấy phiên bản tiêu đề đang lưu và đánh dấu nguồn của ngày đăng. Tải lại một bài không đổi vẫn giữ mốc quan sát ban đầu. Khi một bài đổi tiêu đề, nguồn hoặc ngày đăng, phiên bản mới chỉ xuất hiện từ lúc hệ thống thấy thay đổi. Kho hiện tại chỉ giữ phiên bản mới nhất của bài. Với dữ liệu có trước migration, Office dùng mốc thu thập còn lưu và loại các ngày có dấu hiệu được RSS cũ tự điền. Với bài RSS mới, ngày bị thiếu hoặc chỉ ghi thời điểm cập nhật sẽ được loại khỏi mẫu tin có ngày xuất bản.

Khi kho thiếu bài phù hợp, Office thử tiếp các nguồn đã cấu hình. Theo mặc định, Office thử Yahoo Finance rồi Google News RSS. Với mã Việt Nam, truy vấn RSS dùng ấn bản Việt Nam, tên doanh nghiệp và cụm “cổ phiếu” kèm mã. Các tài sản khác tiếp tục dùng chuỗi nguồn đã cấu hình.

Backend mặc định đọc bảng `news_articles` trong DB ứng dụng. Nếu chạy một môi trường thử với DB tài khoản riêng, người vận hành có thể đặt `NORTHSTAR_OFFICE_NEWS_DB` thành đường dẫn SQLite chứa kho tin công khai trên máy backend. Kết nối chỉ đọc. Worker chỉ nhận các trường của bài báo phù hợp.

Báo cáo Sentiment phân biệt tin báo chí với ý kiến cộng đồng có nguồn. Khi chỉ thu được báo chí, báo cáo liệt kê bài gốc và ghi rõ thiếu mẫu thảo luận. Nếu người dùng đã chọn tác tử Sentiment, phiên dừng ở bước kiểm tra bằng chứng với trạng thái `REVIEW`. Để nghiên cứu riêng diễn biến giá và tin tức, có thể chọn hai tác tử Market và News.

Với cổ phiếu `.VN`, Sentiment đọc thêm thảo luận công khai từ F247 theo thẻ mã. Từ trang đầu của thẻ, Office chọn tối đa ba chủ đề riêng về doanh nghiệp, đọc phần phản hồi gần nhất và giữ tối đa tám bình luận có tên người đăng và liên kết gốc. Ngày đăng và lần sửa của bình luận phải nằm trước mốc kết thúc truy vấn. Bài mở chủ đề, trích dẫn lại, bình luận ẩn hoặc đã xóa và trả lời chỉ có vài từ được loại. Phần trích dẫn cho biết đây là ý kiến cá nhân trong mẫu diễn đàn. [Thẻ FPT trên F247](https://f247.com/tag/fpt)

Sentiment cũng lấy tin theo mã, StockTwits và bình luận Hacker News qua Algolia. Phần Hacker News kiểm tra tác giả, ID bài, nội dung liên quan và ngày UTC trên một trang tối đa 100 kết quả mới nhất; chọn tối đa 15 trích đoạn cho model. Báo cáo có liên kết đến bình luận gốc. Đây là mẫu ý kiến cộng đồng công nghệ. Khi phân tích BTC và đã có nguồn đầu vào dùng được, agent bổ sung chuỗi ngày **Crypto Fear & Greed Index** 0–100 của [Alternative.me](https://alternative.me/crypto/fear-and-greed-index/), kèm nguồn cạnh giá trị trong báo cáo. Mỗi quan sát chỉ nằm trong kỳ đã yêu cầu; các ngày thiếu không được điền thay.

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
