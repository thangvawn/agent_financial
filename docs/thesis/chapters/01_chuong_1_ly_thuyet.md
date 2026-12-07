# CHƯƠNG 1 — CƠ SỞ LÝ THUYẾT VÀ TỔNG QUAN NGHIÊN CỨU

## 1.1. Tổng quan nghiên cứu liên quan

### 1.1.1. Hệ thống dashboard rủi ro và nền tảng dữ liệu tài chính

Trong thập kỷ qua, các nền tảng phân tích dữ liệu tài chính dành cho nhà đầu tư cá nhân và bán chuyên đã phát triển mạnh từ bảng giá tĩnh sang hệ sinh thái trực quan hóa, sàng lọc và kiểm thử chiến lược. Tuy nhiên, phần lớn công cụ phổ biến vẫn tối ưu cho một lát cắt chuyên biệt thay vì hợp nhất đồng thời phân tích vĩ mô – định lượng giải thích được, học tập có kiểm chứng và mô phỏng bám sát quy chế nội địa. Khảo sát bốn nền tảng tiêu biểu gồm **TradingView**, **FireAnt**, **FiinTrade** và **LuxAlgo Vela** cho thấy rõ sự phân mảnh này.

- **TradingView** [39] là chuẩn công nghiệp toàn cầu về đồ thị kỹ thuật đa tài sản, hỗ trợ ngôn ngữ kịch bản *Pine Script* để lập trình chỉ báo và chạy backtest lịch sử. Điểm mạnh của TradingView nằm ở hệ thống biểu đồ mượt mà, cộng đồng chia sẻ kịch bản rộng lớn và khả năng phủ dữ liệu nhiều sàn quốc tế. Tuy vậy, khi áp dụng vào chứng khoán Việt Nam, nền tảng không tích hợp sẵn quy chế chu kỳ thanh toán `T+2.5`, không có phân hệ học liệu tài chính theo chuẩn chương trình đào tạo và không cung cấp chuỗi phân tích tác động vĩ mô Việt Nam kèm giải thích XAI.
- **FireAnt** [40] là nền tảng phổ biến hàng đầu tại Việt Nam cho nhà giao dịch chủ động, nổi bật với bảng giá thời gian thực, đồ thị kỹ thuật, cộng đồng thảo luận theo mã cổ phiếu, tích hợp *Excel/AmiBroker* và trợ lý AI tổng hợp tin tức. Dù cập nhật nhanh diễn biến thị trường trong nước, FireAnt không cung cấp phòng thí nghiệm chiến lược ngôn ngữ miền riêng (DSL) tích hợp kiểm định ngoài mẫu (Holdout), không hỗ trợ mô hình hóa kinh tế lượng – học máy giải thích bằng SHAP và không đóng vai trò một môi trường học tập theo vòng lặp có bài kiểm tra năng lực.
- **FiinTrade** [41] (phát triển bởi FiinGroup) định vị ở phân khúc phân tích cơ bản chuyên sâu và dữ liệu dòng tiền tổ chức tại Việt Nam. Nền tảng cung cấp chuỗi báo cáo tài chính chuẩn hóa nhiều năm, điểm sức khỏe tài chính (như F-Score, DuPont), bộ lọc cổ phiếu và theo dõi dòng tiền khối ngoại/tự doanh theo ngành. Tuy nhiên, FiinTrade thiên về tra cứu dữ liệu thương mại cho nhà đầu tư có kinh nghiệm, thiếu bộ máy backtest tự viết chiến lược, thiếu hệ đa tác tử phân tích đối chứng mở và chưa thiết kế lộ trình học tập từng bước cho sinh viên.
- **LuxAlgo Vela** [42] đại diện cho thế hệ nền tảng mới kết hợp AI tạo sinh vào kiểm thử chiến lược: trợ lý *Quant* dịch mô tả ngôn ngữ tự nhiên thành mã chiến lược, *Backtest Loop* tự động dò tìm cấu hình theo mục tiêu lợi nhuận/drawdown và kết nối sang tài khoản giấy. Dù rút ngắn đáng kể thời gian thử nghiệm chiến lược, Vela tập trung vào thị trường toàn cầu (cổ phiếu Mỹ, tiền mã hóa, ngoại hối), không mô hình hóa quy tắc giao dịch Việt Nam, không tích hợp BCTC doanh nghiệp niêm yết Việt Nam và không có cơ chế hậu kiểm số liệu để chống ảo giác khi AI diễn giải vĩ mô.

Bảng 1.1 tổng hợp đối chiếu chi tiết các nhóm tính năng giữa bốn nền tảng đã khảo sát.

**Bảng 1.1.** So sánh tính năng chi tiết bốn nền tảng phân tích tài chính tiêu biểu.

| Tiêu chí so sánh | TradingView [39] | FireAnt [40] | FiinTrade [41] | LuxAlgo Vela [42] |
| :--- | :--- | :--- | :--- | :--- |
| **Định vị chính** | Đồ thị kỹ thuật toàn cầu & mạng xã hội ý tưởng | Dashboard giao dịch realtime & cộng đồng chứng khoán VN | Dữ liệu tài chính cơ bản, định giá & dòng tiền VN | Nền tảng đồ thị & tự động hóa backtest bằng AI |
| **Dữ liệu VN & biến vĩ mô** | Có chỉ số/cổ phiếu VN cơ bản; thiếu chuỗi vĩ mô VN chuyên sâu | Dữ liệu giá, phái sinh, chứng quyền VN nhanh; tin vĩ mô dạng bản tin | Rất mạnh về dữ liệu BCTC, ngành, dòng tiền ngoại/tự doanh | Chủ yếu thị trường quốc tế (Mỹ, Crypto, FX); không chuyên biệt VN |
| **Phân tích BCTC doanh nghiệp** | Chỉ số cơ bản tóm tắt theo mã quốc tế/VN | Có tóm tắt BCTC, chỉ số định giá cơ bản | Chuỗi BCTC chuẩn hóa dài hạn, DuPont, chấm điểm doanh nghiệp | Không chuyên sâu phân tích BCTC theo chuẩn VAS |
| **Backtest & ràng buộc VN** | Có Pine Script Strategy Tester; không mặc định `T+2.5` & lô 100 cp | Không có bộ chạy backtest trực tiếp trên web (phụ thuộc AmiBroker) | Không cung cấp môi trường backtest chiến lược | Có Quant AI & Backtest Loop; không áp quy chế thanh toán `T+2.5` VN |
| **Định lượng đa mô hình & XAI** | Chỉ báo kỹ thuật thuần túy; không có VAR/HMM/GARCH hay SHAP | Không tích hợp mô hình dự báo xác suất kèm giải thích SHAP | Bộ lọc & chấm điểm quy tắc tài chính; không cung cấp XAI | Tối ưu vòng lặp chiến lược kỹ thuật; không có giải thích Shapley |
| **Trợ lý AI & kiểm chứng** | Chưa tập trung trợ lý AI đa chuyên gia có hậu kiểm | Có AI hỗ trợ tóm tắt tin và hỏi đáp nhanh | Chủ yếu báo cáo nghiên cứu chuyên gia | Có AI Coding Agent sinh kịch bản chiến lược |
| **Học tập có cấu trúc** | Bài viết cộng đồng rời rạc, không có phòng luyện thi/kiểm tra | Blog kiến thức và livestream cộng đồng | Tài liệu phân tích và hội thảo chuyên đề | Hướng dẫn sử dụng công cụ; không có curriculum tài chính |
| **Mô hình tiếp cận** | Freemium / Trả phí thuê bao theo gói | Freemium / Gói Pro trả phí | Trả phí thương mại theo kỳ | Trả phí thuê bao |

### 1.1.2. Kể chuyện dữ liệu (Data Storytelling) và LLM trong tài chính

Trong lĩnh vực hệ thống thông tin tài chính, bài toán *kể chuyện dữ liệu* (Data Storytelling) chuyển dịch từ sinh văn bản dựa trên mẫu câu cố định (*template-based NLG*) sang sử dụng Mô hình ngôn ngữ lớn (LLM) để tổng hợp bảng biểu, tin tức và đầu ra định lượng thành bản tin tự nhiên. Các nghiên cứu gần đây cho thấy LLM có khả năng suy luận đa bước khi kết hợp gọi công cụ ngoài theo mẫu *ReAct* [13] hoặc truy xuất tăng cường (*Retrieval-Augmented Generation — RAG*) [12], tiêu biểu là khung đa tác tử *TradingAgents* [14] mô phỏng cấu trúc phòng giao dịch gồm các chuyên viên phân tích cơ bản, kỹ thuật, cảm xúc thị trường, nhóm tranh biện tăng/giảm và bộ phận kiểm soát rủi ro.

