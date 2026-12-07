## PHỤ LỤC E — BỘ ẢNH CHỤP GIAO DIỆN THỰC TẾ HỆ THỐNG

Phụ lục này tổng hợp 09 ảnh chụp giao diện thực tế của hệ thống **Northstar Finance Intelligence Lab** được thu thập tự động bằng Playwright Chromium (độ phân giải `1440×900`, `deviceScaleFactor: 2`, giao diện tối mặc định của ứng dụng) khi kết nối trực tiếp tới máy chủ vận hành tại `http://localhost:8000`. Toàn bộ dữ liệu hiển thị (chỉ số thị trường, bảng giá, báo cáo tài chính doanh nghiệp, dòng tin tức, dữ liệu nến lịch sử và phản hồi Trợ lý AI) đều là dữ liệu thực tế từ hệ thống sau khi xác thực phiên người dùng.

### E.1. Trang chủ — Cổng điều hướng và Trình diễn không gian làm việc

![Hình E.1 - Trang chủ Northstar Finance Intelligence Lab](../assets/screenshots/01_home_dashboard.png)

* **Định tuyến**: `/home` (`HomePage.jsx`).
* **Mô tả hiển thị**: Màn hình mở đầu sử dụng bố cục Hero toàn khung nhìn với thông điệp *"Mở góc nhìn. Hiểu bản chất."* cùng hai nút hành động chính (*Vào không gian học tập* và *Khám phá Northstar Edu*). Thanh điều hướng phía trên hiển thị thương hiệu *Northstar Finance · Intelligence Lab*, các lối vào nhanh (`Learn Hub`, `BCTC`, `Thị trường (VN30)`, `+ Mở rộng`), nút chuyển giao diện sáng/tối, nút nâng cấp Pro và trạng thái tài khoản đã đăng nhập. Phía dưới màn hình bố trí bộ chọn nhanh doanh nghiệp minh họa (`FPT`, `HPG`, `VCB`) để chuyển tiếp sang phần trình diễn sản phẩm.

---

### E.2. Thị trường & Bản đồ nhiệt toàn thị trường (Market Overview & Heatmap)

![Hình E.2 - Thị trường và Bản đồ nhiệt toàn thị trường](../assets/screenshots/02_market_heatmap.png)

* **Định tuyến**: `/markets` (`MarketPortfolioPage.jsx` → `GlobalTerminalPage.jsx` → `MarketOverviewTab.jsx`).
* **Mô tả hiển thị**: Không gian *Thị trường (VN30)* cung cấp 8 tab chức năng (`Tổng quan`, `Cổ phiếu`, `Watchlist`, `Chỉ số`, `Phái sinh`, `Tài sản số`, `Lệnh giấy`, `Danh mục`) kèm nút *Trợ lý Thị trường*. Trên tab `Tổng quan`, hệ thống hiển thị thanh chỉ số chính (`VN-INDEX` 1.659,55 điểm; `VN30` 1.766,97 điểm; `HNX` 225,67 điểm; `UPCOM` 120,43 điểm) kèm đồ thị sparkline 1 tháng, thanh *Nhịp thị trường* (358 mã tăng / 241 tham chiếu / 315 giảm; tổng GTGD 9.866,57 tỷ đồng) và **Bản đồ thị trường (Treemap SVG)** phân cụm theo ngành (*Tài chính*, *Bất động sản*, *Công nghiệp*, *Dịch vụ tiêu dùng*, *Công nghệ* với `FPT +2,63%`, *Nguyên vật liệu*, *Dầu khí*) theo thang màu biến động từ `≤ -7%` đến `≥ +3%`.

---

### E.3. Phân tích Báo cáo tài chính doanh nghiệp (BCTC Lab — Mã FPT)

![Hình E.3 - Phân tích Báo cáo tài chính doanh nghiệp FPT](../assets/screenshots/03_bctc_analysis.png)

* **Định tuyến**: `/bctc` (`GuidedInvestingPage.jsx` → `BctcLabPage.jsx`).
* **Mô tả hiển thị**: Thanh công cụ trên cùng cho phép tra cứu mã doanh nghiệp (`FPT`), lưu workbook, mở công cụ phụ trợ, phóng toàn màn hình hoặc gọi *Trợ lý BCTC*. Bảng số liệu chuẩn hóa trình bày 6 nhóm nội dung (`Kết quả kinh doanh`, `Cân đối kế toán`, `Lưu chuyển tiền tệ`, `Chỉ số`, `Kịch bản`, `Ghi chú`) với nút chuyển kỳ *Năm / Quý* và đơn vị *Tỷ đồng*. Với `FPT`, bảng hiển thị chuỗi dữ liệu 9 kỳ liên tiếp (`2018 – 2026`, trong đó `2026` được gắn nhãn `Q1, Q2, Q3` để tránh nhầm lẫn khi so với cả năm), kèm 3 biểu đồ *Xu hướng tài chính* bên dưới (*Doanh thu*, *Lợi nhuận*, *Biên lợi nhuận*).

