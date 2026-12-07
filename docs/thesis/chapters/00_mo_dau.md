# PHẦN MỞ ĐẦU

## 1. Lý do chọn đề tài

Thị trường chứng khoán Việt Nam vẫn mang đặc trưng của một thị trường cận biên đang trong lộ trình nâng hạng: quy mô thanh khoản phân hóa mạnh theo nhóm ngành, tỷ trọng giao dịch của nhà đầu tư cá nhân chiếm áp đảo và diễn biến chỉ số chung đặc biệt nhạy cảm trước các cú sốc kinh tế vĩ mô. Theo số liệu của Tổng công ty Lưu ký và Bù trừ chứng khoán Việt Nam (VSDC), số lượng tài khoản giao dịch chứng khoán trên thị trường đã tăng từ gần 9,3 triệu tài khoản vào cuối năm 2024 (trong đó nhà đầu tư cá nhân trong nước chiếm hơn 99%) lên vượt mốc 11,7 triệu tài khoản vào cuối năm 2025 [28]. Song song với sự mở rộng nhanh về số lượng người tham gia, các biến động từ tỷ giá USD/VND, mặt bằng lãi suất điều hành của Ngân hàng Nhà nước (SBV), chỉ số giá tiêu dùng (CPI) và tốc độ giải ngân vốn đầu tư trực tiếp nước ngoài (FDI) thường tạo ra các nhịp điều chỉnh ngắn hạn đột ngột trên chỉ số VN-Index, khiến việc đánh giá rủi ro chỉ dựa trên quan sát giá đơn thuần trở nên thiếu cơ sở.

Trong bối cảnh đó, các mô hình học máy định lượng có khả năng khai thác đồng thời tín hiệu kỹ thuật và chuỗi biến vĩ mô, song lại tồn tại một khoảng cách lớn với nhà đầu tư cá nhân và người học tài chính. Phần lớn mô hình dự báo hiện đại vận hành như một "hộp đen", chỉ xuất ra xác suất hoặc tín hiệu mua/bán mà không giải thích yếu tố nào đang chi phối mức rủi ro, không gắn với dữ liệu gốc để kiểm tra lại. Ngược lại, khi các công cụ trí tuệ nhân tạo tạo sinh (LLM) được tích hợp vào ứng dụng tài chính theo hướng hội thoại tự do, chúng dễ phát sinh hiện tượng "ảo giác số liệu" (*hallucination*) — tự suy diễn con số, nhầm lẫn kỳ báo cáo tài chính hoặc đưa ra nhận định thiếu căn cứ kiểm chứng.

Bên cạnh khoảng cách về tính minh bạch, thị trường công cụ hiện nay còn thiếu một môi trường học tập và thực hành hợp nhất cho sinh viên ngành tài chính, giảng viên và nhà đầu tư mới. Người học thường phải chuyển đổi rời rạc giữa nhiều công cụ: đọc giáo trình ở một nơi, xem bảng giá ở một nền tảng khác, tự viết mã kiểm thử chiến lược trên môi trường cục bộ và sử dụng chatbot tách rời với dữ liệu thật. Khi chạy kiểm thử chiến lược (backtest) trên dữ liệu cổ phiếu Việt Nam, nhiều công cụ phổ thông thậm chí bỏ qua các ràng buộc nghiệp vụ đặc thù như quy tắc lô chẵn 100 cổ phiếu, chi phí giao dịch thực tế hay chu kỳ thanh toán `T+2.5`, dẫn đến kết quả mô phỏng sai lệch nghiêm trọng so với thực tế khớp lệnh [44], [47].

Từ những vấn đề thực tiễn và học thuật nêu trên, đề tài **"Nghiên cứu và xây dựng nền tảng phân tích rủi ro định lượng, học tập tài chính và hệ đa tác tử kiểm chứng Northstar Finance Lab"** mang tính cấp thiết rõ rệt. Hệ thống hướng tới thu hẹp khoảng cách giữa mô hình định lượng phức tạp và nhu cầu tiếp cận minh bạch của người học, đặt nền móng cho một kiến trúc hợp nhất: dự báo rủi ro có kiểm định ngoài mẫu, giải thích kết quả bằng trí tuệ nhân tạo giải thích được (XAI), sinh nội dung có đối chiếu bằng chứng và cung cấp không gian mô phỏng bám sát cấu trúc thị trường Việt Nam.