Tuy nhiên, việc đưa LLM vào phân tích tài chính đối mặt hai rủi ro nghiêm trọng: (1) *ảo giác số học* — mô hình tự nội suy tỷ lệ tăng trưởng, mức giá hoặc xác suất không tồn tại trong dữ liệu đầu vào; và (2) *lẫn lộn nguồn gốc* — không phân biệt được số liệu thực đo với giả định kịch bản. Do đó, xu hướng nghiên cứu hiện đại nhấn mạnh kiến trúc **grounding bắt buộc** và **tầng hậu kiểm độc lập** (*verifier/reviewer*), trong đó mọi phát ngôn định lượng phải gắn tham chiếu bằng chứng (*evidence references*) và bị từ chối phát hành nếu không đối chiếu khớp với dữ liệu gốc.

### 1.1.3. Nền tảng học tập tài chính và mô phỏng giao dịch theo hướng *education-first*

Các nền tảng giáo dục tài chính hiệu quả không tách rời lý thuyết khỏi thực hành dữ liệu thật. Tham chiếu từ hệ sinh thái học tập *CFA Learning Ecosystem* [43] cho thấy quy trình tiếp thu bền vững cần tuân theo vòng lặp khép kín: tiếp nhận khái niệm $\rightarrow$ thực hành trên bài toán/dữ liệu thực tế $\rightarrow$ kiểm tra năng lực trong điều kiện mô phỏng kỳ thi (giới hạn thời gian, không lộ đáp án) $\rightarrow$ phân tích lỗ hổng theo chủ đề $\rightarrow$ ôn tập lại. Khi kết hợp vòng lặp này với môi trường mô phỏng giao dịch giấy (*Paper Trading*) và nghiên cứu chiến lược có đối chứng như triết lý của *QuantConnect LEAN* [45] hay *Vnstock Quant* [44], người học không chỉ hiểu công thức trên giấy mà còn quan sát được tác động của phí giao dịch, chu kỳ thanh toán và sai số ngoài mẫu đối với quyết định tài chính.

### 1.1.4. Khoảng trống nghiên cứu và định vị của đồ án

Từ tổng quan trên, khoảng trống nghiên cứu chính được xác định ở điểm giao thoa giữa ba trụ cột còn đang tách rời: **(i) lõi định lượng có giải thích XAI cho bối cảnh vĩ mô Việt Nam**, **(ii) hệ đa tác tử kiểm chứng bằng chứng chống ảo giác**, và **(iii) môi trường học tập – mô phỏng tuân thủ quy chế giao dịch nội địa**. Bảng 1.2 đối chiếu trực tiếp khoảng trống giữa các nền tảng hiện hữu và định vị của **Northstar Finance Lab**.

**Bảng 1.2.** Đối chiếu khoảng trống nghiên cứu giữa các nền tảng hiện hữu và Northstar Finance Lab.

| Năng lực / Tiêu chí cốt lõi | TradingView | FireAnt | FiinTrade | LuxAlgo Vela | Northstar Finance Lab |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Dự báo rủi ro vĩ mô – thị trường VN (VAR, GARCH, HMM, GBDT) | Không có | Không có | Không có | Không có | **Có** |
| Giải thích đóng góp yếu tố rủi ro bằng TreeSHAP sang ngôn ngữ tự nhiên | Không có | Không có | Không có | Không có | **Có** |
| Backtest & AutoQuant Holdout tuân thủ `T+2.5` (mở cửa `T+3`), lô 100 cp, phí 0,15%/0,25% | Không có | Không có | Không có | Không có | **Có** |
| Hệ đa tác tử 2 lớp (LangGraph hậu kiểm + 5 trợ lý SSE + Trading Office 3D) | Không có | Không có | Không có | Không có | **Có** |
| Ràng buộc bằng chứng (`evidence refs`) & từ chối trả lời khi thiếu dữ liệu | Không có | Không có | Không có | Không có | **Có** |
| Không gian học tập khép kín (Learn Hub, FTS5, phòng luyện thi CFA) gắn dữ liệu thật | Không có | Không có | Không có | Không có | **Có** |
| Phân tích BCTC doanh nghiệp niêm yết Việt Nam & kiểm tra chất lượng dữ liệu | Không có | Có | Có | Không có | **Có** |
| Thu thập tin tức đa nguồn chuẩn hóa giữ provenance ảnh/nguồn & lịch vĩ mô | Có | Có | Có | Không có | **Có** |
| Đặt lệnh giao dịch tiền thật qua sàn chứng khoán | Không có | Có | Không có | Không có | **Không có** *(Ngoài phạm vi)* |

## 1.2. Bài toán dự báo rủi ro trên thị trường Việt Nam

### 1.2.1. Đặc điểm thị trường cận biên

Thị trường chứng khoán Việt Nam sở hữu các quy chế vi cấu trúc giao dịch riêng biệt mà mọi mô hình định lượng và bộ máy mô phỏng đều phải phản ánh trung thực nếu muốn tránh kết quả ảo trên lịch sử:

- **Biên độ dao động giá theo sàn:** Giá khớp lệnh trong phiên bị giới hạn bởi biên độ trần/sàn so với giá tham chiếu: $\pm 7\%$ trên sàn HOSE, $\pm 10\%$ trên sàn HNX và $\pm 15\%$ trên thị trường UPCoM. Biên độ này tạo ra hiện tượng "tắc thanh khoản" (trắng bên mua hoặc trắng bên bán) trong các phiên thị trường chịu cú sốc mạnh, làm tăng rủi ro trượt giá (*slippage*) sang phiên kế tiếp.
- **Quy tắc lô chẵn và bước giá:** Giao dịch khớp lệnh thông thường trên sàn yêu cầu khối lượng đặt lệnh là bội số của **100 cổ phiếu** (*lot size = 100*). Đối với tài khoản vốn nhỏ của nhà đầu tư cá nhân hoặc người học mô phỏng, ràng buộc làm tròn xuống theo lô 100 cổ phiếu ảnh hưởng trực tiếp tới tỷ trọng phân bổ vốn thực tế (`shares = floor((cash * allocation) / (price * (1 + fee) * 100)) * 100`).
- **Cơ cấu chi phí và thuế giao dịch:** Trong mô phỏng thực tế của hệ thống, mỗi lệnh mua chịu phí giao dịch **0,15%** (`BUY_FEE = 0.0015`) và mỗi lệnh bán chịu tổng chi phí **0,25%** (`SELL_FEE = 0.0025`, bao gồm 0,15% phí môi giới tham chiếu và 0,10% thuế thu nhập cá nhân trên giá trị bán).
- **Chu kỳ thanh toán `T+2.5` và quy ước khớp trên nến ngày:** Theo quy chế áp dụng từ tháng 8/2022 của VSDC [27], cổ phiếu mua tại phiên `T` được hoàn tất thanh toán vào trưa ngày `T+2` và có thể giao dịch bán từ **phiên chiều ngày `T+2`**. Tuy nhiên, khi dữ liệu lịch sử đầu vào của hệ thống backtest là **nến ngày (Daily OHLCV)**, thanh giá ngày `T+2` không tách biệt được giá mở cửa/đóng cửa riêng cho phiên sáng và phiên chiều. Nếu cho phép bán tại giá mở cửa `T+2`, mô hình sẽ vi phạm nghiêm trọng luật thanh toán (bán khi cổ phiếu chưa về tài khoản); ngược lại, nếu cho phép bán ở giá đóng cửa `T+2` trong khi tín hiệu thoát chỉ được xác định sau khi đóng nến, mô hình sẽ mắc thiên lệch nhìn trước. Vì vậy, hệ thống mô phỏng áp dụng quy ước chặt chẽ: chỉ cho phép khớp lệnh bán từ **giá mở cửa phiên `T+3`** trở đi (khoảng cách tối thiểu 3 phiên kể từ phiên khớp lệnh mua), đồng thời kiểm tra điều kiện thanh khoản dương tại ngày khớp lệnh nhằm bảo đảm tính khả thi trên thực tế [47].