---

### E.4. Học viện Tài chính & Định lượng (Learn Hub)

![Hình E.4 - Học viện Learn Hub](../assets/screenshots/04_learn_hub.png)

* **Định tuyến**: `/learn` (`LearningHomePage.jsx`).
* **Mô tả hiển thị**: Giao diện học tập tổ chức theo 3 phân khu (*Khóa học*, *Sách & Tài liệu*, *Kệ sách của tôi*) kèm thanh tìm kiếm và bộ lọc trình độ (*Cơ bản*, *Trung bình*, *Nâng cao*). Danh mục hiển thị trực quan 10 khóa học theo dạng thẻ gồm ảnh bìa, thời lượng, giảng viên/nguồn học liệu, số bài học và nút lưu dấu trang (ví dụ: *Thị trường Chứng khoán & Kỹ thuật Giao dịch*, *Kinh tế Vĩ mô & Chu kỳ Tiền tệ Toàn cầu*, *Đọc hiểu & Bóc tách Báo cáo Tài chính*, *Định giá Doanh nghiệp & Đầu tư Giá trị*). Góc dưới phải tích hợp nút truy cập nhanh Gia sư AI hỗ trợ học tập.

---

### E.5. Tin tức Tài chính & Phân tích Ngữ cảnh (News Intelligence Desk)

![Hình E.5 - Tin tức tài chính và phân tích bối cảnh](../assets/screenshots/05_news_intelligence.png)

* **Định tuyến**: `/news` (`NewsPage.jsx`; liên kết chéo sang `/news/social` và `/news/economic-calendar`).
* **Mô tả hiển thị**: Màn hình chia đôi theo mô hình *Discovery – Reader*:
  * **Cột trái (Khám phá)**: Cụm *Tin nổi bật toàn cầu* theo chu kỳ (`Ngày`, `Tuần`, `Tháng`) và *Dòng tin* (24/326 tin hiển thị theo các nhóm *Tất cả*, *Vĩ mô*, *Thị trường*, *Hàng hóa*, *Số*, *Pháp lý*, *Địa chính trị*, *Công nghệ*, *Doanh nghiệp*, *Cá nhân*, *Rủi ro*), đi kèm bộ lọc góc nhìn (*Thị trường VN*, *Vĩ mô toàn cầu*, *Tác động chéo*).
  * **Cột phải (Đọc & Phân tích)**: Hiển thị chi tiết bài đang đọc gồm nguồn xuất bản, thời điểm, nhãn sắc thái, khối *Tóm tắt & Luận điểm*, *Thông tin phân loại* (điểm ưu tiên đọc `53/100`), và thẻ *Thị trường & Ngành ảnh hưởng* (*Ngân hàng*, *Lãi suất*).

---

### E.6. Simulation Lab — Giao dịch giấy mô phỏng (Paper Trading)

![Hình E.6 - Simulation Lab chế độ Paper Trading](../assets/screenshots/06_simlab_paper_trading.png)

* **Định tuyến**: `/simulation-lab?mode=paper` (`SimulationLabWorkspace.jsx` → `SimLabPaperDesk.jsx`).
* **Mô tả hiển thị**: Giao diện thực hành giao dịch mô phỏng theo quy chuẩn thị trường Việt Nam (`VN Market · T+2.5 · Phí 0,15%`, lô chẵn `100 cp`). Vùng trung tâm hiển thị biểu đồ nến tương tác (Lightweight Charts v5) của mã `FPT` khung `1D` kèm thanh công cụ vẽ kỹ thuật, chỉ báo và chế độ `Replay`. Cột bên phải là *Phiếu lệnh* cho phép chọn *Mua / Bán*, loại lệnh (`MP · Giá thị trường`), khối lượng theo lô 100 (`25%`, `50%`, `75%`, `100%`), theo dõi *Tiền khả dụng* (`100.000.000 đ`), ước tính giá trị lệnh (`4.680.000 đ`), phí giao dịch (`7.020 đ`) và tổng thanh toán (`4.687.020 đ`) trước khi nhấn *Đặt mua mô phỏng*.

