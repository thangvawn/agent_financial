# CHƯƠNG 2 — PHÂN TÍCH, THIẾT KẾ VÀ XÂY DỰNG HỆ THỐNG

Chương này trình bày quá trình phân tích yêu cầu, thiết kế kiến trúc tổng thể, mô hình hóa cơ sở dữ liệu và tổ chức các phân hệ cốt lõi của nền tảng **Northstar Finance Lab** — bao gồm phân hệ thu thập dữ liệu, lõi định lượng và kiểm định chiến lược, hệ đa tác tử AI giải thích có kiểm chứng, giao diện dịch vụ web và không gian trải nghiệm người dùng. Nội dung chương tập trung vào logic thiết kế, quy trình xử lý và các quyết định đánh đổi kiến trúc; danh mục điểm cuối giao diện lập trình (API) và trích đoạn mã nguồn tham chiếu được tổng hợp chi tiết tại **Phụ lục B** và **Phụ lục F**.

---

## 2.1. Khảo sát và phân tích yêu cầu

### 2.1.1. Đối tượng người dùng

Hệ thống phục vụ ba nhóm người dùng chính với nhu cầu nghiệp vụ và phạm vi quyền hạn tách biệt:

| Nhóm người dùng | Đặc điểm & Bối cảnh sử dụng | Nhu cầu cốt lõi trên hệ thống |
| --- | --- | --- |
| **Sinh viên / Người học tài chính** | Đang tiếp cận phân tích kỹ thuật, đọc báo cáo tài chính (BCTC), kinh tế lượng và mô phỏng giao dịch; gặp rào cản trước các mô hình "hộp đen". | Cần lộ trình học tập phân cấp (Khóa học → Bài học → Bài kiểm tra), thư viện tài liệu hỗ trợ tìm kiếm toàn văn, phòng thực hành tính tỷ số BCTC, đánh giá năng lực không lộ đáp án và AI Gia sư gợi mở theo phương pháp Socratic gắn với số liệu thật. |
| **Nhà đầu tư cá nhân** | Cần theo dõi diễn biến thị trường chứng khoán Việt Nam (HOSE, HNX, UPCoM), đối chiếu tin tức vĩ mô, đánh giá sức khỏe doanh nghiệp và kiểm nghiệm chiến lược trước khi giao dịch thực tế. | Cần bảng giá, bản đồ nhiệt thị trường, bộ lọc kỹ thuật, phân tích BCTC đa kỳ theo chuẩn Việt Nam, hệ trợ lý chuyên biệt có dẫn chứng số liệu và Simulation Lab (Giao dịch giấy, Quanta DSL, AutoQuant kiểm định ngoài mẫu T+2.5). |
| **Giảng viên / Quản trị viên** | Phụ trách biên soạn học liệu, phê duyệt nội dung xuất bản, theo dõi tiến độ thực hành BCTC của sinh viên và giám sát vận hành hệ thống. | Cần công cụ quản trị nội dung có quy trình phê duyệt nhiều bước, giao diện xem xét bài thực hành BCTC của người học, nhật ký kiểm toán an toàn AI và bảng theo dõi độ tươi dữ liệu. |

### 2.1.2. Yêu cầu chức năng theo 6 không gian làm việc

Hệ thống được tổ chức thành sáu không gian làm việc chính (cùng phân hệ xác thực tài khoản và quản trị nền tảng). Bảng 2.1 mã hóa các yêu cầu chức năng cốt lõi:

| Mã YC | Không gian làm việc | Tên yêu cầu chức năng | Mô tả hành vi hệ thống |
| --- | --- | --- | --- |
| **FR-01** | Trang chủ | Khảo sát định hướng đầu vào | Cho phép người dùng mới trả lời bảng hỏi xác định mục tiêu, trình độ và khẩu vị rủi ro; hệ thống lưu hồ sơ phân loại để cá nhân hóa lộ trình. |
| **FR-02** | Trang chủ | Thẻ đề xuất hành động tiếp theo | Tổng hợp trạng thái tiến độ từ các phân hệ nghiệp vụ, hiển thị một đề xuất hành động phù hợp nhất và ghi nhận phản hồi của người dùng. |
| **FR-03** | Learn Hub | Kho học liệu & Tìm kiếm toàn văn | Quản lý khóa học, bài giảng, video, sách PDF và bài nghiên cứu mở (OpenAlex/arXiv); hỗ trợ tìm kiếm toàn văn tức thời trên nội dung tài liệu. |
| **FR-04** | Learn Hub | Trình đọc tài liệu & Kiểm tra năng lực | Cung cấp trình đọc PDF trực tuyến, ghi chú cá nhân, bóc tách phụ đề video, sinh câu hỏi kiểm tra và chấm điểm phía máy chủ (bảo mật đáp án). |
| **FR-05** | Learn Hub | Gia sư AI Socratic | Hỗ trợ hội thoại đa lượt thời gian thực bám sát bài học/video đang mở; gợi mở tư duy, từ chối tiết lộ đáp án kiểm tra và lọc prompt bất thường. |
| **FR-06** | BCTC | Phân tích BCTC đa kỳ & Buồng lái tỷ số | Chuẩn hóa bảng cân đối kế toán, kết quả kinh doanh và lưu chuyển tiền tệ theo năm/quý; tính toán tỷ số tài chính theo danh mục công thức chuẩn và so sánh đồng cấp cùng ngành. |
| **FR-07** | BCTC | Tải lên BCTC cá nhân & Phòng Lab thực hành | Cho phép người dùng tải lên tệp BCTC riêng (CSV, Excel, PDF) cách ly theo tài khoản; hỗ trợ sinh viên thực hành tính toán, ghi chú và nhận đánh giá từ giảng viên. |
| **FR-08** | BCTC | Chuyên gia BCTC & Bản ghi chứng cứ | Sinh nhận định phân tích tài chính có gắn tham chiếu dòng mục, kỳ báo cáo và đơn vị tính rõ ràng. |
| **FR-09** | Thị trường | Bản đồ nhiệt, Bảng giá & Bộ lọc | Hiển thị bản đồ nhiệt phân ngành theo vốn hóa, bảng giá chứng khoán Việt Nam, chỉ số toàn cầu và bộ lọc cổ phiếu theo tiêu chí kỹ thuật/ngành. |
| **FR-10** | Thị trường | Danh mục theo dõi & Đặt lệnh giấy | Quản lý danh sách theo dõi, tài khoản tiền ảo, đặt/hủy lệnh mua bán mô phỏng và cập nhật vị thế nắm giữ bảo toàn tính nhất quán kế toán. |
| **FR-11** | Thị trường | Trợ lý Thị trường | Đánh giá rủi ro tập trung danh mục, tỷ trọng tiền mặt và biến động mã cổ phiếu dựa trên ảnh chụp dữ liệu thật; tự động gắn khuyến cáo không phải tư vấn đầu tư. |
| **FR-12** | Tin tức | Dòng tin chuẩn hóa, Cụm sự kiện & Lịch vĩ mô | Thu thập tin tức tài chính từ nhiều đầu báo RSS, phân cụm sự kiện, chấm điểm tầm quan trọng và cảm xúc, tích hợp lịch công bố vĩ mô. |
| **FR-13** | Tin tức | Theo dõi mạng xã hội & Chuyên gia Tin tức | Quản lý nguồn theo dõi xã hội theo từng tài khoản; hỗ trợ tóm tắt và phân tích bài báo đang đọc, tách bạch sự kiện xác thực và nhận định. |
| **FR-14** | Simulation Lab | Quanta Studio & Kiểm thử chiến lược DSL | Cung cấp trình soạn thảo ngôn ngữ chiến lược Quanta DSL, kiểm tra cú pháp/chỉ báo, lưu lịch sử phiên bản và chạy backtest tuân thủ lô 100 cổ phiếu, phí 0,15%/0,25% và chu kỳ T+2.5. |
| **FR-15** | Simulation Lab | AutoQuant Kiểm định ngoài mẫu (Holdout) | Tự động tối ưu cấu hình trên tập phát triển và chấm duy nhất một lần trên tập Holdout, khóa vân tay dữ liệu nhằm ngăn hành vi tinh chỉnh quá khớp. |
| **FR-16** | Simulation Lab | Phiên chạy giấy tự động & Phòng 12 Tác tử | Kích hoạt chiến lược đã kiểm định thành phiên giao dịch giấy tự động hàng ngày và vận hành Phòng Giao dịch đa tác tử (12 vai trò chuyên môn) để hình thành giả thuyết nghiên cứu mới. |

### 2.1.3. Yêu cầu phi chức năng

Các yêu cầu phi chức năng (Non-Functional Requirements) được hiện thực hóa tại Bảng 2.2:

| Mã YC | Nhóm yêu cầu | Chỉ tiêu thiết kế | Cơ chế bảo đảm trong kiến trúc |
| --- | --- | --- | --- |
| **NFR-01** | Hiệu năng & Độ trễ | Truy vấn đọc dữ liệu thị trường và tin tức phản hồi tức thì, không bị nghẽn bởi kết nối mạng tới nhà cung cấp ngoài. | Áp dụng mô hình Stale-While-Revalidate (SWR): luồng tiếp nhận yêu cầu chỉ đọc bộ nhớ đệm; việc làm mới dữ liệu thực hiện bất đồng bộ ở luồng nền. |
| **NFR-02** | Trung thực & Độ tươi dữ liệu | Mọi phản hồi dữ liệu định lượng, bảng giá và BCTC phải công bố rõ mốc thời gian và trạng thái tươi/cũ. | Đính kèm nhãn thời gian chốt dữ liệu, độ tuổi dữ liệu theo giây, trạng thái phiên giao dịch và cờ chất lượng (*tươi*, *trễ*, *suy giảm*). |
| **NFR-03** | Bảo mật & Cô lập người dùng | Không lộ khóa bí mật; ngăn chặn truy cập chéo dữ liệu cá nhân (IDOR). | Xác thực phiên phía máy chủ bằng mã thông báo mang (Bearer Token); khóa quyền quản trị và kiểm tra đồng thuận; giới hạn tần suất 60 lượt/phút trên các luồng nhạy cảm. |
| **NFR-04** | Khả dụng & Tính nguyên tử | Không xảy ra lỗi khóa cơ sở dữ liệu khi đọc/ghi đồng thời; tệp bộ nhớ đệm không bị hỏng khi đang ghi. | Cơ sở dữ liệu bật chế độ ghi nhật ký song song (WAL) kèm thời gian chờ khóa 15 giây; ghi bộ nhớ đệm qua tệp tạm rồi hoán đổi nguyên tử; kiểm soát phiên bản sửa đổi cho hội thoại và giao dịch. |
| **NFR-05** | Truy nguyên & Chống ảo giác | Mọi nhận định định lượng do AI phát hành phải đối chiếu được với số liệu gốc hoặc mã chạy kiểm định. | Bộ hậu kiểm đối chiếu số học chính xác theo chữ số thập phân và đơn vị đo trước khi phát hành; lưu vết đầy đủ lịch sử suy luận và gọi công cụ. |

### 2.1.4. Biểu đồ ca sử dụng tổng quát

**Hình 2.1** minh họa tổng quan các nhóm ca sử dụng của ba đối tượng người dùng chính trên sáu không gian làm việc và phân hệ quản trị của hệ thống.

![Hình 2.1 - Biểu đồ ca sử dụng tổng quát của hệ thống Northstar Finance Lab](../assets/diagrams/02_use_case.png)

### 2.1.5. Đặc tả một số ca sử dụng chính

Bảng 2.3 đặc tả 5 ca sử dụng đại diện cho các luồng nghiệp vụ trọng tâm:

| Mã UC | Tên ca sử dụng | Tác nhân | Điều kiện trước | Luồng xử lý chuẩn | Ngoại lệ / Thay thế | Điều kiện sau |
| --- | --- | --- | --- | --- | --- | --- |
| **UC-01** | Phân tích rủi ro thị trường cuối ngày (EOD) | Nhà đầu tư / Hệ thống | Đã đồng bộ dữ liệu chuỗi thời gian vĩ mô – chỉ số và có mô hình định lượng hợp lệ. | (1) Kích hoạt phiên đánh giá theo ngày tham chiếu; (2) Lõi định lượng tính mô hình VAR, xác suất điều chỉnh đa chân trời (`1w`, `2w`, `1m`) và đóng góp TreeSHAP; (3) Tác tử sinh bản tin phân tích; (4) Bộ hậu kiểm đối chiếu từng con số với đầu ra định lượng. | Nếu thiếu dữ liệu nền → báo dịch vụ chưa sẵn sàng; nếu con số trong bản tin sai lệch với mô hình → gắn cờ cảnh báo sai khớp để chặn phát hành. | Bản tin rủi ro lưu vết mã chạy, phiên bản mô hình, Top-5 SHAP và trạng thái kiểm duyệt. |
| **UC-02** | Hội thoại với Trợ lý Chuyên biệt theo ngữ cảnh | Sinh viên / Nhà đầu tư | Người dùng đã đăng nhập phiên hợp lệ. | (1) Chọn hoặc tạo phiên hội thoại theo miền đang mở; (2) Gửi câu hỏi kèm ngữ cảnh màn hình hiện tại; (3) Máy chủ tổng hợp bằng chứng nền từ dữ liệu thật; (4) Truyền phát từng phần văn bản phản hồi theo luồng trực tuyến; (5) Lưu lượt hỏi – đáp bền vững. | Nếu gửi trùng yêu cầu → trả lại kết quả cũ (bảo đảm idempotency); nếu xung đột phiên bản → yêu cầu đồng bộ lại; nếu dịch vụ LLM gián đoạn → trả câu trả lời tất định từ dữ liệu nền. | Lịch sử hội thoại được cô lập theo tài khoản và tái sử dụng lại giữa các phiên. |
| **UC-03** | Kiểm định chiến lược Quanta DSL & AutoQuant Holdout | Nhà đầu tư | Tài khoản đã đăng nhập; cổ phiếu có đủ lịch sử nến ngày (tối thiểu 120 phiên phát triển và 40 phiên Holdout). | (1) Kiểm tra tính hợp lệ cú pháp chiến lược và mốc đóng cửa 15:00 để loại bỏ nến chưa chốt; (2) Tối ưu tham số trên tập phát triển/kiểm định; (3) Đóng băng cấu hình tốt nhất và chạy đánh giá duy nhất một lần trên tập Holdout; (4) Lưu kết quả kèm dấu vân tay dữ liệu. | Nếu cố tình tái sử dụng khoảng ngày Holdout của một nghiên cứu đã xóa → hệ thống từ chối để ngăn rò rỉ tri thức ngoài mẫu; nếu thiếu dữ liệu khởi động → báo lỗi dữ liệu đầu vào. | Kết quả ngoài mẫu bất biến được lưu trữ phục vụ so sánh khách quan. |
| **UC-04** | Kiểm tra Checkpoint học tập bảo mật đáp án | Sinh viên | Đã đăng nhập và mở bài học trong Learn Hub. | (1) Yêu cầu đề kiểm tra của bài học; (2) Máy chủ sinh câu hỏi và lưu đáp án chuẩn nội bộ, chỉ gửi nội dung câu hỏi và lựa chọn về trình duyệt; (3) Sinh viên nộp bài; (4) Máy chủ chấm điểm, cấp chứng nhận tiến độ. | Nếu hết thời gian làm bài hoặc nộp trùng khóa chống lặp → từ chối hoặc trả biên nhận điểm đã ghi nhận. | Tiến độ học tập được cập nhật xác thực, không thể gian lận ở phía trình duyệt. |
| **UC-05** | Điều phối phiên phân tích Phòng Giao dịch 12 Tác tử | Nhà đầu tư | Đã đăng nhập; dịch vụ phân tích đa tác tử hoạt động ổn định. | (1) Khởi tạo phiên theo mã cổ phiếu, danh sách chuyên gia và độ sâu tranh luận; (2) Máy chủ ánh xạ danh tính tài khoản sang phòng làm việc riêng biệt; (3) Giao diện cập nhật liên tục diễn biến tranh luận của 12 tác tử; (4) Cho phép trích xuất kết luận thành giả thuyết đưa vào AutoQuant. | Nếu dịch vụ bận hoặc quá số phòng tối đa → thu hồi phòng rảnh hoặc thông báo chờ; mỗi tài khoản tuyệt đối chỉ đọc được phòng của mình. | Toàn bộ lập luận đa chiều và quyết định danh mục được lưu trữ phục vụ học tập và kiểm định. |

---

## 2.2. Kiến trúc tổng thể

### 2.2.1. Kiến trúc phân lớp

Hệ thống được thiết kế theo mô hình **kiến trúc mô-đun phân lớp theo lát cắt dọc (Modular Monolith / Vertical Slices)** kết hợp các dịch vụ chạy nền tách biệt. Cách tổ chức này giúp phát triển độc lập từng miền nghiệp vụ trong khi vẫn duy trì độ trễ giao tiếp nội bộ ở mức thấp và triển khai gọn nhẹ. Như minh họa ở **Hình 2.2**, hệ thống gồm 3 khối và 5 tầng logic liên kết chặt chẽ:

1. **Tầng Nguồn dữ liệu bên ngoài**: Kết nối tới các nhà cung cấp chứng khoán Việt Nam (vnstock, Vietcap/VCI, SSI), thị trường toàn cầu (Yahoo Finance, CoinGecko), tin tức và vĩ mô (Finnhub, RSS), kho học liệu mở (OpenAlex, arXiv, OpenStax) cùng tài liệu người dùng tải lên.
2. **Tầng Thu thập, Bộ nhớ đệm & Lưu trữ**: Chuẩn hóa cấu trúc dữ liệu đa nguồn, ghép chuỗi vĩ mô – thị trường đa tần suất, quản lý bộ nhớ đệm đa tầng (bộ nhớ trong, tệp JSON ghi nguyên tử) và lưu trữ tập trung trong cơ sở dữ liệu SQLite chế độ WAL tích hợp chỉ mục toàn văn FTS5.
3. **Tầng Lõi Định lượng & Mô phỏng**: Vận hành hoàn toàn tách biệt với giao diện và mô hình ngôn ngữ lớn, thực hiện tính toán kinh tế lượng (`VAR`), học máy (`HistGradientBoosting` hiệu chỉnh xác suất Isotonic, `GARCH(1,1)`, `GaussianHMM`), giải thích `TreeSHAP` và bộ máy kiểm định chiến lược `Quanta DSL` / `AutoQuant Holdout`.
4. **Tầng Hệ Đa tác tử AI & Kiểm chứng**: Triển khai mô hình AI hai lớp gồm tầng kiểm soát và đối chiếu bằng chứng (`LangGraph Control Plane`) phối hợp cùng 5 trợ lý chuyên biệt theo ngữ cảnh và cụm Phòng Giao dịch 12 tác tử.
5. **Tầng Giao tiếp Dịch vụ & Giao diện Web**: Cung cấp cổng giao diện lập trình HTTP/SSE được bảo vệ bởi lớp xác thực, giới hạn tải, cùng ứng dụng web React tổ chức theo 6 không gian làm việc.

![Hình 2.2 - Kiến trúc tổng thể của hệ thống Northstar Finance Lab](../assets/diagrams/01_system_architecture.png)

### 2.2.2. Tổ chức thành phần và nguyên tắc phụ thuộc

Hệ thống tuân thủ chặt chẽ quy tắc phụ thuộc một chiều để tránh rối loạn kiến trúc khi mở rộng:

* **Tầng Giao tiếp và Điều phối**: Đảm nhiệm khởi tạo ứng dụng, áp dụng chính sách bảo mật, nhật ký yêu cầu và tự động đăng ký các phân hệ nghiệp vụ đang được kích hoạt. Các phân hệ thử nghiệm cũ được cô lập riêng và tắt mặc định để không ảnh hưởng luồng sản xuất.
* **Các phân hệ nghiệp vụ theo lát cắt dọc**: Mỗi miền (Học liệu, BCTC, Thị trường, Tin tức, Mô phỏng, Đa tác tử) tự quản lý trọn vẹn 5 lớp nội bộ từ tiếp nhận yêu cầu, điều phối nghiệp vụ, quy tắc miền, lưu trữ dữ liệu đến hợp đồng đầu vào/đầu ra.
* **Lõi tính toán dùng chung**: Các phân hệ nghiệp vụ gọi xuống lõi định lượng và lõi kiểm chứng AI thông qua giao diện điều phối; lõi tính toán tuyệt đối không phụ thuộc ngược vào tầng web hay giao diện người dùng.
* **Kiến trúc Giao diện hướng tính năng**: Tổ chức tách biệt 6 không gian người dùng độc lập, giao tiếp với máy chủ thông qua tầng dịch vụ chuẩn hóa và chia sẻ hệ thống thành phần trực quan hóa, khung hội thoại AI dùng chung.

### 2.2.3. Luồng dữ liệu đầu-cuối cho kịch bản phân tích mã cổ phiếu FPT

**Hình 2.3** minh họa luồng phối hợp đầu-cuối (end-to-end) giữa các tầng khi người dùng phân tích cổ phiếu **FPT** và trao đổi với Trợ lý Thị trường:

1. **Nạp dữ liệu giá và BCTC**: Khi người dùng chọn mã FPT, giao diện gửi yêu cầu tải lịch sử giá và bảng BCTC. Dịch vụ Dữ liệu kiểm tra bộ nhớ đệm trên RAM và đĩa; nếu còn hiệu lực thì trả ngay kết quả; nếu quá hạn thì áp dụng cơ chế SWR trả ngay dữ liệu cũ kèm nhãn thông báo độ trễ đồng thời kích hoạt luồng nền tải mới và ghi nguyên tử.
2. **Đánh giá định lượng & XAI**: Lõi định lượng nạp chuỗi dữ liệu đã đồng bộ tần suất, tính xác suất rủi ro điều chỉnh thị trường theo ba chân trời (`1w`, `2w`, `1m`), mô hình VAR và trích xuất Top-5 yếu tố chi phối theo giá trị Shapley (`TreeSHAP`) để hiển thị trực quan.
3. **Hội thoại với Trợ lý AI Kiểm chứng**: Khi người dùng đặt câu hỏi phân tích FPT, hệ thống xác thực danh tính, trích xuất ảnh chụp số liệu mới nhất của VN-Index, độ rộng thị trường, giá FPT và trạng thái danh mục giấy hiện có (ở chế độ chỉ đọc để không làm chậm luồng chat), phát luồng câu trả lời trực tuyến (SSE) đi kèm bộ hậu kiểm phi tư vấn mua/bán trước khi lưu lịch sử.

![Hình 2.3 - Luồng dữ liệu đầu-cuối cho kịch bản phân tích mã cổ phiếu FPT](../assets/diagrams/03_data_flow_fpt.png)

### 2.2.4. Hợp đồng dữ liệu và tính nhất quán Backtest

Để bảo đảm tính toàn vẹn giữa các thành phần xử lý:

* **Ràng buộc dữ liệu nghiêm ngặt ở máy chủ**: Toàn bộ cấu trúc dữ liệu đầu vào/đầu ra và ngữ cảnh của 5 trợ lý AI được định nghĩa bằng lược đồ xác thực chặt chẽ (Pydantic v2), tự động từ chối mọi trường lạ ngoài hợp đồng và mọi giá trị số phi chuẩn (`NaN`, vô cực) ngay tại biên hệ thống.
* **Chia sẻ chung một bộ máy mô phỏng giao dịch**: Cùng một bộ máy thực thi ngôn ngữ chiến lược Quanta DSL được dùng thống nhất cho cả phần xem trước trên trình duyệt lẫn phần chạy ngầm/AutoQuant ở máy chủ (được máy chủ thực thi trong môi trường cô lập giới hạn bộ nhớ và thời gian). Nhờ vậy, kết quả lợi nhuận, phí giao dịch và ngày khớp lệnh T+2.5 hoàn toàn trùng khớp giữa giao diện nghiên cứu và máy chủ lưu trữ.

### 2.2.5. Các quyết định thiết kế và đánh đổi kiến trúc (ADR)

Bảng 2.4 tổng hợp 5 quyết định kiến trúc quan trọng nhất trong quá trình xây dựng hệ thống:

| Mã ADR | Quyết định kiến trúc | Bối cảnh & Phương án thay thế | Lý do lựa chọn & Đánh đổi chấp nhận |
| --- | --- | --- | --- |
| **ADR-001** | Tách biệt lớp thực thi LLM từ xa khỏi lớp thực thi mô hình học máy cục bộ. | Tránh lẫn lộn giữa kiểm tra kết nối mạng tới mô hình ngôn ngữ lớn và nạp mô hình định lượng trên ổ đĩa. | Chuẩn hóa việc che dữ liệu nhạy cảm, thử lại khi lỗi mạng và thu thập telemetry tại một đầu mối; chấp nhận thêm một lớp giao diện trung gian. |
| **ADR-002** | Đóng băng các hợp đồng dữ liệu cốt lõi và danh tính phiên phía máy chủ. | Ngăn người dùng giả mạo mã tài khoản hoặc quyền hạn từ phía trình duyệt (lỗ hổng IDOR). | Bảo đảm nguyên tắc an toàn fail-closed tại biên API; mọi thay đổi cấu trúc về sau phải bổ sung theo hướng tương thích ngược. |
| **ADR-003** | Sử dụng **SQLite chế độ WAL + FTS5** thay vì tách riêng hệ quản trị CSDL và công cụ tìm kiếm rời. | Đồ án cần triển khai gọn nhẹ, dễ tái lập trên một máy chủ đơn lẻ nhưng vẫn hỗ trợ tìm kiếm toàn văn học liệu và toàn vẹn giao dịch. | Giảm độ phức tạp vận hành xuống một tệp cơ sở dữ liệu duy nhất tích hợp sẵn FTS5; đánh đổi là mô hình một luồng ghi tuần tự nên phải cấu hình chờ khóa và giao dịch ghi tức thời. |
| **ADR-004** | Dùng chung một bộ máy thực thi chiến lược Quanta DSL giữa trình duyệt và máy chủ. | Nếu cài đặt lại hai bộ máy bằng hai ngôn ngữ khác nhau, rất dễ phát sinh sai lệch làm tròn hoặc quy tắc khớp lệnh T+. | Cam kết nhất quán 100% kết quả backtest; đánh đổi bằng chi phí khởi tạo tiến trình cô lập phía máy chủ cho mỗi lượt tính toán nền. |
| **ADR-005** | Cô lập cụm **Phòng Giao dịch 12 tác tử** trong container riêng biệt. | Hệ đa tác tử phân tích tài chính có chuỗi phụ thuộc riêng, thời gian suy luận kéo dài và cần giới hạn quyền hệ thống. | Cách ly sự cố, giới hạn đặc quyền container và cô lập phòng phân tích theo từng tài khoản bằng hàm băm định danh; đánh đổi là cần kênh giao tiếp nội bộ giữa hai dịch vụ. |