### 1.2.2. Các biến vĩ mô tác động

Diễn biến của VN-Index chịu sự chi phối đồng thời từ động lượng nội tại của thị trường và các cú sốc kinh tế vĩ mô đặc thù của nền kinh tế mở định hướng xuất khẩu:

1. **Tỷ giá USD/VND (`usd_vnd_rate`, `usd_vnd_1m_change_pct`):** Áp lực tăng tỷ giá thường kéo theo rủi ro rút ròng vốn ngoại và thu hẹp dư địa nới lỏng tiền tệ, tác động nhanh đến tâm lý thị trường.
2. **Lãi suất điều hành của Ngân hàng Nhà nước (`sbv_interest_rate_pct`):** Thay đổi chi phí vốn toàn nền kinh tế, định giá chiết khấu dòng tiền doanh nghiệp và phân bổ dòng tiền giữa kênh tiền gửi tiết kiệm với chứng khoán.
3. **Chỉ số giá tiêu dùng (`cpi_yoy_pct`):** Phản ánh áp lực lạm phát và kỳ vọng điều hành chính sách tiền tệ trong trung hạn.
4. **Giải ngân vốn đầu tư trực tiếp nước ngoài (`fdi_disbursement_yoy_pct`):** Chỉ báo dòng vốn thực và sức khỏe khu vực sản xuất – xuất khẩu.
5. **Thanh khoản và độ rộng thị trường:** Biến động khối lượng giao dịch, tỷ lệ mã tăng giá và tỷ lệ mã giữ được xu hướng trên đường trung bình động (nhóm đặc trưng độ rộng rổ chỉ số VN30).

### 1.2.3. Phát biểu bài toán

Bài toán dự báo rủi ro ở cấp thị trường được phát biểu dưới dạng học có giám sát đa chân trời thời gian kết hợp giải thích nguyên nhân: cho chuỗi dữ liệu lịch sử thị trường và vĩ mô tính đến ngày giao dịch $t$, ký hiệu vector đặc trưng là $\mathbf{x}_t \in \mathbb{R}^d$, hãy ước lượng xác suất thị trường bước vào nhịp điều chỉnh vượt ngưỡng âm $\tau_h$ trong chân trời $h \in \{\text{1w (5 phiên)}, \text{2w (10 phiên)}, \text{1m (21 phiên)}\}$:

$$p_{t,h} = \mathbb{P}\left(Y_{t,h} = 1 \mid \mathbf{x}_t\right)$$

trong đó nhãn nhị phân $Y_{t,h} = 1$ khi tỷ suất sinh lợi xấu nhất hoặc kỳ vọng đến chân trời $h$ nhỏ hơn hoặc bằng $\tau_h$ (cụ thể trong hệ thống: mức suy giảm tối đa trong 5 phiên $\le -1{,}0\%$ cho chân trời `1w`; lợi suất tại phiên thứ 10 $\le -1{,}0\%$ cho chân trời `2w`; và lợi suất tại phiên thứ 21 $\le -2{,}5\%$ cho chân trời `1m`). Từ bộ ba xác suất hiệu chỉnh $(p_{t,\text{1w}}, p_{t,\text{2w}}, p_{t,\text{1m}})$, hệ thống tổng hợp điểm rủi ro quyết định có trọng số `decision_score`, lượng hóa đóng góp của từng đặc trưng qua giá trị Shapley và gắn siêu dữ liệu truy nguyên nguồn dữ liệu.

### 1.2.4. Yêu cầu đầu ra

Một kết quả đầu ra hợp lệ của lõi phân tích rủi ro phải đáp ứng đồng thời ba tầng thông tin:
- **Tầng số liệu định lượng:** Xác suất suy giảm theo ba chân trời, điểm rủi ro tổng hợp (`decision_score` thang $0\text{–}100$), độ biến động kỳ vọng GARCH(1,1) kèm dải tin cậy $95\%$, trạng thái thị trường HMM (Bull / Sideways / Bear), và tóm tắt mô hình VAR vĩ mô.
- **Tầng giải thích:** Danh sách các yếu tố chi phối hàng đầu (Top-k SHAP contributions) kèm tỷ trọng đóng góp chuẩn hóa và chiều tác động (`increases_risk` hoặc `decreases_risk`), chuyển hóa sang câu văn ngắn gọn dễ hiểu.
- **Tầng tin cậy và truy nguyên:** Điểm kiểm định ngoài mẫu (ROC AUC, Brier score), cờ trạng thái dữ liệu thiếu của biến vĩ mô, mã định danh lần chạy (`run_id`), phiên bản mô hình (`model_version`) và mốc thời gian chốt dữ liệu (`as_of`).

## 1.3. Cơ sở kinh tế lượng

### 1.3.1. Chuỗi thời gian dừng và sai phân hóa

Trong phân tích kinh tế lượng chuỗi thời gian, phần lớn chuỗi giá trị tài chính và vĩ mô ở dạng mức (*level*) như chỉ số VN-Index, tỷ giá USD/VND hay mức lãi suất đều mang xu thế thời gian và tính không dừng (*non-stationary*), nghĩa là kỳ vọng và phương sai thay đổi theo thời gian. Việc hồi quy trực tiếp trên chuỗi không dừng có thể dẫn đến hiện tượng hồi quy giả mạo (*spurious regression*).

Để đưa dữ liệu về dạng dừng xấp xỉ trước khi ước lượng quan hệ động, hệ thống áp dụng phép biến đổi tỷ suất sinh lợi phần trăm cho biến giá và tỷ giá, và phép sai phân bậc một cho biến tỷ lệ lãi suất:

$$dl\_vn_t = \frac{\text{VNIndex}_t - \text{VNIndex}_{t-1}}{\text{VNIndex}_{t-1}}, \quad dl\_fx_t = \frac{\text{FX}_t - \text{FX}_{t-1}}{\text{FX}_{t-1}}, \quad dl\_rate_t = r_t - r_{t-1}$$

Cách xử lý này được áp dụng trực tiếp trong phân hệ kinh tế lượng nhằm ổn định phương sai chuỗi đầu vào trước khi xây dựng hệ phương trình tự hồi quy véc-tơ.

### 1.3.2. Mô hình VAR chọn bậc trễ tối ưu theo AIC

Mô hình Tự hồi quy Véc-tơ — **VAR(p)** (*Vector Autoregression*) do Sims đề xuất [1] cho phép mô hình hóa đồng thời mối quan hệ động tuyến tính nhiều chiều giữa các biến nội sinh mà không áp đặt giả định nhân quả một chiều từ trước. Với véc-tơ trạng thái $\mathbf{y}_t = [dl\_vn_t,\; dl\_fx_t,\; dl\_rate_t]^\top \in \mathbb{R}^3$, mô hình VAR bậc $p$ có dạng:

$$\mathbf{y}_t = \mathbf{c} + \sum_{i=1}^{p} \mathbf{A}_i \mathbf{y}_{t-i} + \boldsymbol{\varepsilon}_t, \quad \boldsymbol{\varepsilon}_t \sim \mathcal{N}(\mathbf{0}, \boldsymbol{\Sigma})$$

trong đó $\mathbf{c}$ là véc-tơ hệ số chặn, $\mathbf{A}_i \in \mathbb{R}^{3\times 3}$ là các ma trận hệ số tại độ trễ $i$, và $\boldsymbol{\varepsilon}_t$ là nhiễu trắng đa biến.

Việc chọn bậc trễ $p$ quá nhỏ có thể bỏ sót động học truyền dẫn có độ trễ, trong khi $p$ quá lớn làm tăng nhanh số lượng tham số ($3 + 9p$ tham số cho 3 biến) và gây quá khớp trên mẫu ngắn. Do đó, hệ thống tự động lựa chọn bậc trễ tối ưu $p^* \in \{1, \dots, p_{\max}\}$ (với $p_{\max} = 4$) bằng cách tối thiểu hóa **tiêu chuẩn thông tin Akaike (AIC)** [2]:

$$\text{AIC}(p) = \ln \det(\hat{\boldsymbol{\Sigma}}_p) + \frac{2 k^2 p}{T}$$