---

### E.7. Simulation Lab — Quanta Studio & Kiểm thử chiến lược (Backtest)

![Hình E.7 - Simulation Lab chế độ Quanta Studio và Backtest](../assets/screenshots/07_simlab_quanta_studio.png)

* **Định tuyến**: `/simulation-lab?mode=studio` (`SimulationLabWorkspace.jsx` → `QuantaStudioDesk.jsx`).
* **Mô tả hiển thị**: Môi trường viết mã và kiểm thử chiến lược định lượng với ngôn ngữ miền **Quanta DSL**. Bên trái là đồ thị giá `FPT` (4.975 nến `1D`) đánh dấu trực tiếp các điểm *Mua* (mũi tên xanh) và *Thoát* (mũi tên đỏ) cùng đường `Fast EMA`, `Slow EMA` và khung phụ chỉ báo `RSI` / `Drift`; thanh trạng thái dưới hiển thị kết quả chiến lược `Aurora Liquidity Pulse v2` (`+6,25% · 22 lệnh`). Bên phải là trình soạn thảo Quanta DSL có kiểm tra cú pháp tức thời (nhãn `Hợp lệ`), phân chia các khối `params:`, `detect:`, `score:`, `act:` và hỗ trợ phím tắt `Ctrl+Enter` để chạy backtest.

---

### E.8. Simulation Lab — AutoQuant & Kiểm định ngoài mẫu (Out-of-Sample Research)

![Hình E.8 - Simulation Lab chế độ AutoQuant kiểm định ngoài mẫu](../assets/screenshots/08_simlab_autoquant.png)

* **Định tuyến**: `/simulation-lab?mode=research` (`SimulationLabWorkspace.jsx` → `AutoQuantWorkspace.jsx`).
* **Mô tả hiển thị**: Phân hệ *Nghiên cứu chiến lược* tự động tìm kiếm và kiểm định giả thuyết giao dịch theo quy trình tách tập huấn luyện và tập kiểm định ngoài mẫu (*Out-of-Sample*). Cấu hình thực nghiệm trên mã `FPT` sử dụng giai đoạn phát triển từ `01/01/2024`, mốc bắt đầu ngoài mẫu `01/01/2025`, kết thúc `31/12/2025`, vốn `100.000.000 đ` và trượt giá `5 bps`. Kết quả sinh ý tưởng từ dữ liệu huấn luyện (đã xét 60 cặp điều kiện) xuất ra các quy tắc tường minh như *"Độ lệch EMA20 thấp + ATR14 trên giá thấp"* (lợi suất 5 phiên `+4,46%`, vượt mức nền `+2,96 điểm %`, kiểm định ngoài mẫu với quy tắc đã khóa đạt `+0,48 điểm %` qua 16 lần kích hoạt) kèm liên kết chuyển mã Quanta DSL tương ứng.

---

### E.9. Trợ lý AI Chuyên biệt theo ngữ cảnh (Specialist AI Chat)

![Hình E.9 - Trợ lý AI chuyên biệt phân tích BCTC FPT](../assets/screenshots/09_ai_specialist_chat.png)

* **Định tuyến**: Hộp thoại `SpecialistChat` mở trực tiếp trên `/bctc` (tác nhân `bctc`, ngữ cảnh `FPT · 2026`).
* **Mô tả hiển thị**: Khi kích hoạt *Trợ lý BCTC* từ màn hình phân tích báo cáo tài chính của `FPT`, tác nhân AI tự động nhận ngữ cảnh đang mở (`FPT · năm 2026 · đơn vị gốc VND`) và hỗ trợ các câu hỏi gợi ý. Với truy vấn thực tế *"Hướng dẫn tôi đọc báo cáo đang mở"*, hệ thống trả lời qua luồng SSE (Server-Sent Events) có cấu trúc rõ ràng: cảnh báo ngay phạm vi số liệu 2026 mới chỉ gồm `Q1–Q3 (9 tháng lũy kế)` để tránh so sánh sai lệch với cả năm 2025, đồng thời bóc tách chính xác các chỉ tiêu cốt lõi từ bảng số liệu đang hiển thị (*Doanh thu* `40.023 tỷ đồng`, *Lợi nhuận gộp* `12.789 tỷ đồng` – biên gộp `31,95%`, *Lợi nhuận hoạt động* `8.660 tỷ đồng` – biên hoạt động `21,64%`, *LNST* `7.776 tỷ đồng`) kèm lưu ý kiểm tra thêm dòng tiền và thuyết minh nợ vay.