---

## 2.3. Thiết kế cơ sở dữ liệu

### 2.3.1. Sơ đồ thực thể liên kết (ERD) mức khái niệm

Cơ sở dữ liệu trung tâm của hệ thống đặt tại một tệp SQLite duy nhất. Trên thực tế triển khai gồm nhiều bảng chi tiết theo từng phân hệ; **Hình 2.4** tổng hợp mô hình thực thể liên kết (ERD) cấp khái niệm của **7 nhóm thực thể cốt lõi** và quan hệ nghiệp vụ giữa chúng.

![Hình 2.4 - Sơ đồ thực thể liên kết (ERD) các thực thể dữ liệu cốt lõi](../assets/diagrams/04_database_erd.png)

### 2.3.2. Từ điển dữ liệu các bảng cốt lõi

Bảng 2.5 mô tả cấu trúc các bảng dữ liệu chính tiêu biểu trong cơ sở dữ liệu thực tế:

| Tên bảng | Khóa chính & Chỉ mục trọng yếu | Các cột thuộc tính chính | Mục đích nghiệp vụ |
| --- | --- | --- | --- |
| `accounts` | Khóa chính: mã tài khoản; Duy nhất: email | Email, mật khẩu băm kèm muối, họ tên, thời điểm tạo/cập nhật | Quản lý danh tính người dùng và xác thực mật khẩu an toàn. |
| `account_sessions` | Khóa chính: mã phiên; Chỉ mục theo mã tài khoản | Mã tài khoản, trạng thái phiên, thời điểm hoạt động gần nhất, thời hạn | Kiểm soát vòng đời phiên đăng nhập phía máy chủ và xoay vòng mã phiên. |
| `mp_paper_accounts`, `mp_orders`, `mp_holdings` | Khóa theo tài khoản / mã lệnh / cặp `(tài khoản, mã CP)` | Số dư tiền mặt, loại lệnh, giá đặt, giá khớp, khối lượng lô, giá vốn bình quân | Lưu trữ sổ tiền ảo, lệnh giao dịch giấy và danh mục cổ phiếu đang nắm giữ. |
| `company_financial_periods` | Khóa chính kép: `(mã CP, kỳ báo cáo)`; Chỉ mục giảm dần theo thời gian | Năm, quý, doanh thu, lợi nhuận gộp, lợi nhuận hoạt động, LNST, tổng tài sản, vốn chủ sở hữu, dòng tiền hoạt động | Lưu chuỗi số liệu BCTC chuẩn hóa đa kỳ phục vụ phân tích tỷ số và biểu đồ xu hướng. |
| `bctc_evidence_memos` | Khóa chính: mã bản ghi; Chỉ mục theo tài khoản | Chủ đề phân tích, danh sách tham chiếu kỳ BCTC, bằng chứng số liệu, phép tính, trạng thái kiểm duyệt | Lưu các bản phân tích BCTC có gắn chứng cứ truy nguyên nguồn. |
| `learning_fts_index` | Bảng ảo tìm kiếm toàn văn (FTS5) | Mã bài học, mã mục, tiêu đề, toàn bộ nội dung văn bản | Hỗ trợ tra cứu tức thời từ khóa chuyên ngành trong Learn Hub. |
| `learning_agent_checkpoints` & `learning_progress_receipts` | Khóa chính theo câu hỏi / biên nhận; Khóa chống trùng thao tác | Nội dung câu hỏi, các phương án, đáp án đúng (ẩn với client), điểm số, mã xác nhận | Lưu câu hỏi kiểm tra và biên nhận hoàn thành bài học bảo đảm công bằng. |
| `news_articles` | Khóa chính: mã bài báo; Chỉ mục theo độ quan trọng và thời gian | Tiêu đề, nguồn báo, bậc uy tín nguồn, nhãn cảm xúc, các mã CP liên quan, điểm tác động, mã băm chống trùng | Kho tin tức tài chính vĩ mô đã làm sạch và chấm điểm tác động. |
| `quanta_versions` & `quanta_backtests` | Khóa duy nhất theo `(tài khoản, chiến lược, phiên bản)` | Mã cổ phiếu, mã nguồn Quanta DSL, tập nến lịch sử chốt, dấu vân tay cấu hình, kết quả chi tiết | Lưu phiên bản chiến lược và ảnh chụp kết quả backtest bất biến để tái lập. |
| `quanta_paper` | Liên kết tới bản backtest gốc; Kiểm soát khóa sửa đổi đồng thời | Vốn ban đầu, trạng thái chạy, số hiệu phiên bản cập nhật, lịch sử đường vốn và nhật ký khớp lệnh | Duy trì trạng thái phiên chạy giấy tự động hàng ngày theo nến đóng cửa. |
| `quanta_research` | Khóa duy nhất theo `(tài khoản, dấu vân tay)` | Mã CP, ngày bắt đầu/kết thúc Holdout, mã băm tập dữ liệu, kết quả ngoài mẫu, dấu xóa mềm | Lưu kết quả nghiên cứu AutoQuant và chặn kiểm định lại trên cùng kỳ Holdout. |
| `agentic_runs` & `agentic_artifacts` | Khóa chính theo mã lượt chạy / tạo phẩm | Mã tài khoản, không gian gọi, mức tiêu thụ tài nguyên, bằng chứng thu thập, trạng thái kiểm duyệt | Nhật ký thực thi LangGraph và lưu vết sản phẩm đã qua kiểm tra bằng chứng. |
| `specialist_chats` & `specialist_chat_turns` | Khóa chính kép `(mã phiên chat, số thứ tự lượt)` | Chủ sở hữu, vai trò trợ lý, phạm vi ngữ cảnh, số phiên bản đồng bộ, câu hỏi, câu trả lời kèm trích dẫn | Lưu trữ bền vững hội thoại đa lượt của 5 trợ lý chuyên biệt. |

### 2.3.3. Chiến lược chỉ mục, chế độ WAL và toàn vẹn dữ liệu

* **Truy xuất song song không nghẽn (`WAL`)**: Cơ sở dữ liệu kích hoạt cơ chế ghi nhật ký song song (Write-Ahead Logging) kết hợp thời gian chờ khóa `15 giây`, cho phép nhiều luồng người dùng đọc bảng giá, tin tức và BCTC đồng thời mà không bị chặn khi có luồng nền cập nhật dữ liệu.
* **Khóa giao dịch tức thời và chống ghi đè**: Các nghiệp vụ nhạy cảm (khớp lệnh giao dịch giấy, cập nhật phiên chạy tự động, lưu lượt hội thoại AI) sử dụng giao dịch khóa ghi tức thời kết hợp kiểm tra số phiên bản lạc quan (*optimistic locking*) và khóa chống trùng yêu cầu (*idempotency*).
* **Chỉ mục tổ hợp hướng truy vấn**: Bổ sung các chỉ mục ghép theo đúng chiều lọc dữ liệu thực tế như chỉ mục `(vùng, thời gian)`, `(điểm quan trọng, thời gian)` cho bảng tin tức và `(tài khoản, ngày tạo)` cho lịch sử tác tử.

### 2.3.4. Quản lý phiên bản lược đồ (Migration)

Toàn bộ cấu trúc bảng được quản lý qua chuỗi các bước di trú tuần tự có đánh số phiên bản (từ bản khởi tạo cơ sở đến phiên bản mở rộng 27 bước), ghi nhận vào bảng sổ cái phiên bản trong chính tệp cơ sở dữ liệu. Mỗi bước cập nhật đều bảo đảm tính lũy đẳng (chỉ kiểm tra và áp dụng các thay đổi còn thiếu một lần khi khởi động tiến trình) và hỗ trợ dựng mới hoàn toàn trong môi trường kiểm thử cô lập.

---

## 2.4. Phân hệ thu thập và xử lý dữ liệu

### 2.4.1. Kiến trúc kết nối đa nguồn và chuẩn hóa tần suất

Tầng thu thập sử dụng mẫu thiết kế bộ điều hợp trừu tượng (*Adapter*) để tách biệt giao thức riêng của từng nhà cung cấp khỏi phần lõi nghiệp vụ:
* **Dữ liệu chứng khoán Việt Nam**: Kết hợp dữ liệu từ thư viện `vnstock`, bảng giá Vietcap (VCI) và SSI iBoard để thu thập bảng giá theo phiên, lịch sử OHLCV và danh mục cổ phiếu trên cả ba sàn HOSE, HNX, UPCoM; gộp trùng bản ghi và quy chuẩn múi giờ ISO-8601.
* **Thị trường toàn cầu & Vĩ mô**: Tích hợp chuỗi chỉ số quốc tế, hàng hóa, tiền mã hóa từ Yahoo Finance/CoinGecko và các chuỗi vĩ mô Việt Nam (tỷ giá USD/VND hàng ngày; lãi suất điều hành, CPI và FDI công bố theo tháng/quý).
* **Đồng bộ đa tần suất chống nhìn trước tương lai**: Các chỉ số vĩ mô công bố theo tháng/quý được ánh xạ vào ngày giao dịch chứng khoán theo nguyên tắc tìm ngược về kỳ công bố gần nhất đã xảy ra tại hoặc trước ngày xét (`merge backward`), tuyệt đối không dùng số liệu của tháng chưa công bố.