trong đó $k=3$ là số biến trong hệ, $T$ là số quan sát hiệu dụng (hệ thống kiểm tra điều kiện đủ mẫu tối thiểu $T \ge p_{\max} + 10$ trước khi khớp mô hình) và $\hat{\boldsymbol{\Sigma}}_p$ là ma trận hiệp phương sai phần dư ước lượng theo hợp lý cực đại. Mô hình VAR đóng vai trò kênh đối chứng kinh tế lượng vĩ mô – thị trường cho báo cáo cuối ngày.

### 1.3.3. Hạn chế của VAR với dữ liệu tần suất hỗn hợp ngày/tháng

Dù VAR cung cấp trực giác rõ ràng về kênh truyền dẫn tuyến tính giữa tỷ giá, lãi suất và chỉ số chứng khoán, mô hình này bộc lộ ba hạn chế đáng kể trong bài toán dự báo rủi ro thực tế:

1. **Vấn đề dữ liệu tần suất hỗn hợp (Mixed-Frequency):** Chỉ số VN-Index và tỷ giá biến động theo từng ngày giao dịch, trong khi lãi suất điều hành SBV thay đổi theo quyết định chính sách rời rạc còn CPI và FDI công bố theo tháng. Khi đồng bộ về chuỗi ngày bằng phương pháp giữ giá trị công bố gần nhất (*forward-fill*), nhiều ngày liên tiếp có sai phân bằng $0$, làm suy giảm độ nhạy của ước lượng tuyến tính VAR.
2. **Giả định tuyến tính và đồng nhất phương sai:** VAR không nắm bắt được ngưỡng phi tuyến (ví dụ: tỷ giá tăng vượt ngưỡng tâm lý kết hợp thanh khoản suy giảm mới kích hoạt bán tháo) cũng như tính bất đối xứng giữa pha tăng và pha giảm.
3. **Không trực tiếp xuất ra xác suất rủi ro hiệu chỉnh:** Đầu ra của VAR là giá trị kỳ vọng điểm, không thuận tiện để chuyển trực tiếp thành xác suất cảnh báo có hiệu chỉnh cho nhiều chân trời.

Chính những hạn chế này là cơ sở lý thuyết để đồ án sử dụng VAR làm lớp tóm tắt kênh vĩ mô bổ trợ, đồng thời giao nhiệm vụ dự báo xác suất chính cho các mô hình học máy phi tuyến, GARCH và HMM.

## 1.4. Cơ sở học máy

### 1.4.1. Gradient Boosting và họ mô hình XGBoost / HistGradientBoosting

Các mô hình cây quyết định tăng cường độ dốc (*Gradient Boosted Decision Trees — GBDT*), tiêu biểu là **XGBoost** [3] và biến thể phân rã histogram hiệu năng cao **LightGBM / HistGradientBoosting** [4], xây dựng hàm dự báo cộng tính qua $M$ bước lặp:

$$\hat{y}_i^{(M)} = \sum_{m=1}^{M} \eta \, f_m(\mathbf{x}_i), \quad f_m \in \mathcal{F}$$

trong đó $\mathcal{F}$ là không gian cây hồi quy CART và $\eta \in (0, 1]$ là tốc độ học (*learning rate*). Tại mỗi bước $m$, cây mới $f_m$ được huấn luyện để tối thiểu hóa khai triển bậc hai của hàm mất mát log-loss có kèm thành phần điều chuẩn kiểm soát độ phức tạp cây (số lá, chuẩn $L_2$ trên trọng số lá) nhằm hạn chế *overfitting*. Kỹ thuật phân vùng giá trị liên tục thành các giỏ rời rạc (*histogram binning*) giúp giảm mạnh chi phí tìm điểm chia, xử lý tự nhiên giá trị thiếu (`NaN` từ biến vĩ mô chưa công bố) bằng cách học hướng rẽ nhánh tối ưu cho dữ liệu thiếu mà không cần nội suy nhân tạo.

Để xác suất đầu ra phản ánh sát tần suất xảy ra rủi ro thực tế trên thị trường, xác suất thô từ mô hình cây (thường có xu hướng lệch về hai đầu hoặc phẳng ở giữa) được hiệu chỉnh hậu kỳ bằng hồi quy đẳng trương (**Isotonic Regression**) trên phần dữ liệu huấn luyện trước khi áp dụng cho tập kiểm định ngoài mẫu.

### 1.4.2. Mô hình GARCH cho biến động có điều kiện

Chuỗi tỷ suất sinh lợi chứng khoán thường thể hiện đặc trưng **tụ cụm biến động** (*volatility clustering*): những ngày biến động lớn có xu hướng kéo theo các ngày biến động lớn tiếp theo, dẫn đến phân phối đuôi dày (*fat tails*). Mô hình **GARCH(1,1)** (*Generalized Autoregressive Conditional Heteroskedasticity*) của Bollerslev [5] mô tả phương sai có điều kiện $\sigma_t^2$ của chuỗi log-returns $r_t = 100 \cdot \ln(P_t / P_{t-1})$ như hàm phụ thuộc vào bình phương cú sốc kỳ trước và phương sai có điều kiện kỳ trước:

$$r_t = \mu + \epsilon_t, \quad \epsilon_t = \sigma_t z_t, \quad z_t \sim \mathcal{N}(0, 1)$$

$$\sigma_t^2 = \omega + \alpha \epsilon_{t-1}^2 + \beta \sigma_{t-1}^2 \quad (\omega > 0,\; \alpha \ge 0,\; \beta \ge 0,\; \alpha + \beta < 1)$$

Từ dự báo phương sai một bước tới $\hat{\sigma}_{t+1}^2$, hệ thống quy đổi về độ lệch chuẩn kỳ vọng $\hat{\sigma}_{\text{exp}} = \sqrt{\hat{\sigma}_{t+1}^2} / 100$ và thiết lập dải dao động tin cậy $95\%$ quanh mức giá hiện tại: $[P_t(1 - 1{,}96\hat{\sigma}_{\text{exp}}),\; P_t(1 + 1{,}96\hat{\sigma}_{\text{exp}})]$.

### 1.4.3. Mô hình Markov ẩn (HMM) cho trạng thái thị trường

Thị trường tài chính vận hành qua các chế độ (*regimes*) ẩn khác nhau về kỳ vọng lợi suất và mức độ nhiễu loạn. **Mô hình Markov ẩn Gaussian (Gaussian HMM)** [6] giả định tại mỗi thời điểm $t$, thị trường nằm trong một trạng thái ẩn $S_t \in \{1, \dots, K\}$ tuân theo chuỗi Markov bậc một với ma trận xác suất chuyển trạng thái $\mathbf{P} = [P_{ij}]$ ($P_{ij} = \mathbb{P}(S_t = j \mid S_{t-1} = i)$). Với quan sát hai chiều $\mathbf{o}_t = [r_t,\; \text{vol}_{10,t}]^\top$ gồm tỷ suất sinh lợi ngày và độ lệch chuẩn trượt 10 phiên, phân phối phát xạ tại trạng thái $k$ tuân theo phân phối chuẩn đa biến $\mathbf{o}_t \mid (S_t = k) \sim \mathcal{N}(\boldsymbol{\mu}_k, \boldsymbol{\Sigma}_k)$.

Trong hệ thống, mô hình được cấu hình với $K=3$ trạng thái. Sau khi ước lượng tham số bằng thuật toán Baum–Welch (EM), ba cụm trạng thái được sắp xếp theo trung bình lợi suất $\mu_{k,1}$ để gán nhãn ngữ nghĩa nhất quán: **Bear** (trạng thái căng thẳng, lợi suất kỳ vọng thấp nhất), **Sideways** (đi ngang) và **Bull** (trạng thái bình thường/tăng trưởng).

### 1.4.4. Quy trình đánh giá, kiểm định ngoài mẫu và các độ đo

Khác với bài toán học máy tĩnh thông thường, dữ liệu tài chính có cấu trúc phụ thuộc thời gian nghiêm ngặt; việc trộn ngẫu nhiên mẫu (*random K-fold cross-validation*) sẽ làm rò rỉ thông tin tương lai vào tập huấn luyện [11]. Do đó, đề tài áp dụng ba tầng đánh giá chuẩn mực:

1. **Chia tập theo trình tự thời gian (Temporal Split):** Dữ liệu lịch sử được sắp xếp tăng dần theo ngày; phần đầu ($75\%$ dữ liệu) dùng để huấn luyện mô hình dự báo rủi ro và phần cuối ($25\%$ dữ liệu gần nhất, tách biệt hoàn toàn về thời gian) đóng vai trò tập kiểm định ngoài mẫu.
2. **Đánh giá cuốn chiếu (Walk-Forward Validation):** Cập nhật cửa sổ huấn luyện tịnh tiến theo thời gian và đánh giá trên lát cắt kế tiếp để kiểm tra tính ổn định của mô hình qua nhiều chu kỳ tăng/giảm khác nhau.
3. **Kiểm định ngoài mẫu khóa dữ liệu (Holdout) trong AutoQuant:** Quy trình tìm kiếm và tối ưu tham số chiến lược chia làm ba đoạn rạch ròi: giai đoạn phát triển (*Discovery/Train*), giai đoạn xác thực (*Validation*) để chọn tối đa một biến thể đại diện cho mỗi giả thuyết, và giai đoạn ngoài mẫu (*Holdout*) được **khóa cứng tham số và cấu hình** trước khi chạy đánh giá. Nếu cố tình thay đổi trượt giá hoặc tham số trên một kỳ Holdout đã khóa, hệ thống API từ chối bằng mã lỗi xung đột trạng thái (`HTTP 409`).

Hệ thống sử dụng bộ độ đo hai lớp:
- **Độ đo phân loại và xác suất rủi ro:** **ROC AUC** (đo khả năng xếp hạng phân biệt phiên rủi ro và phiên an toàn bất kể ngưỡng), **Brier Score** / **MAE** xác suất (đo sai số bình phương hoặc tuyệt đối giữa xác suất dự báo và biến cố thực tế) và **Hit-rate** (tỷ lệ cảnh báo đúng).
- **Độ đo hiệu quả chiến lược backtest (sau phí và thuế):** **Sharpe Ratio** (lợi suất vượt trội trên một đơn vị biến động tổng thể), **Sortino Ratio** (chỉ phạt biến động giảm), **Profit Factor** (tỷ lệ tổng lãi trên tổng lỗ) và **Maximum Drawdown (MDD)** (mức sụt giảm tài khoản sâu nhất từ đỉnh tới đáy tính theo phần trăm).

### 1.4.5. Các thiên lệch thường gặp trong tài chính định lượng

Theo Bailey và cộng sự [10] cùng López de Prado [11], phần lớn chiến lược cho kết quả ấn tượng trên dữ liệu lịch sử nhưng thất bại khi vận hành thật xuất phát từ ba thiên lệch hệ thống sau:

- **Thiên lệch nhìn trước (Look-Ahead Bias):** Sử dụng thông tin chưa được công bố tại thời điểm ra quyết định — ví dụ dùng giá đóng cửa hoặc khối lượng khớp cuối ngày $t$ để quyết định mua tại giá mở cửa ngày $t$, hoặc cho phép bán cổ phiếu ngay sáng `T+2` trước khi hàng về tài khoản theo quy chế `T+2.5`.
- **Thiên lệch sống sót (Survivorship Bias):** Chỉ kiểm định trên danh sách các cổ phiếu đang còn niêm yết ở thời điểm hiện tại mà bỏ qua các mã đã hủy niêm yết hoặc phá sản trong quá khứ, dẫn tới ước lượng quá lạc quan lợi suất trung bình.
- **Thiên lệch dữ liệu không đồng bộ và đa thử nghiệm (*Data Snooping / Backtest Overfitting*):** Ghép sai ngày hiệu lực công bố dữ liệu vĩ mô (dùng số liệu CPI/FDI tháng trước khi công bố), hoặc chạy thử hàng nghìn tổ hợp tham số trên cùng một giai đoạn lịch sử rồi chọn cấu hình có Sharpe cao nhất mà không kiểm định trên tập Holdout tách biệt.

## 1.5. Trí tuệ nhân tạo giải thích được (XAI)

### 1.5.1. Giá trị Shapley và các tính chất

Để biến đầu ra xác suất của mô hình cây tăng cường độ dốc thành thông tin có thể kiểm chứng, đồ án sử dụng lý thuyết **SHAP** (*SHapley Additive exPlanations*) do Lundberg và Lee đề xuất [8], kế thừa từ khái niệm giá trị Shapley trong lý thuyết trò chơi hợp tác năm 1953 [7]. Coi mỗi đặc trưng đầu vào $i \in \{1, \dots, d\}$ là một "người chơi" đóng góp vào kết quả dự báo $f(\mathbf{x})$ của mô hình, giá trị đóng góp công bằng $\phi_i$ được xác định bằng trung bình có trọng số đóng góp biên của $i$ trên mọi tập con liên minh $S \subseteq F \setminus \{i\}$:

$$\phi_i(f, \mathbf{x}) = \sum_{S \subseteq F \setminus \{i\}} \frac{|S|! \, (|F| - |S| - 1)!}{|F|!} \Big[ f_{S \cup \{i\}}(\mathbf{x}_{S \cup \{i\}}) - f_S(\mathbf{x}_S) \Big]$$

Phương pháp Shapley là nghiệm duy nhất thỏa mãn đồng thời các tính chất toán học mong muốn:
1. **Tính hiệu quả (Efficiency / Local Accuracy):** Tổng các giá trị SHAP cộng với giá trị nền kỳ vọng $E[f(\mathbf{X})]$ luôn bằng chính xác đầu ra của mô hình tại điểm xét: $\phi_0 + \sum_{i=1}^d \phi_i = f(\mathbf{x})$.
2. **Tính đối xứng (Symmetry):** Hai đặc trưng có đóng góp biên giống nhau trên mọi tập con liên minh sẽ nhận giá trị SHAP bằng nhau.
3. **Tính biến giả (Dummy / Null Player):** Đặc trưng không làm thay đổi đầu ra ở bất kỳ liên minh nào sẽ có $\phi_i = 0$.
4. **Tính cộng và nhất quán (Additivity & Consistency):** Nếu một mô hình được điều chỉnh để đóng góp biên của đặc trưng $i$ tăng hoặc giữ nguyên ở mọi tập con, giá trị $\phi_i$ của nó không bị giảm.

### 1.5.2. TreeSHAP: Giải thích toàn cục và cục bộ

Tính toán trực tiếp công thức Shapley tổng quát có độ phức tạp hàm mũ $\mathcal{O}(2^d)$. Thuật toán **TreeSHAP** [9] khai thác cấu trúc cây quyết định để tính chính xác các giá trị Shapley trong thời gian đa thức $\mathcal{O}(T L D^2)$ (với $T$ là số cây, $L$ là số lá tối đa và $D$ là độ sâu cây), đủ nhanh để chạy trực tiếp trong pipeline cuối ngày trên máy chủ phổ thông.

TreeSHAP cho phép khai thác giải thích ở hai mức độ:
- **Giải thích cục bộ (Local Explanation):** Tại từng ngày giao dịch cụ thể, TreeSHAP xác định chính xác từng biến (như `realized_vol_20d`, `usd_vnd_1m_change_pct`, `drawdown_20d`) đang đẩy xác suất rủi ro tăng lên (`increases_risk`, $\phi_i > 0$) hay kéo giảm xuống (`decreases_risk`, $\phi_i < 0$).
- **Giải thích toàn cục (Global Explanation):** Tổng hợp trị tuyệt đối $|\phi_i|$ trên toàn bộ chuỗi mẫu ngoài mẫu giúp nhận diện những yếu tố cấu trúc nào chi phối ổn định nhất hành vi mô hình qua các pha thị trường.

### 1.5.3. Chuyển hóa SHAP thành ngôn ngữ cho người không chuyên

Người học tài chính và nhà đầu tư cá nhân thường gặp khó khăn khi đọc giá trị log-odds thô của SHAP. Do đó, hệ thống áp dụng ba nguyên tắc chuyển hóa trực quan sang ngôn ngữ tự nhiên:
1. **Chuẩn hóa về tỷ trọng phần trăm tương đối:** Chọn tối đa Top-5 đặc trưng có $|\phi_i|$ lớn nhất và chuẩn hóa $\tilde{s}_i = |\phi_i| / \sum_{j \in \text{Top-5}} |\phi_j|$ để tổng tỷ trọng giải thích đạt $100\%$.
2. **Tách rõ chiều tác động và tên gọi nghiệp vụ:** Ánh xạ tên biến kỹ thuật (ví dụ `usd_vnd_1m_change_pct`) sang nhãn tiếng Việt dễ hiểu kèm hướng tác động (*tăng áp lực rủi ro* / *giảm áp lực rủi ro*).
3. **Cảnh báo ranh giới nhân quả:** Truyền tải nhất quán nguyên tắc rằng SHAP phản ánh **đóng góp dự báo trong mô hình học máy**, không tự động đồng nghĩa với quan hệ nhân quả kinh tế tuyệt đối khi chưa qua kiểm định thực nghiệm độc lập.

