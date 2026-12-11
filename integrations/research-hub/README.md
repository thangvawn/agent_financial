# Research Hub trong Learn Hub

## Dịch paper từ danh mục học tập

Mở `/learn?tab=docs&type=paper`, chọn **Dịch trong Research Hub**, ngôn ngữ đích rồi **Bắt đầu dịch**. Học viên có thể tải lại trang xác nhận hoặc quay lại bài trong kho từ thư viện riêng. Khi đã có bản cùng nguồn, ngôn ngữ và dịch vụ, giao diện cho mở bản đã dịch hoặc xem tác vụ đang có. Với nguồn cần bản riêng, chọn **Tải PDF lên để dịch**.

Danh mục chung đọc từ `learning_papers`. Migration `032_learning_paper_sources` và danh sách `src/risk_dashboard/modules/learning/crawlers/sources/finance_papers.json` cung cấp 18 bài mở có tóm lược tiếng Việt ở lần truy cập đầu. API hỗ trợ phân trang bằng `offset` và `next_offset`; các paper từ crawler và tìm kiếm được đối chiếu với mã arXiv hoặc DOI JOSS. Công cụ dịch lấy nguồn từ mục công khai theo `paper_id`, còn tác vụ và các tệp kết quả thuộc tài khoản đã yêu cầu.

Ngoài PDF cá nhân, arXiv và JOSS, worker đọc PDF ghi trong metadata của trang làm việc FEDS/IFDP trên website Federal Reserve. Với JOSS, khi tạp chí có XML JATS toàn văn CC BY thuộc cấu trúc văn bản đơn giản đã hỗ trợ, worker dàn lại bản dịch từ XML và giữ riêng bản PDF xuất bản. Các cấu trúc phức tạp đi theo tuyến PDF. Bản sao xử lý PDF JOSS có thể chuẩn hóa mã phông trong sandbox khi văn bản từng trang khớp với đầu vào. Cảnh báo định dạng của Rosettex được lưu cùng bản dịch.

Người học mở **Learn Hub → Research Hub → Thêm paper**, chọn PDF hoặc nhập nguồn, chọn ngôn ngữ rồi bấm **Thêm và dịch**. Thư viện lưu ngay yêu cầu theo tài khoản. Khi hoàn tất, mở **Kiểm tra bản dịch** để đọc cảnh báo, sau đó **Đọc bản dịch** để đọc song song hoặc tải hai PDF. Liên kết trực tiếp là `/learn?tab=research`.

## Chạy trên máy phát triển

Dùng Python và môi trường Northstar hiện có, Node theo phiên bản dự án và Docker đang hoạt động. Thực hiện từ gốc repo. Nếu vừa clone, tạo môi trường Python và cài các dependency dự án theo README gốc trước.

```sh
docker build -t northstar-rosettex:1.0.10 integrations/research-hub
docker run --rm --network=none northstar-rosettex:1.0.10 rosettex --version
(cd frontend && npm ci && npm run build)
```

Gateway mặc định của API và worker là `http://127.0.0.1:11500/v1`. Nếu relay yêu cầu xác thực, đặt token dịch vụ trong tệp riêng `~/.config/northstar/local-gateway.token` (quyền 0600), hoặc cấu hình `NORTHSTAR_LOCAL_AI_TOKEN_FILE`. Đây là xác thực cho relay trên máy chủ. Người học có thể thêm và dịch paper ngay trên tuyến local.

Để cho phép lưu khóa cá nhân tùy chọn, quản trị viên khởi tạo khóa mã hóa một lần:

```sh
PYTHONPATH=src .venv/bin/python -m risk_dashboard.modules.learning.research.credentials init
```

Lệnh tạo tệp riêng của tài khoản hệ điều hành (quyền 0600). Hai tiến trình cần dùng cùng tệp và cùng DB. Khi nâng cấp, dừng worker cũ trước khi mở giao diện mới. Với triển khai qua mạng, dùng HTTPS, mount khóa mã hóa từ kho bí mật và sao lưu khóa riêng với DB.