### 2.4.2. Bộ nhớ đệm đa tầng, SWR và ghi nguyên tử

Để đáp ứng tốc độ phản hồi dưới ngưỡng tương tác tức thì ngay cả khi mạng bên ngoài chậm:
1. **Tầng 1 (Bộ nhớ đệm RAM)**: Lưu tối đa 512 chuỗi lịch sử gần nhất bằng cấu trúc LRU với thời gian sống linh hoạt theo độ phân giải nến (`20 giây` cho nến 1 phút, `45–120 giây` cho nến trong ngày, `600 giây` cho nến ngày trở lên).
2. **Tầng 2 (Bộ nhớ đệm tệp ghi nguyên tử)**: Lưu bản chụp bảng giá và lịch sử giá ra tệp cục bộ; mọi thao tác cập nhật đều ghi vào tệp tạm rồi mới tráo đổi tên nguyên tử ở mức hệ điều hành nhằm bảo đảm không bao giờ đọc phải tệp đang ghi dở.
3. **Tầng 3 (Stale-While-Revalidate)**: Các yêu cầu từ giao diện người dùng chỉ đọc bộ nhớ đệm và phản hồi ngay; nếu dữ liệu quá hạn, hệ thống đánh dấu cờ làm mới nền để chỉ một luồng duy nhất đi lấy dữ liệu mới, tránh tình trạng dồn truy vấn cùng lúc khi có nhiều người truy cập.

### 2.4.3. Lập lịch nền theo giờ giao dịch và thu thập bất đồng bộ

Hệ thống tích hợp bộ lập lịch tự động nhận diện khung giờ giao dịch Việt Nam (từ 08:50 đến 15:10, Thứ Hai đến Thứ Sáu theo giờ Việt Nam): trong phiên giao dịch, chu kỳ cập nhật bảng giá đạt mức `12 giây/lần`; ngoài giờ giảm xuống `300 giây/lần` và định kỳ `2 giờ/lần` làm ấm trước dữ liệu các cổ phiếu trụ cột (VN-Index, VN30, FPT, HPG, VCB, VIC, VHM, MWG, TCB). Riêng tác vụ thu thập tin tức RSS và mạng xã hội chạy trên tiến trình worker độc lập kèm cơ chế hàng đợi thuê khóa và giãn thời gian thử lại (*backoff*) khi gặp lỗi mạng.

### 2.4.4. Xử lý sự cố nhà cung cấp và đo độ tươi dữ liệu

Khi nhà cung cấp miễn phí gặp sự cố ngắt kết nối, giới hạn truy cập hoặc kích hoạt chế độ chỉ sử dụng dữ liệu thương mại, hệ thống không trả lỗi sập trang mà chuyển sang trạng thái **dữ liệu cũ (`stale`)** nếu còn bộ nhớ đệm hoặc **suy giảm (`degraded`)** kèm giải thích lý do cụ thể. Mọi gói tin trả ra giao diện đều đính kèm thời điểm chốt dữ liệu, độ tuổi tính bằng giây và trạng thái phiên giao dịch để hiển thị trung thực tới người học và nhà đầu tư.

---

## 2.5. Phân hệ lõi định lượng

### 2.5.1. Kỹ thuật đặc trưng (Feature Engineering) từ giá, thanh khoản và vĩ mô

Tập dữ liệu đầu vào cho bài toán dự báo rủi ro thị trường `VN-Index` được xây dựng tổng hợp từ 4 nhóm đặc trưng gồm 36 biến chính (mở rộng tới 42 biến khi kết hợp đầy đủ độ rộng thị trường):
1. **Nhóm đặc trưng vĩ mô & cờ khuyết thiếu (10 biến)**: 5 chỉ báo (tỷ giá USD/VND, tốc độ thay đổi tỷ giá 1 tháng, lãi suất điều hành SBV, CPI theo năm, tăng trưởng giải ngân FDI) đi kèm 5 cờ nhị phân đánh dấu thời điểm thiếu công bố trước khi điền tiến, giúp mô hình học máy phân biệt giá trị thực và giá trị kéo dài.
2. **Nhóm động lượng giá & khối lượng**: Tỷ suất sinh lợi lũy kế trên các cửa sổ 1, 3, 5, 7, 10, 20 phiên; độ lệch giá so với đường trung bình động 10/20/50 phiên; độ dốc xu hướng và gia tốc dòng tiền thanh khoản chuẩn hóa.
3. **Nhóm biến động & sụt giảm**: Độ biến động thực hiện trên 5/10/20 phiên, biến động riêng phía giảm (downside volatility), tỷ số giãn nở biến động ngắn/dài hạn và mức sụt giảm từ đỉnh gần nhất.
4. **Nhóm độ rộng thị trường VN30**: Tỷ lệ cổ phiếu tăng giá trong rổ, tỷ lệ mã nằm trên đường trung bình 20/50 phiên, độ phân tán lợi suất giữa các mã và áp lực khối lượng toàn rổ.

### 2.5.2. Huấn luyện, hiệu chỉnh xác suất và mô hình kinh tế lượng bổ trợ

* **Định nghĩa nhãn đa chân trời**: Mô hình đánh giá đồng thời xác suất xảy ra nhịp điều chỉnh theo ba khung thời gian: `1 tuần` (5 phiên, sụt giảm tối đa vượt `-1,0%`), `2 tuần` (10 phiên, lợi suất cuối kỳ dưới `-1,0%`) và `1 tháng` (21 phiên, lợi suất cuối kỳ dưới `-2,5%`).
* **Kiến trúc học máy & Hiệu chỉnh Isotonic**: Sử dụng thuật toán cây tăng cường độ dốc dạng histogram (`HistGradientBoostingClassifier`), kết hợp đánh giá cuốn chiếu theo trình tự thời gian (tập kiểm định ngoài mẫu chiếm 25% chuỗi) và hiệu chỉnh xác suất phi tham số **Isotonic Regression** để con số xác suất phản ánh trung thực tần suất rủi ro thực tế. Điểm rủi ro tổng hợp được tính theo trọng số ba chân trời:

$$\text{DecisionScore} = 0{,}45 \cdot p_{\text{1w}} + 0{,}35 \cdot p_{\text{2w}} + 0{,}20 \cdot p_{\text{1m}}$$

* **Tổ hợp mô hình bổ trợ**: Vận hành song song mô hình **VAR** trên ba chuỗi sai phân dừng (chỉ số thị trường, tỷ giá, lãi suất) với lựa chọn bậc trễ tối ưu theo tiêu chuẩn AIC (tối đa 4 trễ); mô hình **GARCH(1,1)** dự báo dải biến động kỳ vọng 95% cho phiên kế tiếp; và **GaussianHMM** 3 trạng thái phân loại chế độ thị trường (*Bull*, *Sideways*, *Bear*). Phiên bản mô hình tốt nhất sau quá trình tinh chỉnh được đóng gói kèm siêu dữ liệu truy nguyên.

### 2.5.3. Sinh giá trị TreeSHAP và chuyển hóa giải thích

Ở mỗi lần đánh giá cuối ngày, thuật toán **TreeSHAP** tính đóng góp biên của từng đặc trưng đối với mô hình chân trời 2 tuần. Hệ thống trích xuất 5 nhân tố có trị tuyệt đối đóng góp lớn nhất, chuẩn hóa tổng tỷ trọng về 100%, phân loại chiều tác động (*làm tăng rủi ro* hay *làm giảm rủi ro*) và truyền vào bộ sinh giải thích bằng tiếng Việt dễ hiểu cho người không chuyên tài chính.

### 2.5.4. Bộ máy Backtest (Quanta DSL & AutoQuant Holdout)

**Hình 2.5** minh họa kiến trúc bộ máy mô phỏng giao dịch chứng khoán Việt Nam trên nền tảng Quanta DSL và quy trình kiểm định ngoài mẫu AutoQuant:

* **Ngôn ngữ đặc tả chiến lược Quanta DSL**: Cho phép người học và nhà đầu tư viết chiến lược giao dịch khai báo rõ ba phần: tham số tối ưu, quy tắc phát hiện tín hiệu trên 6 nhóm chỉ báo chuẩn (`EMA`, `SMA`, `RSI`, `ATR`, dải Bollinger, kênh Donchian) và hành động vào/thoát lệnh. Bộ biên dịch tự động tính số nến khởi động và chặn mọi biểu thức truy cập dữ liệu tương lai.
* **Khớp lệnh chống nhìn trước trên nến ngày**: Chỉ chấp nhận các nến ngày đã đóng cửa (sau 15:00 giờ Việt Nam); mọi tín hiệu sinh ra tại giá đóng cửa phiên thứ *t* chỉ được chuyển thành lệnh chờ để khớp ở giá mở cửa phiên kế tiếp (*t+1*) khi có thanh khoản dương.
* **Quy tắc thị trường Việt Nam**: Bắt buộc giao dịch theo **lô chẵn 100 cổ phiếu**; tính đủ **phí mua 0,15%**, **phí bán và thuế chuyển nhượng 0,25%** cùng trượt giá mô phỏng (`bps`); tuân thủ chặt chu kỳ thanh toán **T+2.5** (trên dữ liệu nến ngày, cổ phiếu mua ở phiên *T* chỉ được bán sớm nhất kể từ giá mở cửa phiên **T+3**).
* **Kỷ luật AutoQuant Holdout**: Chia chuỗi lịch sử (tối đa 5 năm) thành 3 đoạn tách biệt thời gian là tập phát triển, tập kiểm định (có khoảng đệm chuyển tiếp 1 phiên) và tập ngoài mẫu Holdout (tối thiểu 40 phiên). Hệ thống chỉ cho phép cấu hình thắng cuộc ở tập kiểm định chạy **duy nhất một lần** trên Holdout; mọi nỗ lực chạy lại trên cùng kỳ Holdout đã khóa đều bị từ chối.