## 1.6. LLM và hệ đa tác tử

### 1.6.1. Kiến trúc tác tử: Tool Calling, Grounding và giới hạn ngữ cảnh

Khác với việc gọi LLM theo mẫu hỏi–đáp một lượt, một tác tử AI (*AI Agent*) vận hành theo vòng lặp nhận thức – công cụ – phản hồi: tiếp nhận yêu cầu, lựa chọn công cụ có cấu trúc (*tool calling*) để truy xuất dữ liệu thật từ hệ thống, neo kết quả trả về vào ngữ cảnh câu lệnh (*grounding*) và tổng hợp câu trả lời [13]. Để bảo đảm an toàn trước giới hạn cửa sổ ngữ cảnh (*context window*) và rủi ro tấn công chèn lệnh gián tiếp (*prompt injection*) từ tin tức hay mạng xã hội bên ngoài, dữ liệu thu thập từ bên ngoài phải được cách ly ranh giới (*untrusted content isolation*), đồng thời công cụ cấp cho tác tử chỉ có quyền **chỉ đọc (`ReadOnlyTool`)**, chịu giới hạn cứng về số bước suy luận, ngân sách token và thời gian thực thi (*execution envelope*).

### 1.6.2. LangGraph: StateGraph, Node, Edge và luồng có điều kiện

**LangGraph** [18] mô hình hóa luồng xử lý đa tác tử dưới dạng một **đồ thị trạng thái có hướng (`StateGraph`)**. Toàn bộ tiến trình chia sẻ một cấu trúc trạng thái định kiểu (`TypedDict` / `_GraphState`), đi qua các nút chức năng (*node*) và các cạnh chuyển tiếp có điều kiện (*conditional edges*). Cấu trúc này khắc phục nhược điểm khó kiểm soát của vòng lặp tác tử tự do nhờ:
- **Kiểm tra điều kiện biên tập trung (`guard`):** Kiểm tra công tắc ngắt khẩn cấp (*kill switch*) và ngân sách bước/thời gian/chi phí trước khi gọi LLM.
- **Định tuyến và rẽ nhánh tường minh (`router`):** Điều hướng yêu cầu tới đúng nhánh xử lý hoặc chuyển thẳng sang nút phục hồi (`recovery`) khi phát hiện thiếu quyền hay cạn ngân sách.
- **Khả năng lưu vết và kiểm chứng (`trace` & `reviewer`):** Mọi bước đi qua các nút được ghi vết tuần tự để phục vụ truy nguyên và hậu kiểm trước khi kết thúc ở nhánh `success` hoặc `recovery`.

### 1.6.3. Hai lớp tác tử trong hệ thống Northstar

Kiến trúc tác tử của Northstar Finance Lab được thiết kế phân tách thành hai lớp phối hợp bổ trợ cho nhau theo mục đích sử dụng:

1. **Lớp 1 — Pipeline kiểm chứng có cấu trúc trên LangGraph:** Đảm nhiệm sinh báo cáo cuối ngày (EOD narrative) và các tác vụ phân tích đòi hỏi chuẩn xác số liệu cao. Luồng thực thi gồm chuỗi tuần tự có kiểm soát: `guard → router → specialist → reviewer → success/recovery` (và chuỗi EOD `quant_eod → narrative → reviewer`). Nút `reviewer` hoạt động như cổng gác độc lập, chỉ cho phép phát hành văn bản khi các con số định lượng khớp với dữ liệu gốc.
2. **Lớp 2 — Năm trợ lý chuyên biệt theo ngữ cảnh qua SSE và Trading Office 3D:** Đáp ứng nhu cầu tương tác thời gian thực (*streaming*) trên từng không gian làm việc của người dùng, gồm năm trợ lý chuyên biệt (`AI Gia sư / learn`, `Chuyên gia BCTC / bctc`, `Trợ lý Thị trường / market`, `Chuyên gia Tin tức / news`, và `AI Quant / quant` viết mã Quanta DSL). Mỗi trợ lý chỉ nhận ngữ cảnh màn hình thực tế do máy chủ đóng gói (*server-built grounding*). Song song trong Simulation Lab, phân hệ **Trading Office 3D** hiện thực hóa quy trình nghiên cứu – tranh biện đa góc nhìn với đội ngũ **12 tác tử** mô phỏng phòng phân tích đầu tư (chuyên gia phân tích kỹ thuật, cơ bản, tin tức, cảm xúc xã hội, nhóm tranh biện tăng/giảm, giao dịch viên và kiểm soát rủi ro), lấy cảm hứng từ khung *TradingAgents* [14].

### 1.6.4. Kiểm soát ảo giác: Evidence Refs và kiểm chứng chéo số liệu

Để giải quyết triệt để hiện tượng bịa đặt số liệu của LLM, hệ thống áp dụng cơ chế kiểm soát hai lớp:
- **Ràng buộc bằng chứng (`Evidence Refs` & `ClaimLedger`):** Mỗi nhận định định lượng (*Claim*) trong báo cáo do tác tử tạo ra phải khai báo cặp giá trị và tham chiếu bằng chứng gắn với kết quả trả về từ công cụ đọc dữ liệu. Bộ hậu kiểm tự động phân tích cú pháp số học (hỗ trợ cả dấu thập phân Việt Nam/quốc tế và đơn vị `%`, `VND`, `tỷ`) để đối chiếu với chứng cứ gốc; nếu thiếu bằng chứng, toàn bộ báo cáo bị chặn và trả về thông báo trung thực *"Không có nhận định nào đủ bằng chứng để phát hành"*.
- **Đối chiếu nguyên văn đầu ra định lượng (`verify_narrative_against_quant`):** Với bản tin EOD, bộ kiểm tra đối chiếu trực tiếp các chỉ số lõi (xác suất suy giảm 2 tuần, mức sụt giảm kỳ vọng, điểm số VN-Index, tỷ giá USD/VND) có xuất hiện khớp trong văn bản hay không trước khi lưu phát hành.

### 1.6.5. Truy xuất và tìm kiếm toàn văn (FTS5) cho tài liệu học tập

Đối với không gian học tập Learn Hub và trợ lý AI Gia sư, việc truy xuất đúng đoạn bài học, sách tham khảo hoặc bài báo nghiên cứu giúp câu trả lời bám sát giáo trình thay vì kiến thức tổng quát trôi nổi. Hệ thống sử dụng phần mở rộng tìm kiếm toàn văn **SQLite FTS5** (*Full-Text Search 5*) [19] lập chỉ mục trực tiếp trên kho bài học và học liệu đã xuất bản (`learning_fts_index`), kết hợp cơ chế dự phòng truy vấn chuẩn hóa (`LIKE` fallback) để tìm nhanh đoạn văn bản liên quan trong vài mili-giây mà không cần vận hành thêm cơ sở dữ liệu vector tách rời.

## 1.7. Công nghệ xây dựng hệ thống

### 1.7.1. Backend: FastAPI, Pydantic v2, bất đồng bộ và Server-Sent Events

Tầng dịch vụ backend được xây dựng trên **FastAPI** [16] kết hợp chuẩn xác thực và tuần tự hóa **Pydantic v2** [17]. Việc sử dụng Pydantic v2 bảo đảm mọi hợp đồng dữ liệu (*API contracts*) giữa pipeline định lượng, hệ tác tử và giao diện web được kiểm tra kiểu tĩnh và kiểm định ràng buộc giá trị ngay tại biên hệ thống. Kiến trúc bất đồng bộ (`async/await` trên `uvicorn`) cho phép xử lý đồng thời nhiều yêu cầu I/O mạng tới các nguồn dữ liệu và API LLM mà không nghẽn luồng chính; các tác vụ tính toán nặng (huấn luyện cây, đọc dữ liệu lịch sử, chạy mô phỏng Node) được tách qua `run_in_threadpool` hoặc tiến trình con. Đối với luồng hội thoại của năm trợ lý chuyên biệt và tiến trình phiên Trading Office, hệ thống sử dụng giao thức **Server-Sent Events (SSE)** một chiều qua HTTP chuẩn, giúp truyền từng mảnh văn bản (*token streaming*) và sự kiện trạng thái công cụ với độ trễ thấp mà không cần duy trì kết nối WebSocket phức tạp.