## 2. Mục tiêu nghiên cứu

Đề tài xác lập năm mục tiêu nghiên cứu cụ thể và có thể kiểm chứng thông qua sản phẩm phần mềm cùng bộ dữ liệu thực nghiệm:

- **Mục tiêu 1:** Xây dựng pipeline thu thập, chuẩn hóa và lưu trữ dữ liệu thị trường chứng khoán Việt Nam cùng các chuỗi vĩ mô (tỷ giá, lãi suất, lạm phát, FDI), báo cáo tài chính, tin tức và học liệu theo hướng tái lập được, công bố rõ nguồn và độ tươi dữ liệu.
- **Mục tiêu 2:** Xây dựng lõi định lượng dự báo rủi ro đa chân trời (`1w`, `2w`, `1m`) kết hợp kinh tế lượng (VAR) và học máy (Gradient Boosting, GARCH, HMM), tích hợp giải thích đặc trưng bằng TreeSHAP và xây dựng bộ máy backtest/AutoQuant hỗ trợ kiểm định ngoài mẫu (*Holdout*) tuân thủ ràng buộc giao dịch Việt Nam.
- **Mục tiêu 3:** Xây dựng hệ đa tác tử (Multi-Agent System) gồm lớp pipeline kiểm chứng có cấu trúc trên LangGraph và lớp trợ lý chuyên biệt theo ngữ cảnh, bảo đảm mọi nhận định định lượng phát hành đều gắn tham chiếu bằng chứng (*evidence refs*) và được hậu kiểm số liệu để hạn chế ảo giác.
- **Mục tiêu 4:** Xây dựng nền tảng web tích hợp sáu không gian làm việc thống nhất gồm: Trang chủ (Home), Học viện (Learn Hub), Phân tích Báo cáo tài chính (BCTC), Thị trường & Danh mục (Market & Portfolio), Tin tức – Social – Lịch vĩ mô (News), và Phòng thí nghiệm mô phỏng (Simulation Lab với Quanta Studio DSL, AutoQuant Holdout, Paper Trading và Trading Office 3D).
- **Mục tiêu 5:** Đánh giá toàn diện hệ thống bằng thực nghiệm định lượng ngoài mẫu (trên chỉ số VN-Index và các cổ phiếu đại diện như FPT, HPG, VCB), kiểm thử chất lượng sinh nội dung của phân hệ tác tử và kiểm thử hành vi đầu-cuối qua API và giao diện trình duyệt.

## 3. Đối tượng và phạm vi nghiên cứu

### 3.1. Đối tượng nghiên cứu

Đối tượng nghiên cứu của đề tài bao gồm: (1) kiến trúc hệ thống phần mềm phân tích và giáo dục tài chính đa phân hệ; (2) các mô hình kinh tế lượng, học máy và phương pháp giải thích SHAP áp dụng cho dự báo rủi ro thị trường; (3) cơ chế điều phối và kiểm chứng dữ liệu của hệ đa tác tử LLM; và (4) bộ quy tắc khớp lệnh mô phỏng chiến lược trên thị trường chứng khoán Việt Nam.

### 3.2. Phạm vi nghiên cứu

- **Phạm vi dữ liệu:** Tập trung vào cổ phiếu niêm yết trên thị trường chứng khoán Việt Nam (HOSE, HNX, UPCoM, trong đó thực nghiệm đối chứng sâu trên VN-Index và các mã thanh khoản cao như FPT, HPG, VCB), dữ liệu nến giá cuối ngày (EOD OHLCV), dữ liệu báo cáo tài chính theo quý/năm, các biến vĩ mô chủ chốt (tỷ giá USD/VND, lãi suất điều hành SBV, CPI, FDI), luồng tin tức tài chính RSS và kho học liệu tài chính mở.
- **Phạm vi chức năng:** Hệ thống hiện thực hóa đầy đủ sáu không gian làm việc gồm Trang chủ điều phối, Learn Hub (khóa học, trình đọc PDF/sách, bài báo nghiên cứu tìm kiếm qua FTS5, phòng luyện thi theo cấu trúc CFA Level I), Phân tích BCTC, Thị trường & Danh mục (bảng giá, treemap vốn hóa, đồ thị nến, bộ lọc), Tin tức & Lịch vĩ mô (thu thập RSS có conditional HTTP cache, giữ nguyên nguồn ảnh), và Simulation Lab (Paper Trading, Quanta Studio DSL & Backtest, AutoQuant kiểm định Holdout, phiên tự động và Trading Office 3D).