![Hình 2.5 - Quy trình bộ máy Backtest Quanta DSL và AutoQuant Holdout T+2.5](../assets/diagrams/06_backtest_pipeline.png)

### 2.5.5. Hệ thống chỉ số đánh giá hiệu năng đầu tư

Sau mỗi lượt backtest, hệ thống tính toán và xuất đầy đủ đường vốn đối chiếu với chiến lược mua và giữ (Buy & Hold), tỷ suất sinh lợi tổng và quy năm (CAGR), tỷ số Sharpe và Sortino (lấy lãi suất phi rủi ro tham chiếu 4,5%/năm), độ sụt giảm tối đa (Max Drawdown) kèm danh sách các đợt sụt giảm chi tiết, tỷ lệ thắng (Win Rate), hệ số lợi nhuận (Profit Factor) và nhật ký từng giao dịch.

---

## 2.6. Phân hệ đa tác tử sinh nội dung

### 2.6.1. Kiến trúc đa tác tử hai lớp

Để vừa đáp ứng khả năng kiểm chứng số liệu nghiêm ngặt trong các báo cáo định lượng, vừa bảo đảm tính linh hoạt khi trò chuyện theo ngữ cảnh người học, hệ thống áp dụng kiến trúc đa tác tử hai lớp như thể hiện ở **Hình 2.6**:

* **Lớp 1 — Tầng Kiểm soát & Đối chiếu bằng chứng (LangGraph Control Plane)**: Tổ chức thành đồ thị trạng thái gồm các bước tuần tự có điều kiện rẽ nhánh: *Kiểm tra an toàn & Ngân sách* → *Phân luồng tác vụ* → *Chuyên gia thu thập bằng chứng chỉ đọc* → *Bộ hậu kiểm đối chiếu số liệu* → *Phát hành tạo phẩm hoặc Thu hồi an toàn*. Bất kỳ sai lệch số liệu hay vi phạm giới hạn tài nguyên nào đều tự động ngắt luồng ngay lập tức.
* **Lớp 2 — Hệ Trợ lý Thực thi theo ngữ cảnh**: Bao gồm **5 Trợ lý Chuyên biệt thời gian thực** qua luồng SSE (Gia sư AI, Chuyên gia BCTC, Trợ lý Thị trường, Chuyên gia Tin tức, AI Quant Copilot) và cụm **Phòng Giao dịch 12 tác tử** mô phỏng quy trình nghiên cứu đầu tư chuyên nghiệp.

![Hình 2.6 - Kiến trúc hệ đa tác tử hai lớp của nền tảng Northstar Finance Lab](../assets/diagrams/05_ai_multi_agent_architecture.png)

### 2.6.2. Trạng thái chia sẻ và kiểm soát quyền công cụ

Trong đồ thị thực thi của Lớp 1, mọi tác tử chia sẻ một gói trạng thái đóng băng gồm danh tính phiên xác thực, bộ đếm 5 loại ngân sách tài nguyên (số bước suy luận, thời gian tối đa, số lượt gọi công cụ, số lượng token, trần chi phí), danh mục công cụ được cấp phép và kho bằng chứng thu thập được. Tác tử chỉ được sử dụng nhóm công cụ ở mức **chỉ đọc (READ)** trong quá trình thu thập dữ liệu; mọi đề xuất thay đổi dữ liệu đều phải qua bước xác nhận tường minh từ người dùng.

### 2.6.3. Grounding theo ngữ cảnh cho 5 trợ lý chuyên biệt và Phòng 12 tác tử

Mỗi trợ lý trong 5 chuyên gia SSE được nạp ngữ cảnh trực tiếp từ dữ liệu thật đang mở trên màn hình người dùng:
1. **AI Gia sư (`learn`)**: Nạp nội dung bài giảng, khóa học, kho sách/bài báo tìm kiếm FTS5; lọc các câu lệnh ép lộ đáp án và áp dụng phương pháp hỏi đáp gợi mở Socratic.
2. **Chuyên gia BCTC (`bctc`)**: Nạp bảng số liệu tài chính đa kỳ đã chuẩn hóa của doanh nghiệp đang xem cùng bộ công thức tỷ số chuẩn; bắt buộc nêu rõ đơn vị tính, kỳ báo cáo và phân biệt số liệu quý với lũy kế năm.
3. **Trợ lý Thị trường (`market`)**: Nạp ảnh chụp mới nhất của chỉ số VN-Index, độ rộng thị trường, giá các mã được nhắc tên trong câu hỏi và thống kê tỷ trọng danh mục giấy của tài khoản; luôn đính kèm khuyến cáo phi tư vấn mua/bán.
4. **Chuyên gia Tin tức (`news`)**: Nạp chi tiết bài báo đang đọc và các tin tức liên quan mới nhất từ cơ sở dữ liệu; buộc trích dẫn tên nguồn báo, thời điểm xuất bản và tách bạch thông tin xác thực với nhận định suy đoán.
5. **AI Quant Copilot (`quant`)**: Tự động tính toán trước các chỉ số kỹ thuật hiện tại trên chuỗi nến lịch sử của mã đang mở và đưa mọi đoạn mã chiến lược Quanta DSL gợi ý qua bộ kiểm tra cú pháp trước khi hiển thị cho người dùng.

Song song đó, **Phòng Giao dịch 12 tác tử** chia làm 4 nhóm chức năng: 4 chuyên viên phân tích (Thị trường, Tâm lý, Tin tức, Cơ bản), 3 nhà nghiên cứu tranh luận (Phe Tăng, Phe Giảm, Trưởng nhóm Nghiên cứu), 1 nhà giao dịch thực thi, 3 chuyên viên thẩm định rủi ro (Tích cực, Thận trọng, Trung lập) và 1 Giám đốc Danh mục ra kết luận cuối cùng.

### 2.6.4. Cơ chế hậu kiểm đối chiếu số liệu và chống ảo giác

Hệ thống kiểm soát ảo giác được thực thi nghiêm ngặt tại tầng hậu kiểm:
* Mọi đầu ra văn bản từ công cụ thu thập dữ liệu đều được bọc trong thẻ cô lập ngữ cảnh riêng trước khi đưa vào bước tổng hợp để ngăn chặn tấn công chèn lệnh gián tiếp (*indirect prompt injection*).
* Từng nhận định định lượng (*Claim*) phải khai báo tham chiếu bằng chứng (*Evidence Refs*); bộ kiểm tra tự động phân tích cú pháp số theo chuẩn dấu thập phân Việt Nam và quốc tế để đối chiếu khớp từng con số và đơn vị đo với dữ liệu gốc trong phạm vi dung sai `0,0001`.

### 2.6.5. Chống lặp, thử lại an toàn và từ chối khi thiếu bằng chứng

Mỗi lượt hỏi đáp đều gắn mã định danh duy nhất kèm dấu vân tay nội dung để tránh gọi lại mô hình AI khi mạng truyền trùng yêu cầu; đồng thời áp dụng cơ chế thử lại lùi thời gian khi dịch vụ upstream tạm bận. Trường hợp dữ liệu gốc không tồn tại (mã chứng khoán ảo, số liệu tương lai chưa công bố) hoặc không đủ bằng chứng đối chiếu, bộ hậu kiểm tự động **từ chối phát hành nhận định suy đoán** và thông báo rõ phạm vi dữ liệu bị thiếu cho người dùng.

---

## 2.7. Thiết kế giao diện dịch vụ (API) và truyền phát trực tuyến

### 2.7.1. Quy ước thiết kế và phân tầng dịch vụ

Các giao diện dịch vụ phía máy chủ được tổ chức theo phong cách RESTful phân tách rõ 4 nhóm truy cập: nhóm dịch vụ công khai theo 6 không gian làm việc, nhóm phân tích định lượng nâng cao, nhóm cá nhân hóa theo phiên người dùng và nhóm quản trị giám sát hệ thống. Toàn bộ dịch vụ cá nhân hóa đều xác thực danh tính hoàn toàn ở phía máy chủ từ mã phiên người dùng, hỗ trợ phân trang theo vị trí và theo con trỏ gắn với mốc chụp dữ liệu để giữ nhất quán khi bảng giá biến động.