### 1.7.2. Lưu trữ: SQLite chế độ WAL, FTS5 và chiến lược cache

Thay vì triển khai cụm cơ sở dữ liệu quan hệ phân tán gây nặng nề cho môi trường học thuật và triển khai đơn máy, hệ thống lựa chọn **SQLite** cấu hình ở chế độ **Write-Ahead Logging (`PRAGMA journal_mode=WAL`)** [19]. Chế độ WAL tách tệp nhật ký ghi khỏi tệp cơ sở dữ liệu chính, cho phép nhiều luồng đọc diễn ra song song với luồng ghi mà không khóa chéo toàn cục, đáp ứng tốt tải đồng thời vừa phải của ứng dụng web và worker nền. Toàn bộ bảng dữ liệu lịch sử, cấu hình phiên người dùng, nhật ký kiểm định Quanta/AutoQuant và chỉ mục toàn văn **FTS5** nằm gọn trong cấu trúc tệp nhất quán, dễ sao lưu và cô lập hoàn toàn khi chạy bộ kiểm thử tự động.

Để tối ưu độ trễ phản hồi và giảm tải lên các nhà cung cấp dữ liệu miễn phí bên ngoài, hệ thống triển khai chiến lược **cache nhiều tầng**: (1) bộ nhớ đệm trong tiến trình (*in-memory LRU cache* giới hạn số mục và gộp các yêu cầu trùng đang chạy đồng thời *in-flight deduplication*); (2) cache tệp JSON/Parquet trên đĩa với ghi nguyên tử; và (3) cơ chế **TTL kết hợp `stale-while-revalidate`**, cho phép trả về ngay ảnh chụp sạch gần nhất kèm nhãn trạng thái độ tươi trong lúc kích hoạt cập nhật nền.

### 1.7.3. Frontend: React 19, Vite 8 và hệ sinh thái trực quan hóa

Giao diện người dùng được phát triển theo kiến trúc hướng tính năng (*feature-based architecture*), phân chia rõ sáu không gian chức năng (Trang chủ, Learn Hub, BCTC, Thị trường – Danh mục, Tin tức, Simulation Lab) cùng phân hệ xác thực người dùng, dựa trên tổ hợp công nghệ web hiện đại:

- **React 19 (`^19.2.4`) và Vite 8 (`^8.0.1`)** [20], [21]: Nền tảng dựng giao diện thành phần hóa với thời gian đóng gói nhanh và tối ưu hóa phân tách mã nguồn (*code splitting*).
- **Hệ thống CSS Design Tokens (`--pt-*`)**: Chuẩn hóa toàn bộ bảng màu ngữ nghĩa (`--pt-panel`, `--pt-chart`, `--pt-ink`, `--pt-muted`, `--pt-rule`, `--pt-up`, `--pt-vol-up`, `--pt-vol-down`), khoảng cách và phông chữ, bảo đảm tính đồng nhất giữa giao diện sáng/tối và các màn hình desktop/mobile.
- **Lightweight Charts v5 (`^5.1.0`)** [22]: Thư viện biểu đồ tài chính hiệu năng cao sử dụng Canvas của TradingView, phục vụ vẽ đồ thị nến OHLCV, khối lượng giao dịch, chỉ báo kỹ thuật (SMA/EMA/RSI/MACD), đánh dấu điểm mua/bán backtest và đường cong vốn so sánh đối chứng trên AutoQuant.
- **D3 Hierarchy (`3.1.2`)** [23]: Thực hiện thuật toán bố cục `treemapResquarify` cho bản đồ nhiệt vốn hóa và biến động thị trường hơn 1.500 mã cổ phiếu Việt Nam.
- **TanStack React Query v5 (`^5.100.14`)** [24]: Quản lý trạng thái dữ liệu bất đồng bộ phía trình duyệt, tự động cache theo khóa truy vấn và tránh gọi trùng lặp API khi người dùng chuyển qua lại giữa các màn hình.
- **Three.js (`^0.185.1`)** [25]: Dựng các cảnh không gian 3D tương tác bằng WebGL gồm **Trading Office 3D** (quan sát bàn làm việc của các tác tử và phát lại tiến trình phân tích), không gian bàn đọc sách tương tác (*Reader Desk*) trong Learn Hub và sân khấu giới thiệu tương tác tại Trang chủ, có cơ chế tự tạm dừng khi khuất tầm nhìn và dự phòng khi thiếu WebGL.

### 1.7.4. Đóng gói và vận hành: Docker Compose và biến môi trường

Hệ thống được đóng gói thành kiến trúc đa dịch vụ độc lập qua **Docker Compose** [26], gồm ba dịch vụ chính: `app` (máy chủ FastAPI và phục vụ bản dựng tĩnh frontend trên cổng 8000), `trading-office` (dịch vụ chạy riêng quy trình 12 tác tử giao tiếp với `app` qua Unix domain socket dùng chung `office-socket`), và `social-worker` (worker thu thập tin tức/mạng xã hội nền). Các container vận hành với nguyên tắc thắt chặt đặc quyền (`cap_drop: [ALL]`, `no-new-privileges:true`), quản lý khóa API và cấu hình qua tệp biến môi trường `.env` tách khỏi mã nguồn.

## 1.8. Dữ liệu thị trường Việt Nam và chất lượng dữ liệu

### 1.8.1. Hệ sinh thái nguồn dữ liệu thực tế

Northstar Finance Lab không sử dụng dữ liệu giả lập tĩnh mà tích hợp trực tiếp từ hệ sinh thái nguồn dữ liệu mở và chính thống phục vụ từng phân hệ:

- **Dữ liệu chứng khoán Việt Nam:** Bộ thư viện **vnstock** [29] làm cổng kết nối lịch sử nến ngày qua adapter **Entrade/DNSE** và **Vietcap (VCI)** [31]; bảng giá thị trường trực tiếp và thông tin phái sinh từ hệ sinh thái **SSI** [30]; thông tin doanh nghiệp và BCTC theo quý/năm.
- **Dữ liệu kinh tế vĩ mô Việt Nam:** Tổng cục Thống kê (**GSO**) [32] cung cấp chuỗi chỉ số giá tiêu dùng (CPI) và giải ngân FDI; Ngân hàng Nhà nước Việt Nam (**SBV**) [33] cung cấp chuỗi lãi suất điều hành và tỷ giá tham chiếu.
- **Dữ liệu tài chính quốc tế, tài sản số và lịch vĩ mô:** **Yahoo Finance** [34] cho chỉ số chứng khoán quốc tế, tỷ giá FX và hàng hóa; **CoinGecko** [35] cho bảng giá tài sản số; **Finnhub** [36] cho API lịch công bố sự kiện kinh tế.
- **Dữ liệu tin tức tài chính:** Hệ thống **19 nguồn RSS** tài chính trong nước và quốc tế thu thập qua giao thức chuẩn hóa HTTP có hỗ trợ kiểm tra điều kiện `ETag` / `Last-Modified` (`304 Not Modified`) [47].
- **Kho học liệu mở (Learn Hub):** Truy xuất bài báo nghiên cứu định lượng từ **OpenAlex** và **arXiv** (nhánh *Quantitative Finance — `q-fin`*) [37], cùng sách giáo trình mở từ **OpenStax** và **Project Gutenberg** [38].

### 1.8.2. Chuẩn hóa schema, ghép tần suất và xử lý giá trị thiếu

Do dữ liệu thu về từ nhiều nhà cung cấp có cấu trúc trường, múi giờ và đơn vị khác nhau (ví dụ sự khác biệt đơn vị nghìn đồng/đồng giữa bảng giá và lịch sử nến, hoặc định dạng mảng cột so với mảng bản ghi), tầng chuẩn hóa áp dụng ánh xạ về một lược đồ thống nhất (*canonical schema*) theo từng miền dữ liệu. Khi ghép chuỗi vĩ mô tần suất tháng/rời rạc vào chuỗi giao dịch ngày, dữ liệu vĩ mô chỉ được lan truyền về phía trước (*forward-fill*) kể từ thời điểm ghi nhận hiệu lực để tránh rò rỉ tương lai.