### 3.3. Ngoài phạm vi nghiên cứu

Để bảo đảm tính tập trung học thuật và an toàn pháp lý, đồ án xác định rõ các giới hạn **ngoài phạm vi**:
- Hệ thống **không phải** công cụ tư vấn đầu tư, không đưa ra khuyến nghị mua/bán cổ phiếu cụ thể hay cam kết lợi nhuận cho người dùng.
- Hệ thống **không thực hiện** giao dịch tiền thật và không kết nối trực tiếp tới hệ thống đặt lệnh của công ty chứng khoán; toàn bộ lệnh trong Simulation Lab là mô phỏng (Paper Trading / Backtest).
- Hệ thống **không xử lý** dữ liệu giao dịch từng lệnh khớp ở tần suất siêu ngắn (*tick-by-tick*) hay giao dịch tần suất cao (*HFT*); mọi kiểm định định lượng và chiến lược đều chuẩn hóa trên khung dữ liệu cuối ngày (EOD).

## 4. Phương pháp nghiên cứu

Nghiên cứu được triển khai dựa trên sự kết hợp bốn nhóm phương pháp bổ trợ lẫn nhau:

1. **Nghiên cứu tài liệu và khảo sát sản phẩm cùng loại:** Tổng hợp các công trình nền tảng về kinh tế lượng chuỗi thời gian (VAR), học máy cây quyết định tăng cường độ dốc, mô hình biến động (GARCH) và trạng thái thị trường (HMM), lý thuyết giá trị Shapley/TreeSHAP, quy trình đánh giá chống overfitting trong tài chính định lượng và kiến trúc hệ đa tác tử LLM. Song song, khảo sát đối chiếu bốn nền tảng tiêu biểu (*TradingView, FireAnt, FiinTrade, LuxAlgo Vela*) để xác định khoảng trống tính năng.
2. **Phương pháp khoa học thiết kế (Design Science Research):** Áp dụng quy trình lặp *Thiết kế – Xây dựng – Đánh giá* [15] để kiến tạo các hợp đồng dữ liệu (Pydantic v2), kiến trúc phân lớp tách biệt lõi định lượng với lớp API và giao diện, cũng như tối ưu hóa trải nghiệm dựa trên phản hồi kiểm chứng thực tế.
3. **Phương pháp thực nghiệm định lượng:** Sử dụng cách chia tập huấn luyện/kiểm định theo trình tự thời gian (*temporal split*), quy trình cuốn chiếu (*walk-forward*) và khóa dữ liệu ngoài mẫu (*Holdout*) trên AutoQuant nhằm đo lường khách quan chất lượng dự báo (AUC, Brier score, hit-rate) và hiệu quả chiến lược sau chi phí giao dịch (Sharpe, Maximum Drawdown), kèm các ca đối chứng tái lập được trên dữ liệu kiểm soát.
4. **Phương pháp kiểm thử hành vi và đối chứng thực địa:** Thực thi kiểm thử tự động trên cơ sở dữ liệu cô lập cho backend, kiểm thử đơn vị/lint/build cho frontend, kiểm thử hành vi qua API và trình duyệt (Chromium) đối với các màn hình thật, ghi nhận đầy đủ bằng chứng cũng như các lỗi hoặc giới hạn còn tồn tại theo nguyên tắc trung thực dữ liệu.

## 5. Đóng góp của đề tài

Đề tài hướng tới bốn đóng góp chính trên các phương diện học thuật, kỹ thuật, dữ liệu và giáo dục:

- **Đóng góp về mặt học thuật:** Đề xuất và hiện thực hóa khung kết hợp giữa mô hình dự báo rủi ro định lượng đa chân trời, phương pháp giải thích cục bộ/toàn cục TreeSHAP và cơ chế hậu kiểm phát ngôn trên hệ đa tác tử thông qua *Claim Ledger* và *Evidence Refs*, cho phép chuyển hóa đầu ra định lượng thành diễn giải dễ hiểu mà vẫn kiểm soát được sai lệch số liệu.
- **Đóng góp về mặt kỹ thuật:** Cung cấp một kiến trúc tham chiếu hoàn chỉnh từ đầu đến cuối (*end-to-end*), kết hợp FastAPI bất đồng bộ (SSE), SQLite chế độ WAL tích hợp chỉ mục toàn văn FTS5, LangGraph điều phối tác tử đọc dữ liệu có giới hạn ngân sách, và giao diện hiện đại trên React 19, Vite 8, Lightweight Charts v5, D3 Hierarchy, TanStack React Query v5 và Three.js đóng gói trong Docker Compose.
- **Đóng góp về mặt dữ liệu:** Xây dựng bộ nghiên cứu tình huống (*case-study*) đặc thù cho thị trường chứng khoán Việt Nam, trong đó mô hình hóa tường minh quy tắc thanh toán `T+2.5` (quy ước khớp bán từ giá mở cửa phiên `T+3` trên nến ngày để chống *look-ahead bias*), lô chẵn 100 cổ phiếu, cấu trúc phí/thuế `0,15% / 0,25%` và cơ chế đánh dấu minh bạch dữ liệu thiếu/cũ.
- **Đóng góp về mặt giáo dục:** Hiện thực hóa môi trường học tập theo vòng lặp khép kín (*learning loop*), giúp sinh viên và người tự học không chỉ tiếp thu khái niệm tài chính mà còn trực tiếp kiểm chứng công thức BCTC, chạy thử chiến lược Quanta DSL và đối chiếu lại lập luận của AI ngay trên dữ liệu thị trường thật.

## 6. Bố cục báo cáo

Ngoài Phần Mở đầu, Phần Kết luận và Kiến nghị, Tài liệu tham khảo và các Phụ lục, nội dung chính của báo cáo được tổ chức thành ba chương nhằm trả lời tuần tự các câu hỏi nghiên cứu cốt lõi:

- **Chương 1 — Cơ sở lý thuyết và tổng quan nghiên cứu:** Trả lời câu hỏi *"Các sản phẩm hiện có còn khoảng trống gì, đặc thù thị trường Việt Nam đòi hỏi ràng buộc nào, và nền tảng lý thuyết – công nghệ nào là phù hợp nhất để giải quyết?"*. Chương này khảo sát bốn nền tảng liên quan, phát biểu bài toán rủi ro trong bối cảnh thị trường cận biên Việt Nam, trình bày các cơ sở kinh tế lượng (VAR-AIC), học máy (Gradient Boosting, GARCH, HMM), XAI (TreeSHAP), hệ đa tác tử LLM (LangGraph, Evidence Refs, FTS5), kiến trúc công nghệ, chất lượng dữ liệu và các nguyên tắc pháp lý – đạo đức.
- **Chương 2 — Phân tích, thiết kế và xây dựng hệ thống:** Trả lời câu hỏi *"Hệ thống Northstar Finance Lab được phân tích yêu cầu, thiết kế kiến trúc, mô hình hóa dữ liệu và hiện thực hóa các phân hệ lõi như thế nào?"*. Chương này đặc tả yêu cầu chức năng/phi chức năng cho sáu không gian làm việc, kiến trúc phân lớp, thiết kế cơ sở dữ liệu SQLite WAL/FTS5, pipeline thu thập dữ liệu, lõi định lượng và bộ máy backtest Quanta/AutoQuant, hệ đa tác tử hai lớp, hợp đồng API/SSE, hệ thống giao diện thiết kế bằng token và quy trình triển khai bảo mật bằng Docker Compose.
- **Chương 3 — Đánh giá, thực nghiệm và thảo luận:** Trả lời câu hỏi *"Hệ thống đạt mức hiệu năng, độ chính xác định lượng, độ tin cậy của tác tử và chất lượng vận hành thực tế như thế nào so với mục tiêu đề ra?"*. Chương này trình bày thiết lập thực nghiệm trên VN-Index và các cổ phiếu FPT, HPG, VCB; đánh giá bộ máy backtest/AutoQuant Holdout; đối chiếu độ khớp số liệu và tỷ lệ từ chối khi thiếu bằng chứng của hệ tác tử; báo cáo kết quả kiểm thử chức năng/phi chức năng cùng các lỗi thực tế đã phát hiện và khắc phục; từ đó thảo luận điểm mạnh, hạn chế và hướng phát triển.