### 2.7.2. Tổng quan các nhóm dịch vụ theo phân hệ

Bảng 2.6 tóm tắt vai trò của các nhóm dịch vụ nghiệp vụ chính (chi tiết đường dẫn kỹ thuật và mẫu dữ liệu trao đổi JSON được liệt kê đầy đủ ở **Phụ lục B**):

| Nhóm dịch vụ | Giao thức | Trách nhiệm nghiệp vụ chính |
| --- | --- | --- |
| **Hệ thống & Sức khỏe** | HTTP GET | Kiểm tra trạng thái hoạt động, sẵn sàng của cơ sở dữ liệu và độ tươi nguồn dữ liệu. |
| **Xác thực & Quyền riêng tư** | HTTP GET/POST | Đăng ký, đăng nhập mật khẩu/Google OAuth, xoay vòng mã phiên và lưu đồng thuận sử dụng. |
| **Trang chủ & Định hướng** | HTTP GET/POST | Vận hành luồng khảo sát đầu vào, hồ sơ người học và đề xuất hành động tiếp theo. |
| **Dữ liệu Thị trường & Danh mục** | HTTP GET/POST/DELETE | Cung cấp bảng giá VN30, bản đồ nhiệt, bộ lọc cổ phiếu, dữ liệu toàn cầu, Watchlist và đặt lệnh giấy. |
| **Học viện Learn Hub** | HTTP GET/POST | Truy xuất lộ trình học, tìm kiếm toàn văn FTS5, streaming sách PDF, trợ lý video và chấm Checkpoint. |
| **Phân tích BCTC** | HTTP GET/POST | Cung cấp báo cáo đa kỳ chuẩn hóa, buồng lái tỷ số, tải BCTC cá nhân và bài thực hành giảng viên. |
| **Tin tức & Lịch vĩ mô** | HTTP GET/POST/DELETE | Trả dòng tin tức cache-first, cụm tin, sức khỏe nguồn RSS, lịch sự kiện vĩ mô và nguồn Social. |
| **Định lượng & Hệ Đa tác tử** | HTTP POST / SSE | Chạy đánh giá rủi ro EOD, phát luồng hội thoại SSE 5 trợ lý chuyên biệt và xác nhận hành động. |
| **Simulation Lab & Phòng 12 Tác tử** | HTTP GET/POST/DELETE | Quản lý phiên bản Quanta DSL, chạy backtest, kích hoạt phiên tự động, AutoQuant Holdout và điều phối 12 tác tử. |
| **Quản trị & Giám sát (Admin)** | HTTP GET/POST | Theo dõi chỉ số KPI, nhật ký Trust & Safety, hiệu năng API và quy trình kiểm duyệt học liệu CMS. |

### 2.7.3. Giao thức truyền phát trực tuyến (SSE)

Cơ chế trò chuyện với 5 trợ lý chuyên biệt sử dụng giao thức **Server-Sent Events (SSE)** với bộ đệm proxy bị vô hiệu hóa để chữ xuất hiện mượt mà theo thời gian thực. Mỗi lượt phản hồi gồm 3 sự kiện chuẩn: sự kiện khởi tạo (`meta`) thông báo mô hình và ngữ cảnh sử dụng; chuỗi sự kiện tăng dần (`delta`) đẩy từng đoạn văn bản đang sinh; và sự kiện hoàn tất (`done`) chỉ phát ra sau khi toàn bộ lượt hội thoại đã được lưu an toàn vào cơ sở dữ liệu, bảo đảm không lưu dữ liệu dở dang nếu kết nối bị ngắt đột ngột.

### 2.7.4. Chuẩn hóa mã trạng thái và xử lý suy giảm

Hệ thống sử dụng nhất quán các mã phản hồi chuẩn: `401` (chưa xác thực), `404` (không tìm thấy tài nguyên thuộc tài khoản), `409` (xung đột phiên bản hội thoại hoặc vi phạm khóa Holdout), `422` (sai hợp đồng dữ liệu đầu vào hoặc lỗi cú pháp chiến lược), `429` (vượt giới hạn tần suất yêu cầu) và `503` (dịch vụ nền chưa sẵn sàng). Riêng trạng thái dữ liệu nguồn bị chậm hoặc gián đoạn vẫn trả về kết quả đệm (`200 OK`) kèm nhãn cảnh báo độ tươi để duy trì tính khả dụng liên tục.

---

## 2.8. Thiết kế giao diện và trải nghiệm người dùng

### 2.8.1. Hệ thống thiết kế nhất quán (Design System)

Giao diện người dùng được chuẩn hóa trên hai tầng biến thiết kế CSS (*Design Tokens*) đồng bộ:
1. **Tầng Giao diện Chung**: Sử dụng phông chữ hiện đại tối ưu tiếng Việt (*Inter* và *Be Vietnam Pro*), kết hợp phông đơn cách (*JetBrains Mono*) ở chế độ chữ số thẳng hàng (`tabular-nums`) để các cột số tiền, khối lượng và tỷ lệ % trên bảng BCTC hay bảng giá không bị xô lệch khi cập nhật. Màu nhận diện chủ đạo là tông xanh ngọc lục bảo (*Teal*) đi kèm hệ màu ngữ nghĩa cho lãi/lỗ và thang khoảng cách 8 bậc thống nhất.
2. **Tầng Buồng lái Giao dịch & Biểu đồ**: Bảng màu chuyên biệt cho biểu đồ nến `Lightweight Charts v5`, sổ lệnh mô phỏng, trình soạn thảo `Quanta Studio` và cửa sổ chat AI nổi, phân tách rõ màu nền đồ thị, đường lưới, nến tăng/giảm và thanh khối lượng.

### 2.8.2. Điều hướng, trực quan hóa và nguyên tắc hiển thị trung thực

Thanh điều hướng chính liên kết trực tiếp tới 6 không gian làm việc cốt lõi; riêng `Simulation Lab` tổ chức theo các phân khu chuyên sâu (Giao dịch giấy, Theo dõi phiên tự động, Quanta Studio, AutoQuant Nghiên cứu và Phòng Giao dịch 12 Tác tử). Về mặt trực quan hóa, hệ thống dùng `Lightweight Charts v5` cho biểu đồ nến tài chính, `D3 Hierarchy` xử lý trên luồng Web Worker cho Bản đồ nhiệt toàn thị trường và `Three.js` dựng cảnh 3D tương tác cho Phòng Giao dịch 12 Tác tử *(xem ảnh chụp màn hình thực tế tại Phụ lục E)*.

Mọi màn hình đều tuân thủ nguyên tắc hiển thị trung thực: giá trị khuyết thiếu được biểu diễn bằng ký tự gạch ngang (`—`) thay vì điền số `0`; khi dữ liệu bị trễ, thanh trạng thái công bố rõ thời điểm chốt số liệu gần nhất; các trạng thái rỗng luôn kèm hướng dẫn thao tác khởi tạo cụ thể. Hệ thống hỗ trợ chuyển đổi mượt mà hai chế độ **Sáng / Tối** và bố cục đáp ứng tự động (responsive) giữa màn hình máy tính rộng và thiết bị di động.

---

## 2.9. Tổng hợp xây dựng 6 không gian chức năng

### 2.9.1. Không gian Thị trường & Danh mục
Cung cấp cái nhìn toàn cảnh thị trường chứng khoán Việt Nam và thế giới thông qua bản đồ nhiệt phân ngành theo vốn hóa, bảng sàng lọc cổ phiếu đa tiêu chí, hồ sơ doanh nghiệp (cơ cấu cổ đông, ban lãnh đạo) cùng tính năng Watchlist và sổ đặt lệnh mô phỏng gắn chặt với quyền sở hữu từng tài khoản.

### 2.9.2. Không gian Phân tích BCTC & Thực hành chỉ số
Kết hợp giữa phân tích doanh nghiệp niêm yết (bảng cân đối, kết quả kinh doanh, lưu chuyển tiền tệ đa kỳ, đánh giá chất lượng tài chính và so sánh cùng ngành) với Phòng Lab thực hành giúp sinh viên tự kiểm chứng công thức tính tỷ số, viết phân tích cá nhân và nhận đánh giá từ giảng viên. Hỗ trợ tải lên tệp BCTC riêng để phân tích độc lập.

### 2.9.3. Không gian Học viện Learn Hub
Tích hợp trình đọc sách PDF trực tuyến tốc độ cao, trình phát bài giảng video kèm hỏi đáp theo mốc thời gian, bài kiểm tra Checkpoint chấm điểm bảo mật phía máy chủ và công cụ tìm kiếm toàn văn FTS5 kết nối trực tiếp kho bài báo nghiên cứu tài chính định lượng.

### 2.9.4. Hệ trợ lý AI chuyên biệt theo ngữ cảnh
Năm trợ lý chuyên biệt được nhúng đồng nhất vào góc làm việc tương ứng của từng không gian chức năng, cho phép người dùng đặt câu hỏi ngay tại bối cảnh dữ liệu đang xem với phản hồi truyền phát trực tuyến có trích dẫn nguồn và giữ nguyên tắc sư phạm không tiết lộ đáp án thi.