```sh
# Terminal 1
PYTHONPATH=src .venv/bin/python -m uvicorn risk_dashboard.api.main:app --host 127.0.0.1 --port 8000
```

```sh
# Terminal 2
PYTHONPATH=src .venv/bin/python -m risk_dashboard.modules.learning.research.worker
```

Đăng nhập vào Northstar và mở [Research Hub local](http://127.0.0.1:8000/learn?tab=research). Worker xử lý một tác vụ mỗi lần. Tùy chọn `--once` dùng để xử lý một tác vụ rồi thoát. Nếu chưa chạy worker, yêu cầu vẫn ở trạng thái chờ. API không cần quyền điều khiển Docker. Worker cần truy cập Docker CLI và daemon local.

### Cấu hình

- `NORTHSTAR_LOCAL_AI_URL` mặc định là `http://127.0.0.1:11500/v1`. `NORTHSTAR_LOCAL_AI_MODEL` mặc định là `gpt-6-luna`. Có thể truyền bí mật qua `NORTHSTAR_LOCAL_AI_TOKEN` thay cho tệp. Khóa cá nhân và các khóa cloud của máy chủ không được chuyển đến relay.
- **Khóa API cá nhân → Lưu khóa** chỉ lưu. **Kích hoạt** chọn dịch vụ cho Research Hub, Trading Office và bước tạo giả thuyết AutoQuant. Chatbot chuyên môn, kể cả Quant Copilot, đọc `OPENAI_API_KEY` từ môi trường backend. **Dùng gateway local** tắt lựa chọn cá nhân và giữ khóa để dùng lại. Xóa khóa đang hoạt động cũng đưa tài khoản về local. Tác vụ mới tra cấu hình này trên máy chủ.
- `RESEARCH_KEYS_MASTER_FILE` là đường dẫn tệp AES-256-GCM của kho khóa cá nhân. Bản dịch đã lưu vẫn đọc được sau khi đổi dịch vụ. Một paper đang dịch bằng khóa cá nhân đã bị tắt sẽ dừng trước yêu cầu trả phí tiếp theo. Chọn **Thử lại** để áp dụng tuyến hiện tại; khi đổi provider, worker tạo lại bản nháp.
- Model mặc định là `gpt-4o-mini` (OpenAI), `gemini-3.5-flash` (Gemini) và `claude-haiku-4-5` (Anthropic). Quản trị viên có thể đổi bằng `RESEARCH_MODEL`, `RESEARCH_GEMINI_MODEL` và `RESEARCH_ANTHROPIC_MODEL`. Khóa cá nhân cần có quyền dùng model đã cấu hình.
- `RESEARCH_GLOSSARY` tùy chọn. Trỏ đến tệp JSON UTF-8 trên máy chủ. Cấu trúc ví dụ là `{"vi":{"Value at Risk":"Giá trị chịu rủi ro"}}`. Mục mới bổ sung hoặc thay thế thuật ngữ mặc định trong `settings.py`. API lưu một bản cấu hình với mỗi tác vụ để worker và bộ nhớ đệm dùng đúng phiên bản.
- `RISK_DASHBOARD_DB_PATH` dùng đường dẫn SQLite hiện có của ứng dụng. Thay đổi biến này ở cả hai tiến trình khi dùng DB thử. Phiên đăng nhập, tài liệu và tác vụ phải thuộc cùng môi trường.

## Kiến trúc tích hợp

Northstar dùng FastAPI theo mô-đun, React/Vite ở frontend và SQLite với migration có thứ tự. Điểm vào giao diện là LearningHomePage. API nghiên cứu được lắp vào router học tập hiện có dưới `/api/v1/public/learning`. Mỗi thao tác lấy account ID từ `resolve_principal`. Trình đọc dùng PdfBookPane và cơ chế lấy blob có bearer token của Learn Hub.

Rosettex 1.0.10 xuất bản hai entry point là CLI và MCP qua stdio. Gói Python yêu cầu Python 3.11 trở lên, còn backend Northstar hỗ trợ 3.10. Adapter chọn CLI JSON trong image Python 3.12 riêng. Rosettex tạo sheet, đánh dấu công thức, kiểm tra số và dựng PDF. Worker gọi AI phía máy chủ để điền bản dịch. [Mã nguồn Rosettex](https://github.com/20235106-huynk/rosettex) · [Gói 1.0.10](https://pypi.org/project/rosettex/1.0.10/) · [Giấy phép MIT và ghi chú về phông chữ](ROSETTEX-LICENSE).

1. **Tiếp nhận.** API kiểm tra kiểu và dung lượng upload, hoặc chuẩn hóa định danh rồi lưu yêu cầu vào SQLite. Worker lấy PDF gốc và ưu tiên tải kèm nguồn TeX nếu arXiv có cung cấp. Phiên bản, tác giả và năm chỉ hiển thị khi có metadata nguồn. Đối với upload, tên tệp là nhãn ban đầu; tiêu đề và tác giả có thể lấy từ metadata do tác giả PDF khai báo.
2. **Chuẩn bị.** Worker tạo container dùng một lần. Bên trong container, bộ đọc kiểm tra giới hạn trang, mật khẩu và lớp chữ. Rosettex chạy `fetch` với tệp local rồi `prepare --lang vi`, tạo `read/NN.md`, `out/NN.txt` và glossary. Rosettex kiểm tra thành viên và giới hạn giải nén trước khi dùng nguồn archive.
3. **Dịch.** Worker đọc nội dung đã chia đoạn, gửi từng nhóm đến model và đối chiếu tập ID trả về. Mỗi nhóm hoàn thành được lưu nháp theo tài khoản/tài liệu trước khi chuyển tiếp. Thống kê sử dụng lưu token đầu vào/đầu ra theo phản hồi đã nhận. Chi phí tiền tệ chỉ được ghi khi provider cung cấp trường cost.
4. **Kiểm tra và sửa.** `rosettex check` phải thành công trước khi dựng. Nếu model bỏ sót placeholder, worker có thể gửi lại phần văn xuôi giữa các ký hiệu trong ngữ cảnh câu rồi lắp lại ký hiệu tại vị trí gốc. Lỗi độ dài được gửi lại cùng bản dịch trước đó. Giới hạn là sáu lượt sửa và 15 phút cho toàn bộ tác vụ.
5. **Dựng, rà soát và lưu.** Worker chạy `rosettex build --out /work/translated.pdf` rồi `rosettex review`. Điều kiện lưu gồm kiểm tra Rosettex đạt, đủ đoạn và PDF kết quả mở được. Nếu Rosettex giữ nguyên mọi đoạn hoặc văn bản PDF cuối giống nguồn, tác vụ báo lỗi. Khi một số đoạn được giữ nguyên hoặc bộ dàn trang dùng phương án dự phòng, người đọc thấy cảnh báo.
6. **Đọc.** Bản PDF dựng trên từng trang nguồn cho phép ô chọn trang điều khiển cả hai khung khi số trang khớp. Bản dịch từ TeX có thể ngắt trang khác; mỗi khung có ô chọn trang riêng. Có chế độ một bản, hai bản, thu phóng, toàn màn hình và tải về.

### API, dữ liệu và giới hạn

Tiền tố của các endpoint sau là `/api/v1/public/learning/research/papers`. Tất cả cần phiên đăng nhập hợp lệ.

- `GET /` (đường dẫn tiền tố không cần dấu gạch cuối) liệt kê thư viện. `GET /{id}` trả trạng thái, số đoạn đã dịch, lỗi, metadata và kết quả rà soát.
- `POST /upload?title=...&language=vi` nhận thân nhị phân `application/pdf`. `POST /import` nhận JSON như `{"source":"2612.08089v1","language":"vi"}`. Cả hai trả 202.
- `POST /{id}/cancel` và `POST /{id}/retry` điều khiển tác vụ. `DELETE /{id}` xóa cả dữ liệu nguồn, bản dịch và bản nháp thuộc tài liệu đó.
- `GET /{id}/files/original.pdf` và `GET /{id}/files/translated.pdf` trả tệp riêng tư. Thêm `?download=true` để tải xuống.

Migration **030_account_ai_routes** lưu lựa chọn kích hoạt riêng của mỗi tài khoản (không có lựa chọn tương ứng với local) và quyền gọi model ngắn hạn của từng phiên Office. Endpoint `PUT /api/v1/public/learning/research/keys/active/{provider}` hỗ trợ `local`, `openai`, `gemini` hoặc `anthropic`.

Migration **029_research_provider_keys** bổ sung kho khóa cá nhân và nhà cung cấp tính phí của mỗi tác vụ. Endpoint `GET /api/v1/public/learning/research/keys` trả trạng thái cho tài khoản đang đăng nhập. `PUT` và `DELETE` trên `/api/v1/public/learning/research/keys/{provider}` lần lượt lưu/thay và xóa khóa. PUT nhận thân `application/octet-stream`. Yêu cầu tải lên hoặc nhập nguồn có trường `provider` (openai, gemini, anthropic).

Migration **028_research_papers** được áp dụng khi mở DB. Bảng `research_papers` lưu chủ sở hữu, cấu hình, tiến trình và lease. `research_assets` lưu PDF gốc, nguồn TeX và PDF đầu ra dưới dạng BLOB. `research_drafts` lưu các đoạn đã dịch để thử lại khi nội dung sheet trùng khớp. Lưu BLOB cho phép xóa và hoàn tất tác vụ trong cùng giao dịch SQLite. Với thư viện lớn, bước kế tiếp là chuyển tệp sang kho đối tượng riêng tư.

Một lần thêm trùng cùng tài khoản, nguồn, ngôn ngữ và cấu hình sẽ mở lại tác vụ đã có. Sau tải, dấu vân tay SHA-256 của PDF và nguồn TeX cho phép dùng lại kết quả hoàn tất trong phạm vi tài khoản. Một worker khác không thể ghi kết quả bằng lease cũ sau khi tác vụ bị hủy hoặc tạo lượt thử mới. Tác vụ đang chạy dở khi worker chết chuyển sang lỗi sau khi worker hoạt động lại và lease 50 giây hết hạn.

MVP nhận PDF tối đa 16 MiB và 100 trang, tối đa 30 tài liệu mỗi tài khoản. Nguồn từ mạng gồm arXiv ID/URL, DOI arXiv, DOI/URL bài JOSS và trang FEDS/IFDP chính thức. Kiểm tra lại từng chuyển hướng, kết nối tới IP công khai đã xác minh và giữ đúng SNI của HTTPS. Nguồn cần đăng nhập hoặc trả phí phải do người dùng cung cấp bản PDF họ được phép sử dụng.

Container giới hạn 1 CPU, 768 MiB RAM, 96 tiến trình, root filesystem chỉ đọc, người dùng không đặc quyền, không mạng, không mount thư mục host. Các vùng làm việc là tmpfs có hạn mức và bị xóa khi container kết thúc. Rosettex và TeX Live có sẵn trong image, được ghim phiên bản Rosettex cùng các dependency xử lý PDF. Môi trường TeX dùng LuaLaTeX, không shell escape và giữ bộ kiểm tra nguồn của Rosettex. Image cho phép đọc cây dữ liệu TeX hệ thống ở `/usr/share`; cây này chỉ đọc. Một paper cần gói TeX ngoài image có thể không biên dịch được.

## Kiểm thử có thể lặp lại

Dùng DB tạm và hai tiến trình local bên trên. Kịch bản dịch thật tạo tài khoản thử và dùng gateway local theo mặc định. Chỉ đặt `RESEARCH_E2E_PERSONAL_KEY` nếu muốn kiểm thử riêng đường OpenAI cá nhân có tính phí. Khi đó kịch bản lưu, kích hoạt và xóa khóa thử khi kết thúc. Kiểm tra giao diện quản lý khóa bằng `node scripts/qa/research_keys_e2e.mjs http://127.0.0.1:8000 output/qa/research-personal-keys` sử dụng giá trị thử và không gọi AI.

```sh
.venv/bin/python scripts/qa/run_isolated_tests.py -- tests/test_research_hub.py tests/test_personal_library.py tests/test_reader_proxy.py tests/test_book_source_availability.py tests/unit/test_library_notebook_studio.py
(cd frontend && npm run test:unit && npm run lint && npm run lint:css && npm run build)
curl -fL https://arxiv.org/pdf/2612.05052v1 -o /tmp/research-angle.pdf
node scripts/qa/research_hub_e2e.mjs http://127.0.0.1:8000 /tmp/research-angle.pdf 2612.08089v1 output/qa/research-hub-phase1
.venv/bin/python scripts/qa/verify_research_pdfs.py output/qa/research-hub-phase1
```

Hai bài nghiệm thu dùng giấy phép CC BY 4.0. PDF upload là *A short proof of Friedrichs angle duality* của Heinz H. Bauschke, Amaan Khan và Walaa M. Moursi. Bài nhập bằng arXiv ID là *A short proof of Strickland’s freeness result* của Nathaniel Stapleton. Các PDF tiếng Việt là bản dịch bằng AI. Đối chiếu ký hiệu, số và trích dẫn chỉ thực hiện trên các mẫu ghi trong `pdf-checks.json`. Kiểm tra tự động chưa thay thế hiệu đính ngữ nghĩa của người có chuyên môn. [Bài về góc Friedrichs](https://arxiv.org/abs/2612.05052v1) · [Bài về kết quả Strickland](https://arxiv.org/abs/2612.08089v1) · [Giấy phép](https://creativecommons.org/licenses/by/4.0/).

### Kết quả thử pipeline ngày 10/12/2026 trước khi chuyển sang khóa cá nhân

- Upload PDF 4 trang của Bauschke, Khan và Moursi. Rosettex kiểm tra 40 đoạn và dựng 4 trang tiếng Việt. Bản này có cảnh báo về tỷ lệ độ dài và dùng cách dàn trang dự phòng sau ba vòng sửa.
- Nhập arXiv `2612.08089v1` của Stapleton. Worker tải nguồn TeX và PDF gốc, kiểm tra 29 đoạn và dựng 3 trang. Hồ sơ E2E không ghi nhận cảnh báo cho bài này.
- Chromium đã thêm cả hai tài liệu từ tab Learn Hub, mở hai khung PDF, đổi chế độ, trang và mức phóng, tải tệp, tải lại trang, tìm kiếm trên màn hình 390 px và xóa. Tài khoản thứ hai nhận 404 khi yêu cầu cả bản gốc và bản dịch của chủ sở hữu.
- Hai tệp kết quả có nội dung tiếng Việt, ảnh trang đầu khác bản gốc và giữ được các mẫu `c(E,F):=sup`, `46C05`, `47A05`, `2020`, `[Str98]` cùng một số ký hiệu toán. Đây là kiểm tra mẫu. Một số nhãn, tác giả và phần tài liệu tham khảo có thể còn bằng tiếng Anh.
- Ca giới hạn đã thấy trên DOI JOSS `10.21105/joss.00024`: lấy được PDF công khai, nhưng Rosettex không ánh xạ được glyph để thay văn bản. Worker trả thất bại khi mọi đoạn phải giữ nguyên. [Nguồn bài JOSS](https://doi.org/10.21105/joss.00024).
- 81 kiểm thử backend liên quan đạt trên DB tạm, 222 kiểm thử frontend đạt, ESLint, kiểm tra cú pháp CSS và Vite build đạt. Phạm vi backend bao gồm Research Hub, kệ cá nhân, đọc tài liệu, notebook và middleware.

[Kết quả kiểm thử backend](../../output/qa/isolated-tests/20261210T064634Z-9f898775/report.json) · [Thử lại từ 29 đoạn đã lưu và dọn sandbox](../../output/qa/research-hub-phase1/retry.json) · [Nhật ký E2E](../../output/qa/research-hub-phase1/verified.json) · [Kiểm tra hai PDF](../../output/qa/research-hub-phase1/pdf-checks.json) · [Ảnh trình đọc](../../output/qa/research-hub-phase1/reader.png) · [Ảnh mobile](../../output/qa/research-hub-phase1/mobile.png).

### Tệp triển khai

- `src/risk_dashboard/modules/learning/research/` thêm `__init__.py`, `settings.py`, `sources.py`, `store.py`, `sandbox.py`, `translation.py` và `worker.py`.
- `src/risk_dashboard/modules/learning/api/research.py` và `api/public.py` cung cấp và đăng ký các endpoint. `api/reader_proxy.py` và `infrastructure/public_hosts.py` dùng chung phần kiểm tra DNS.
- `src/risk_dashboard/modules/learning/application/model_config.py` và `book_assist_service.py` dùng chung cấu hình provider đọc tài liệu.
- `src/risk_dashboard/platform/database/schema/research_papers.sql`, `database/migrate.py` và `platform/security/rate_limit.py` đăng ký migration và giới hạn yêu cầu.
- `integrations/research-hub/` thêm `Dockerfile`, `sandbox.py`, `ROSETTEX-LICENSE` và `README.md`. README gốc liên kết tới hướng dẫn này.
- `frontend/src/features/learn-hub/research/` thêm `ResearchHub.jsx`, `PaperReader.jsx`, `researchApi.js` và `research.css`. Tab được nối qua `content/learnSubTabs.js` và `pages/LearningHomePage.jsx`; `pages/PdfBookPane.jsx` và `pages/bookSource.js` hỗ trợ đọc tệp bảo vệ và thu phóng.
- `tests/test_research_hub.py`, `frontend/src/__tests__/learn-hub/researchReader.test.js`, `scripts/qa/research_hub_e2e.mjs` và `scripts/qa/verify_research_pdfs.py` kiểm tra hợp đồng API, worker, phạm vi tài khoản, trình duyệt và đầu ra PDF.

### Tham chiếu giao diện và hướng tiếp theo

Đã xem trang chi tiết arXiv ở desktop và mobile. Cách arXiv đặt tên bài, tác giả và hành động mở PDF cạnh nhau được áp dụng cho thư viện cá nhân. Danh sách q-fin giúp đối chiếu cách sắp xếp tiêu đề và thông tin tác giả khi nhiều paper cùng xuất hiện. Northstar dùng thanh tab, màu, điều khiển và trình đọc PDF hiện có của Learn Hub. Các khối phân loại, tìm kiếm toàn arXiv và điều hướng xuất bản nằm ngoài màn hình này. [Trang chi tiết](https://arxiv.org/abs/1706.03762) · [Danh sách q-fin](https://arxiv.org/list/q-fin/recent) · [Ảnh đối chiếu](../../output/qa/research-hub-phase1/references/).

Phase 2 có thể bổ sung liên kết từ bài học đến paper theo ID catalog, phân loại chủ đề, bookmark theo tài khoản và ánh xạ đoạn giữa bản TeX gốc/bản dịch. Phase 3 có thể dùng các đoạn có định danh ổn định làm nguồn cho hỏi đáp có trích dẫn, tóm tắt và quiz. Cần bổ sung bộ đánh giá ngữ nghĩa khoa học và kiểm tra vị trí trích dẫn trước khi mở các chức năng đó.