Đặc biệt, hệ thống phân tách rạch ròi ba trạng thái của giá trị thiếu nhằm tránh sai số trong định lượng và backtest:
1. **Thiếu dữ liệu từ nguồn (`missing`):** Lưu giữ giá trị trống kèm cờ chỉ thị (`_is_missing`) cho mô hình GBDT tự học, không nội suy tùy tiện bằng giá trị trung bình.
2. **Xác nhận không có giao dịch (`volume = 0`):** Tách biệt với trường hợp thiếu trường khối lượng; trong bộ máy khớp lệnh Quanta, phiên có khối lượng bằng 0 không được phép khớp mua/bán [47].
3. **Lỗi từ nhà cung cấp (`provider_unavailable`):** Ghi nhận mã trạng thái lỗi riêng biệt để giao diện không đánh đồng lỗi kết nối với kết quả giá trị bằng 0.

### 1.8.3. Nguyên tắc trung thực dữ liệu

Xuyên suốt toàn bộ nền tảng là nguyên tắc **trung thực dữ liệu (Data Honesty)**: *thiếu dữ liệu thì hiển thị rõ phần thiếu, tuyệt đối không bịa đặt hay ngụy tạo số liệu*. Mỗi API và màn hình đều công bố siêu dữ liệu độ tươi gồm thời điểm chốt dữ liệu (`as_of`), trạng thái nguồn (`fresh`, `stale`, `degraded`), tên nhà cung cấp thực tế và ghi chú nguồn gốc hình ảnh trong tab Tin tức (`Ảnh: từ nguồn tin` so với `Ảnh: minh họa theo chủ đề` khi feed RSS gốc không đính kèm ảnh) [47].

### 1.8.4. Rủi ro phụ thuộc provider miễn phí và chiến lược dự phòng

Việc khai thác các nguồn dữ liệu cộng đồng và miễn phí tiềm ẩn rủi ro thay đổi cấu trúc API, giới hạn tần suất truy vấn (*rate limit*), lỗi phân quyền (như mã lỗi HTTP 403 khi thiếu gói quyền lịch kinh tế trên Finnhub), độ trễ cập nhật ngoài giờ hoặc thiếu hụt dữ liệu lịch sử sâu trước năm 2012 của một số mã cổ phiếu [47]. Để giảm thiểu rủi ro vận hành, hệ thống thiết lập chiến lược dự phòng đa lớp: chuyển đổi tuần tự giữa các provider (như đối chiếu độ dài chuỗi Entrade và VCI), lưu cache bản dữ liệu sạch gần nhất có gắn nhãn thời điểm, tách biệt kiểm tra sự sống tiến trình (*liveness*) với độ sẵn sàng từng phân hệ dữ liệu (*readiness*), và ghi nhận phạm vi ngày lịch sử thực có trong từng hồ sơ backtest.

## 1.9. Cơ sở pháp lý, đạo đức và an toàn

### 1.9.1. Định vị pháp lý và giới hạn trách nhiệm

Northstar Finance Lab được xây dựng và định vị nghiêm ngặt như một **nền tảng nghiên cứu định lượng, giáo dục tài chính và mô phỏng chiến lược**. Hệ thống không đăng ký hoạt động tư vấn đầu tư tài chính theo quy định của Luật Chứng khoán và không thực hiện môi giới hay khớp lệnh bằng tiền thật. Mọi xác suất rủi ro, điểm số danh mục, kết quả backtest Quanta/AutoQuant và phản hồi từ các trợ lý AI đều mang tính tham khảo học thuật, đi kèm tuyên bố miễn trừ trách nhiệm (*advisory disclaimer*) rõ ràng trong câu lệnh hệ thống và giao diện người dùng (ví dụ trợ lý thị trường tuyệt đối không khuyến nghị mua/bán cụ thể hay đặt giá mục tiêu).

### 1.9.2. Bảo mật khóa API và cô lập dữ liệu người dùng

Hệ thống áp dụng các chuẩn mực an toàn thông tin cơ bản cho ứng dụng web tài chính:
- **Bảo vệ khóa API và thông tin nhạy cảm:** Toàn bộ khóa truy cập LLM và nhà cung cấp dữ liệu được lưu trong biến môi trường phía máy chủ; các thông điệp lỗi trả về API và UI không được chứa tham số xác thực hay khóa API trong chuỗi URL (khắc phục triệt để các rủi ro rò rỉ qua log chẩn đoán).
- **Cô lập phạm vi dữ liệu theo tài khoản:** Phiên đăng nhập xác thực người dùng bảo đảm tách biệt hoàn toàn nhật ký trò chuyện với trợ lý chuyên biệt, tài khoản giao dịch giấy Paper Trading, phiên bản chiến lược Quanta và lịch sử phiên phân tích Trading Office; một tài khoản không thể đọc hoặc can thiệp vào dữ liệu phiên của tài khoản khác.
- **Bảo vệ đặc quyền và kiểm soát nguồn gốc:** Kiểm tra cùng nguồn (*same-origin*), giới hạn công cụ của tác tử ở chế độ chỉ đọc và thắt chặt quyền hệ điều hành trong Docker container.

### 1.9.3. Nguyên tắc minh bạch với người học

Đối với đối tượng sinh viên và người tự học, hệ thống tuân thủ nguyên tắc minh bạch sư phạm: (1) mọi phân tích đều nêu rõ nguồn dữ liệu, kỳ báo cáo tài chính (quý/năm/lũy kế), đơn vị tính và mốc thời gian chốt `as_of`; (2) phân biệt rạch ròi sự kiện đã xác minh với nhận định mô hình hoặc nội dung do AI tổng hợp; và (3) trong phòng luyện thi Learn Hub, giữ nguyên tắc không tiết lộ đáp án trước khi nộp bài khi người học chọn chế độ thi thử nghiêm túc (*Exam mode*), hướng tới phát triển năng lực tư duy độc lập thay vì phụ thuộc vào AI.

---

## Kết chương 1

Chương 1 đã khảo sát bối cảnh thị trường, đối chiếu bốn nền tảng phân tích tài chính tiêu biểu và hệ thống hóa nền tảng lý thuyết – công nghệ làm điểm tựa cho việc xây dựng **Northstar Finance Lab**. Các phân tích lý thuyết được chắt lọc để gắn chặt với nhu cầu hiện thực hóa hệ thống trên **ba trụ cột cốt lõi**:

1. **Định lượng có kiểm định:** Kết hợp mô hình kinh tế lượng VAR(AIC) nắm bắt kênh vĩ mô với các mô hình học máy phi tuyến (HistGradientBoosting hiệu chỉnh Isotonic, GARCH(1,1), Gaussian HMM 3 trạng thái), đồng thời kiểm định chiến lược ngoài mẫu (*Holdout*) dưới các ràng buộc sát thực tế thị trường Việt Nam (`T+2.5` quy ước mở cửa `T+3` trên nến ngày, lô 100 cổ phiếu, phí `0,15%/0,25%`) nhằm triệt tiêu *look-ahead bias*.
2. **Giải thích được (Explainable AI):** Áp dụng thuật toán TreeSHAP để định lượng đóng góp cục bộ và toàn cục của từng biến vĩ mô – kỹ thuật vào mức rủi ro, sau đó chuẩn hóa thành ngôn ngữ dễ hiểu cho người học và nhà đầu tư cá nhân.
3. **Sinh nội dung có kiểm chứng:** Thiết kế kiến trúc đa tác tử hai lớp (pipeline LangGraph có nút hậu kiểm độc lập + 5 trợ lý chuyên biệt SSE và Trading Office 3D) gắn kết chặt chẽ với chỉ mục tài liệu FTS5, cơ chế ràng buộc bằng chứng (`evidence refs`) và nguyên tắc trung thực dữ liệu.

Ba trụ cột lý thuyết này là cơ sở trực tiếp để phân tích yêu cầu, thiết kế kiến trúc, mô hình dữ liệu và xây dựng chi tiết từng phân hệ của hệ thống trong **Chương 2**.