### 2.9.5. Không gian Tin tức, Social và Lịch vĩ mô
Tổng hợp dòng tin tài chính đã khử trùng lặp, phân cụm sự kiện nóng và chấm điểm tác động theo thị trường; đi kèm Lịch kinh tế vĩ mô quốc tế và không gian theo dõi mạng xã hội cho phép người dùng tự đăng ký nguồn tin quan tâm.

### 2.9.6. Không gian Mô phỏng Simulation Lab
Hợp nhất toàn bộ chuỗi thực hành định lượng: từ **Paper Trading** đặt lệnh trực tiếp trên biểu đồ nến, **Quanta Studio** viết và thử nghiệm chiến lược Quanta DSL theo luật `T+2.5`, đến **AutoQuant** tối ưu và kiểm định ngoài mẫu Holdout, kích hoạt **Phiên giao dịch giấy tự động** và điều phối **Phòng Giao dịch 12 Tác tử** 3D.

### 2.9.7. Bảng tổng hợp đối chiếu 6 không gian chức năng

Bảng 2.7 tổng kết mối liên kết giữa 6 không gian làm việc, nhóm người dùng, dịch vụ nghiệp vụ, thực thể dữ liệu chính và hình ảnh minh họa thực tế:

| Không gian làm việc | Đối tượng chính | Nhóm dịch vụ xử lý | Thực thể dữ liệu chính | Hình minh họa |
| --- | --- | --- | --- | --- |
| **1. Trang chủ** | Sinh viên, Nhà đầu tư | Khảo sát định hướng, Đề xuất hành động | Hồ sơ người học, Thẻ đề xuất, Phản hồi | Hình E.1 |
| **2. Learn Hub** | Sinh viên, Giảng viên | Lộ trình học, Đọc sách, Trợ lý video, Checkpoint, Gia sư AI | Khóa học, Sách, Bài báo, Chỉ mục FTS5, Biên nhận điểm | Hình E.4 |
| **3. Phân tích BCTC** | Sinh viên, Nhà đầu tư, Giảng viên | BCTC chuẩn hóa, Tải lên riêng, Lab tỷ số, Chuyên gia BCTC | Chuỗi kỳ BCTC, Bản ghi chứng cứ, Ghi chú thực hành | Hình E.3, E.9 |
| **4. Thị trường & Danh mục** | Nhà đầu tư, Sinh viên | Bảng giá VN/Toàn cầu, Sàng lọc, Watchlist, Đặt lệnh, Trợ lý Thị trường | Danh mục theo dõi, Tài khoản tiền ảo, Lệnh & Vị thế | Hình E.2 |
| **5. Tin tức & Vĩ mô** | Nhà đầu tư, Sinh viên | Dòng tin cache-first, Cụm sự kiện, Lịch vĩ mô, Social, Chuyên gia Tin tức | Bài báo chuẩn hóa, Sức khỏe nguồn, Nguồn Social | Hình E.5 |
| **6. Simulation Lab** | Nhà đầu tư | Quanta DSL, Backtest T+2.5, AutoQuant Holdout, Phiên tự động, Phòng 12 Tác tử, Quant AI | Phiên bản chiến lược, Kết quả Backtest, Nghiên cứu Holdout, Lượt chạy AI | Hình E.6, E.7, E.8 |

---

## 2.10. Bảo mật, triển khai và vận hành

### 2.10.1. Phiên đăng nhập và cô lập dữ liệu theo tài khoản

Mọi hoạt động xác thực (đăng ký, đăng nhập mật khẩu hoặc Google OAuth) đều cấp mã phiên lưu tập trung ở phía máy chủ kèm thời hạn hiệu lực và khả năng xoay vòng phiên. Toàn bộ dữ liệu cá nhân — từ danh mục giao dịch giấy, mã chứng khoán theo dõi, kịch bản nghiên cứu Quanta đến lịch sử hội thoại AI và phòng tranh luận Trading Office — đều được truy vấn lọc theo danh tính giải mã tại máy chủ, loại bỏ hoàn toàn nguy cơ truy cập chéo giữa hai tài khoản.

### 2.10.2. Bảo vệ cổng dịch vụ, giới hạn tải và an toàn bí mật

* **Bảo vệ lớp quản trị (Fail-Closed)**: Các dịch vụ quản trị và tính toán nâng cao được khóa chặt bằng cơ chế kiểm tra khóa API/Access Token theo phép so sánh thời gian hằng số nhằm chống tấn công dò timing.
* **Giới hạn tần suất (Rate Limiting)**: Áp dụng bộ đếm cửa sổ trượt an toàn đa luồng (`60 lượt/60 giây`) cho các nhóm thao tác đăng nhập, tải tệp, đọc sách và hỏi đáp AI để ngăn lạm dụng tài nguyên.
* **Bảo vệ khóa bí mật & CORS**: Khóa API của nhà cung cấp dữ liệu và mô hình ngôn ngữ lớn được quản lý qua biến môi trường, tuyệt đối không đưa vào mã nguồn hay image đóng gói; các thành phần ghi nhật ký tự động che mờ thông tin nhạy cảm và thông tin định danh cá nhân (PII).

### 2.10.3. Nhật ký truy vết ba tầng

Hệ thống ghi vết đầy đủ tại ba tầng: (1) nhật ký thực thi đa tác tử và xác nhận hành động ghi; (2) nhật ký kiểm toán an toàn AI (Trust & Safety) lưu lại các lớp phòng vệ đã kích hoạt, cảnh báo phi tư vấn được chèn và trạng thái độ tươi dữ liệu tại thời điểm trả lời; và (3) nhật ký giám sát yêu cầu HTTP chậm hoặc lỗi để tổng hợp chỉ số sức khỏe vận hành.

### 2.10.4. Đóng gói đa dịch vụ bằng Docker Compose

Nền tảng được đóng gói sẵn sàng triển khai qua **Docker Compose** gồm các dịch vụ tách biệt đặc quyền:
* **Dịch vụ Ứng dụng chính**: Chạy máy chủ web FastAPI phục vụ cả API lẫn gói giao diện tĩnh đã biên dịch, kết nối tệp cơ sở dữ liệu SQLite bền vững và kiểm tra sức khỏe định kỳ mỗi 30 giây.
* **Dịch vụ Phòng Giao dịch Đa tác tử**: Vận hành cụm 12 tác tử trong container độc lập dưới người dùng không có đặc quyền hệ thống (`cap_drop`), giao tiếp an toàn với máy chủ chính qua kênh nội bộ dùng chung.
* **Dịch vụ Thu thập nền (Social/News Worker)**: Chạy tiến trình thu thập tin tức và mạng xã hội tách biệt tài nguyên, giới hạn xoay vòng tệp nhật ký để vận hành dài ngày không tràn bộ nhớ.

### 2.10.5. Quy trình khởi tạo dữ liệu và nạp hệ thống lần đầu

Hệ thống chuẩn hóa bộ lệnh khởi tạo nhanh phục vụ tái lập môi trường nghiên cứu: (1) thiết lập biến môi trường cấu hình đường dẫn dữ liệu và khóa LLM; (2) nạp danh sách mã chứng khoán, tổng hợp chuỗi dữ liệu EOD – vĩ mô, huấn luyện hoặc nạp mô hình định lượng, đồng bộ kho BCTC và chỉ mục học liệu FTS5; (3) khởi chạy cụm dịch vụ bằng Docker Compose hoặc môi trường cục bộ *(chi tiết từng lệnh cài đặt được cung cấp ở Phụ lục G)*.

### 2.10.6. Giám sát sức khỏe và chẩn đoán sự cố vận hành

* **Theo dõi chủ động**: Các điểm kiểm tra sức khỏe xác nhận tình trạng cơ sở dữ liệu, độ trễ phản hồi trung bình, tỷ lệ lỗi và trạng thái từng nguồn thu thập tin tức/bảng giá.
* **Phương án xử lý sự cố thường gặp**: Hệ thống phân biệt rõ lỗi thiếu tập dữ liệu nền (hướng dẫn chạy bước nạp EOD), lỗi mất kết nối dịch vụ 12 tác tử (kiểm tra trạng thái container phụ trợ) và trạng thái bảng giá chuyển sang dùng bộ nhớ đệm khi mạng tới nhà cung cấp miễn phí bị gián đoạn.

---

**Kết chương 2** — Chương 2 đã hoàn chỉnh đặc tả phân tích yêu cầu cho 6 không gian làm việc, thiết kế kiến trúc 5 tầng phân lớp rõ ranh giới, mô hình hóa cơ sở dữ liệu SQLite WAL + FTS5, quy trình xử lý dữ liệu không nghẽn SWR, bộ lõi định lượng kết hợp Backtest/AutoQuant tuân thủ quy chế `T+2.5` Việt Nam và kiến trúc đa tác tử AI hai lớp có hậu kiểm bằng chứng. Toàn bộ các bản thiết kế này là cơ sở trực tiếp để triển khai đánh giá thực nghiệm định lượng, kiểm thử tác tử và đo kiểm hiệu năng ở Chương 3.
