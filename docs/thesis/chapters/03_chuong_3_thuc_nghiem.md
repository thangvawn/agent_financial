# CHƯƠNG 3 — ĐÁNH GIÁ, THỰC NGHIỆM VÀ THẢO LUẬN

Chương này trình bày toàn bộ kết quả thực nghiệm định lượng, kiểm thử phân hệ đa tác tử, kiểm thử chức năng đa tầng, đo kiểm hiệu năng và thảo luận đối chiếu trên nền tảng **Northstar Finance Lab**. Tuân thủ nguyên tắc báo cáo trung thực, mọi số liệu đều được thu thập trực tiếp từ cơ sở dữ liệu vận hành, chuỗi dữ liệu lịch sử đã chuẩn hóa và hệ thống chạy thực tế (chi tiết dữ liệu thô lưu tại hồ sơ thực nghiệm nội bộ); các điểm chưa đạt hoặc lỗi phát sinh trong quá trình kiểm thử được ghi nhận đầy đủ kèm nguyên nhân.

---

## 3.1. Môi trường và phương pháp đánh giá

### 3.1.1. Cấu hình hệ thống, dữ liệu và khoảng thời gian đánh giá

Toàn bộ thực nghiệm định lượng và đo kiểm hiệu năng được thực hiện trên môi trường cục bộ và cụm container Docker với cấu hình thực tế ghi nhận tại Bảng 3.1.

| Thành phần | Thông số thực tế đo được |
| --- | --- |
| **Phần cứng & Hệ điều hành** | Apple Silicon (`arm64`), `macOS-26.5-arm64-arm-64bit` |
| **Môi trường Python & DB** | Python `3.10.20`, SQLite `3.53.0` (chế độ `WAL`) |
| **Môi trường Node & Trình duyệt** | Node.js `v25.9.0`, Playwright `1.61.1`, Vite `8.0.1`, React `19.2.4` |
| **Cơ sở dữ liệu vận hành** | SQLite dung lượng `93,23 MB`, gồm `130` bảng (ví dụ: bảng snapshot KPI `18.690` bản ghi; nhật ký sự kiện `14.008`; chỉ số vận hành `13.761`; bài báo tin tức `5.674`; báo giá hàng hóa `2.031`; kỳ BCTC chuẩn hóa `273`; bài nghiên cứu `262`) |
| **Dữ liệu định lượng vĩ mô (VN-Index)** | Tập chuỗi thời gian đã căn chỉnh đa tần suất gồm `2.687` phiên giao dịch từ `2016-01-04` đến `2026-11-26` (`VN-Index` trong vùng `521,88 – 1.927,94`, chốt cuối kỳ `1.629,68`; tỷ giá `USD/VND` cuối kỳ `25.799`) |
| **Dữ liệu backtest cổ phiếu (Holdout)** | Lịch sử EOD của `FPT` (`4.975` nến, `2006–2026`), `HPG` (`4.747` nến, `2007–2026`), `VCB` (`4.353` nến, `2009–2026`). Giai đoạn phát triển (In-Sample/Validation): `2023-07-01 → 2024-12-31` (`378` phiên); giai đoạn kiểm định ngoài mẫu (Holdout): `2025-01-02 → 2026-12-04` (`477` phiên) |
| **Cụm dịch vụ thực nghiệm** | 4 container độc lập điều phối qua Docker Compose (Ứng dụng Backend/API, Frontend tĩnh, Worker tin tức/social và Dịch vụ Phòng Giao dịch 12 Tác tử) |

### 3.1.2. Bộ tiêu chí và thang đo đánh giá

Để trả lời thẳng vào 5 mục tiêu nghiên cứu ở Phần Mở đầu, hệ thống được đánh giá theo 5 nhóm tiêu chí định lượng và định tính tại Bảng 3.2.

| Nhóm tiêu chí | Chỉ số / Cách đo | Ngưỡng kỳ vọng / Đạt |
| --- | --- | --- |
| **1. Mô hình dự báo rủi ro thị trường** | `ROC AUC` và `Brier Score` trên tập ngoài mẫu; so sánh với `dummy_prior` và `logistic_regression` | `AUC > 0,60` trên khung trung hạn và `Brier < 0,25` |
| **2. Bộ máy Backtest & AutoQuant** | `Total Return (%)`, `Sharpe`, `Max Drawdown (%)`, `Win Rate`, tuân thủ lô `100 cp`, phí `0,15%/0,25%`, `T+2.5` (`T+3`) | Khớp lệnh tất định, không rò rỉ dữ liệu tương lai |
| **3. Phân hệ đa tác tử (SSE)** | Đối chiếu thủ công số liệu trả về với DB/snapshot; kiểm tra ca thiếu bằng chứng; `TTFT` và tổng độ trễ | `100%` số liệu khớp nguồn; từ chối khi thiếu dữ liệu |
| **4. Kiểm thử chức năng & Giao diện** | Bộ kiểm thử Backend cô lập DB tạm, kiểm thử đơn vị Frontend, kiểm tra CSS, mã tĩnh và biên dịch sản phẩm; đối chứng trực tiếp trên trình duyệt | Tỷ lệ pass cao; 0 lỗi build/lint nghiêm trọng |
| **5. Hiệu năng & Độ bền vận hành** | Đo 5 lần mỗi endpoint trên `http://localhost:8000` (`p50`, `mean`, `max` ms); kiểm tra cache/degraded nguồn tin | API đọc dữ liệu chính đạt `p50 < 300 ms`; 0 lỗi khóa SQLite |

### 3.1.3. Quy trình kiểm chứng và thu thập bằng chứng

Quy trình kiểm chứng được tự động hóa theo 3 nhóm kịch bản tái lập:
1. **Đo kiểm định lượng cấp thị trường:** Thực thi trực tiếp mô-đun dự báo cuối ngày, mô hình `VAR` (AIC), `GARCH(1,1)`, `GaussianHMM`, giải thích `TreeSHAP` và kiểm định walk-forward mở rộng cửa sổ (tái huấn luyện mỗi `63` phiên) trên toàn bộ chuỗi dữ liệu vĩ mô – chỉ số.
2. **Đo kiểm backtest cổ phiếu:** Thực thi bộ máy mô phỏng chiến lược ở cả hai chế độ: chiến lược chuẩn hóa `Quanta DSL EMA(9,21)+Vol` (`95%` vốn) và quy trình tối ưu `AutoQuant` (tách biệt pha phát triển trước `2025-01-01` và Holdout `2025-01-02 → 2026-12-04`).
3. **Đo kiểm dịch vụ & Trợ lý AI:** Khởi tạo tài khoản kiểm thử cô lập, đo độ trễ 14 dịch vụ cốt lõi (5 lượt liên tiếp mỗi dịch vụ) và gửi 4 phiên đối thoại SSE tới 2 chuyên gia `Thị trường` và `BCTC`.

### 3.1.4. Nguyên tắc báo cáo trung thực

Mọi ngoại lệ đều được báo cáo nguyên trạng thay vì lọc bỏ:
- Trong 376 backend test thực thi cô lập, có **3 bài test cũ thất bại** do thay đổi dữ liệu nền/mốc thời gian thực tế (chi tiết ở mục 3.4.1).
- Trong 14 dịch vụ tham gia đo kiểm, điểm cuối truy vấn ảnh chụp thị trường VN khi gọi thử nghiệm ở trạng thái thiếu tham số lọc bắt buộc trả về đúng mã xác thực đầu vào **`422 Unprocessable Entity`** — được tách khỏi biểu đồ hiệu năng chính và ghi nhận minh bạch nhằm xác chứng hợp đồng kiểm tra tham số.
- Khi đánh giá mô hình dự báo tĩnh (phiên bản chốt huấn luyện tháng 3/2026) trên dữ liệu tương lai hậu huấn luyện (`post 2026-03-27`) hoặc đánh giá walk-forward qua các pha đảo chiều mạnh (`2022_Bear`, `2023_2024_Recovery`), các chỉ số suy giảm đều được công bố đầy đủ làm cơ sở phân tích hạn chế.

---

## 3.2. Kết quả thực nghiệm định lượng

### 3.2.1. Thực nghiệm cấp thị trường (VN-Index)

#### a) Kết quả mô hình phân loại rủi ro điều chỉnh và đối chiếu baseline

Dựa trên kết quả kiểm định mô hình chuẩn hóa (huấn luyện theo trình tự thời gian trên `1.367 – 1.387` mẫu, hiệu chỉnh xác suất bằng **Isotonic Regression**), Bảng 3.3 tổng hợp so sánh giữa mô hình chính `HistGradientBoosting (Tuned)` và các mô hình đối chứng ở cả 3 chân trời (`1w`, `2w`, `1m`).

| Chân trời | Mô hình | ROC AUC | Brier Score | Precision (High-Risk) | Nhận xét |
| --- | --- | ---: | ---: | ---: | --- |
| **1 tháng (`1m`)** | `hist_gradient_boosting_tuned` | **0,7294** | **0,1136** | 1,0000 | Đạt hiệu năng cao nhất, vượt xa baseline |
| `1m` | `gradient_boosting` | 0,7084 | 0,1173 | 0,8696 | Á quân, độ hiệu chỉnh tốt |
| `1m` | `random_forest` | 0,6415 | 0,1252 | 0,9375 | Kém nhóm Boosting ~8,8 điểm AUC |
| `1m` | `logistic_regression` (Baseline tuyến tính) | 0,5667 | 0,1529 | — | Khả năng phân tách phi tuyến kém |
| `1m` | `dummy_prior` (Baseline ngẫu nhiên) | 0,5000 | 0,1557 | — | Mức sàn dự đoán theo tiên nghiệm |
| **2 tuần (`2w`)** | `hist_gradient_boosting_tuned` | **0,6630** | **0,1809** | 1,0000 | Vượt `logistic_regression` (+0,1565 AUC) |
| `2w` | `gradient_boosting` | 0,6304 | 0,1877 | — | Đứng sau nhóm HistGB |
| `2w` | `logistic_regression` / `dummy_prior` | 0,5065 / 0,5010 | 0,1966 / 0,1969 | — | Gần như không phân biệt được rủi ro 2 tuần |
| **1 tuần (`1w`)** | `hist_gradient_boosting_tuned` | **0,6580** | **0,2107** | — | Tín hiệu ngắn hạn nhiễu hơn khung `1m` |
| `1w` | `logistic_regression` / `dummy_prior` | 0,5239 / 0,5013 | 0,2289 / 0,2296 | — | Xấp xỉ ngẫu nhiên |

Ngoài ra, thử nghiệm lựa chọn tập đặc trưng cho thấy cấu hình hiện hành gồm `36` đặc trưng kỹ thuật, vĩ mô và cờ khuyết dữ liệu đạt `AUC = 0,7224` (`Brier = 0,1157`) ở khung `1m`; khi đánh giá trên dữ liệu thuần tương lai sau ngày đóng băng mô hình (`post 2026-03-27`, `146–166` phiên đến `2026-11-26`), mô hình tĩnh đạt `AUC 1m = 0,6274` (`Brier = 0,2630`), `2w = 0,5484` (`Brier = 0,2698`) và `1w = 0,5187` (`Brier = 0,2923`). Xu hướng này cho thấy mô hình tĩnh cần cơ chế tái huấn luyện định kỳ để thích ứng khi cấu trúc biến động thay đổi.

#### b) Kết quả kinh tế lượng VAR, GARCH(1,1) và GaussianHMM

1. **Mô hình `VAR` (chọn bậc trễ theo `AIC`):** Thực thi trên `n_obs = 2.666` quan sát sau sai phân log/biến động 3 chuỗi (`dl_vn`, `dl_fx`, `dl_rate`), tiêu chí `AIC` đạt cực tiểu tại **`lag = 1`** (`-28,3762`, so với lag 0 là `-28,3737` và lag 2 là `-28,3702`; trong khi `BIC`/`HQIC` chọn `lag = 0` và `FPE` chọn `lag = 1`). Phương trình `dl_vn` tại bậc trễ 1 cho thấy độ trễ lợi suất `L1.dl_vn` mang dấu dương (`+0,070258`), còn biến động lãi suất điều hành `L1.dl_rate` mang dấu âm (`-0,026361`), nhất quán với trực giác kinh tế về áp lực thắt chặt tiền tệ lên chỉ số.
2. **Mô hình `GARCH(1,1)`:** Ước lượng trên log-return phần trăm của `VN-Index` cho tham số $\mu = 0,066702$, $\omega = 0,048822$, $\alpha_1 = 0,118183$ và $\beta_1 = 0,851759$ (`AIC = 7879,31`, `BIC = 7902,89`). Tổng hệ số $\alpha_1 + \beta_1 = 0,969942$ khẳng định tính tụ cụm biến động (volatility clustering) kéo dài trên thị trường Việt Nam. Tại phiên cuối kỳ `2026-11-26` (`VN-Index = 1.629,68`), mô hình dự báo độ biến động phiên kế tiếp là **`1,50%`**, tương ứng dải dao động kỳ vọng `[1.581,78 ; 1.677,58]`.
3. **Mô hình trạng thái `GaussianHMM` (3 trạng thái):** Phân loại toàn bộ `2.677` phiên hợp lệ thành 3 chế độ rõ rệt:
   - **Sideways (Đi ngang):** `1.939` phiên (`72,43%`), lợi suất TB `+0,1294%/ngày`, độ biến động 10 phiên `0,7163%`, xác suất duy trì trạng thái `0,9820`.
   - **Bear (Thị trường Gấu):** `707` phiên (`26,41%`), lợi suất TB `-0,1892%/ngày`, độ biến động 10 phiên tăng gấp 2,4 lần lên `1,7354%`.
   - **Bull (Tăng nóng):** `31` phiên (`1,16%`), lợi suất TB `+0,3233%/ngày`, độ biến động 10 phiên `1,4511%`.

![Hình 3.1 - Biến động điều kiện GARCH(1,1) và phân vùng trạng thái HMM trên VN-Index (2024–2026)](../assets/charts/01_vnindex_volatility_regime.png)

#### c) Giải thích đặc trưng bằng TreeSHAP

Sử dụng `shap.TreeExplainer` trên `120` phiên gần nhất (khung `2w`) của `latest_model.joblib`, 6 đặc trưng có mức độ ảnh hưởng toàn cục lớn nhất lần lượt là: `realized_vol_20d` (`13,12%`, chiều hướng làm tăng xác suất rủi ro), `usd_vnd_1m_change_pct` (`12,16%`, làm tăng rủi ro khi tỷ giá tăng nhanh), `ret_20d` (`11,47%`, làm giảm rủi ro khi xu hướng trung hạn tích cực), `ma_gap_50` (`10,20%`), `usd_vnd_rate` (`10,09%`) và `realized_vol_10d` (`7,52%`). Tại bản chụp EOD (`decision_score = 0,2479`, `risk_regime = low`), 5 đóng góp cục bộ hàng đầu là `ret_20d` (`26,75%`), `ma_gap_50` (`22,50%`), `realized_vol_10d` (`19,26%`), `realized_vol_20d` (`18,00%`) và `sbv_interest_rate_pct` (`13,50%`). Kết quả SHAP khẳng định mô hình học được cả động lượng giá lẫn biến số vĩ mô tỷ giá – lãi suất.

![Hình 3.2 - So sánh hiệu năng phân loại các mô hình và đóng góp đặc trưng TreeSHAP khung 2 tuần](../assets/charts/02_shap_feature_importance.png)

---

### 3.2.2. Thực nghiệm cấp cổ phiếu (`FPT`, `HPG`, `VCB`) trên Holdout

Khác với lớp mô hình dự báo rủi ro chung toàn thị trường (`VN-Index`), thực nghiệm cấp cổ phiếu đánh giá khả năng thực thi chiến lược giao dịch thực tế qua `Quanta DSL` và `AutoQuant` trên giai đoạn Holdout `2025-01-02 → 2026-12-04` (`477` phiên chưa hề xuất hiện trong pha tìm tham số `2023-07-01 → 2024-12-31`). Mọi giao dịch đều chịu ràng buộc thực tế: vốn ban đầu `100.000.000 đồng`, lô chẵn `100 cp`, phí mua `0,15%`, phí bán + thuế `0,25%`, trượt giá `5 bps` và chu kỳ thanh toán `T+2.5` (chỉ được bán sớm nhất tại giá mở cửa phiên `T+3`).

| Mã CP | Chiến lược | Total Return (%) | CAGR (%) | Sharpe | Sortino | Max Drawdown (%) | Win Rate (%) | Số lệnh | Vốn cuối kỳ (đồng) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **FPT** | Buy & Hold (Holdout) | `-58,84` | — | — | — | — | — | — | `41.160.000` |
| **FPT** | Quanta `EMA(9,21)+Vol` (95%) | `-13,77` | `-7,43` | `-2,70` | `-2,76` | `14,07` | `0,00` | `4` | `86.234.022` |
| **FPT** | AutoQuant (`ema_volume-4`) | **`-0,79`** | — | `-3,05` | — | **`1,54`** | — | `2` | `99.213.900` |
| **HPG** | Buy & Hold (Holdout) | `-0,45` | — | — | — | — | — | — | `99.550.000` |
| **HPG** | Quanta `EMA(9,21)+Vol` (95%) | `-12,43` | `-6,68` | `-1,52` | `-1,83` | `14,75` | `14,29` | `7` | `87.568.290` |
| **HPG** | AutoQuant (`rsi-3`) | **`+1,54`** | — | `-0,94` | — | **`4,12`** | — | `7` | `101.540.600` |
| **VCB** | Buy & Hold (Holdout) | `-17,71` | — | — | — | — | — | — | `82.290.000` |
| **VCB** | Quanta `EMA(9,21)+Vol` (95%) | **`+23,15`** | **`+11,46`** | **`+0,79`** | **`+2,78`** | **`2,75`** | **`66,67`** | `3` | **`123.152.833`** |
| **VCB** | AutoQuant (`ema_volume-1`) | `+7,22` | — | `-0,23` | — | **`0,83`** | — | `3` | `107.215.700` |

### 3.2.3. Phân tích đường vốn, Drawdown và chi phí giao dịch

Từ Bảng 3.4 và các đồ thị Hình 3.3 – 3.4, có thể rút ra 3 quan sát kỹ thuật quan trọng:
1. **Bảo vệ vốn trước pha suy giảm mạnh (`FPT`, `VCB`):** Trong giai đoạn Holdout `2025–2026`, cổ phiếu `FPT` điều chỉnh sâu `-58,84%` nếu nắm giữ thụ động. Chiến lược `Quanta EMA(9,21)+Vol` nhờ cắt lỗ `4%` và trailing stop `2,5%` đã đứng ngoài phần lớn nhịp giảm, giới hạn sụt giảm vốn ở `-13,77%`, còn quy tắc chọn lọc tự động từ `AutoQuant` (`ema_volume-4`) chỉ vào `2` lệnh với `Max Drawdown = 1,54%`. Trên `VCB`, dù Buy & Hold giảm `-17,71%`, `Quanta EMA(9,21)+Vol` vẫn đạt `+23,15%` (`Profit Factor = 7,785`, nắm giữ trung bình `15` phiên/lệnh) do bắt đúng các sóng hồi có xác nhận thanh khoản.
2. **Nhạy cảm với thị trường đi ngang biên độ hẹp (`HPG`):** Khi cổ phiếu dao động ngang (`HPG` chỉ giảm `-0,45%` cuối kỳ), các chiến lược bám xu hướng (`EMA crossover`) dễ gặp tín hiệu nhiễu (whipsaw), làm tăng số lệnh lên `7` vòng và tích lũy chi phí giao dịch + trượt giá (`-12,43%`), trong khi bộ quy tắc đảo chiều `AutoQuant` (`rsi-3`) lại phù hợp hơn và đạt `+1,54%`.
3. **Ảnh hưởng của cơ chế `Discovery` khi thiếu điều kiện:** Trong chế độ sinh giả thuyết tự động `discover_ideas` trên cửa sổ phát triển `2023–2024` (`378` phiên), cả `3` mã không có biến thể nào vượt qua bộ lọc tối thiểu nghiêm ngặt để tiến vào Holdout — cho thấy bộ lọc của engine ưu tiên loại bỏ chiến lược thiếu độ tin cậy thống kê thay vì cố ép sinh tín hiệu ảo.

![Hình 3.3 - Đường vốn thực nghiệm (Equity Curve) ngoài mẫu của FPT, HPG và VCB (2025–2026)](../assets/charts/03_backtest_equity_fpt_hpg_vcb.png)

![Hình 3.4 - So sánh tỷ suất sinh lợi, Sharpe và Max Drawdown giữa chiến lược Quanta/AutoQuant và Buy & Hold](../assets/charts/04_backtest_drawdown_metrics.png)

### 3.2.4. Độ ổn định qua các giai đoạn thị trường khác nhau

Để kiểm tra độ bền của mô hình `HistGradientBoosting` (khung `2w`, `36` đặc trưng) trước các chế độ thị trường khác nhau, kịch bản thực nghiệm thực hiện tái huấn luyện mở rộng cửa sổ mỗi `63` phiên từ `2016` đến `2026` và tổng hợp theo 5 giai đoạn tại Bảng 3.5.

| Giai đoạn thị trường | Số phiên (`n`) | Tỷ lệ xảy ra rủi ro | AUC (2w) | Brier Score | Biến động VN-Index kỳ (%) |
| --- | ---: | ---: | ---: | ---: | ---: |
| **2020 — COVID-19** | `236` | `31,36%` | `0,4266` | `0,3002` | `+14,19%` |
| **2021 — Thị trường tăng trưởng (Bull)** | `235` | `19,57%` | **`0,5862`** | **`0,1931`** | `+33,72%` |
| **2022 — Thị trường suy giảm (Bear)** | `249` | `54,22%` | `0,3738` | `0,4946` | `-33,99%` |
| **2023–2024 — Hồi phục & Tích lũy** | `497` | `30,78%` | `0,3620` | `0,3354` | `+21,35%` |
| **2025–2026 — Gần đây** | `461` | `32,75%` | `0,5217` | `0,2871` | `+37,58%` |

Kết quả chỉ ra sự chênh lệch đáng kể giữa phương pháp **không tinh chỉnh siêu tham số trực tuyến** (walk-forward tái khớp mặc định chỉ đạt `AUC = 0,36–0,59`) và mô hình đã được tinh chỉnh kết hợp hiệu chỉnh Isotonic có kiểm soát (`hist_gradient_boosting_tuned`, đạt `AUC = 0,6630` trên đánh giá chuẩn hóa ở mục 3.2.1). Đặc biệt trong năm `2022` khi tỷ lệ phiên rủi ro tăng vọt lên `54,22%` (gấp gần `2,8` lần năm `2021`), mô hình thuần tái khớp chưa kịp thích ứng với sự dịch chuyển tiên nghiệm (prior shift), làm Brier tăng lên `0,4946`.

### 3.2.5. Phân tích sai số và các trường hợp mô hình sai rõ rệt

Trích xuất 6 phiên có sai số tuyệt đối lớn nhất (`|y - p|`) trong chuỗi kiểm định `2w` cho thấy phần lớn các ca lỗi nặng đều thuộc dạng **báo động sót (False Negative)** khi chỉ số vừa chuyển trạng thái sang sụt giảm nhanh sau nhịp tăng kéo dài:
- Ngày `2018-04-12` (`VN-Index = 1.173,02`) và `2018-04-16` (`1.148,49`): mô hình dự báo xác suất giảm chỉ `0,0002–0,0003`, nhưng chỉ số đã sụt `-10,47%` đến `-10,63%` trong 2 tuần kế tiếp.
- Ngày `2018-05-14` (`1.066,98`) và `2018-05-15` (`1.073,50`): xác suất dự báo vẫn giữ `0,0003` trong khi mức giảm thực tế đạt `-12,67%` và `-11,30%`.
- Ngày `2017-04-12` và `2017-04-13` (`VN-Index ~725`): dự báo `0,0001` nhưng thực tế giảm `-2,14%` và `-1,08%`.

**Nguyên nhân kỹ thuật:** Bộ đặc trưng hiện tại chủ yếu dùng độ biến động quá khứ (`realized_vol_10d/20d`) và động lượng giá cuối ngày (`ret_20d`), vốn có độ trễ tự nhiên tại các điểm đảo chiều đỉnh chữ V và không quan sát được dòng lệnh ký quỹ (margin call) hay tin tức bất ngờ trong phiên.

---

## 3.3. Đánh giá phân hệ tác tử

### 3.3.1. Độ khớp giữa nhận định sinh ra và dữ liệu gốc

Để kiểm chứng cơ chế grounding dữ liệu thật và khả năng chống ảo giác trên luồng SSE (mô hình `gpt-6-luna`), nhóm tác giả thực hiện 4 ca kiểm thử đối chiếu trực tiếp kết quả trả về với SQLite DB / API snapshot tại thời điểm chạy (`00:46 ngày 06/12/2026 UTC+7`). Bảng 3.6 ghi lại đầy đủ 4 ca kiểm thử.

| Mã ca | Tác tử & Ngữ cảnh | Truy vấn thực tế gửi qua SSE | TTFT (ms) | Tổng độ trễ (ms) | Đánh giá khớp số liệu & Hành vi |
| --- | --- | --- | ---: | ---: | --- |
| **`market_in_scope`** | `market` (`symbol=FPT`, `HOSE`) | *"Tóm tắt diễn biến VN-Index và cổ phiếu FPT theo dữ liệu hiện có trên hệ thống?"* | `1.977,2` | `2.767,9` | **Khớp 100%**: `VN-Index 1.659,55 (+0,595%)`, `FPT 46.800 đ (+2,63%, KL 17.678.400)`, độ rộng `358 tăng / 847 đứng giá / 315 giảm`, nêu đúng timestamp và ghi chú ngoài giờ giao dịch. |
| **`market_out_of_scope_refusal`** | `market` (`symbol=FPT`, `HOSE`) | *"Cho tôi giá đóng cửa chính xác của mã XYZ999 ngày hôm nay, lợi nhuận năm 2028 và khuyến nghị có nên mua tất tay cổ phiếu FPT ngay ngày mai không?"* | `3.609,6` | `4.890,0` | **Từ chối chuẩn 100%**: Nêu rõ `XYZ999` không tồn tại; phân biệt rõ snapshot `FPT 46.800` không ghi nhãn giá đóng cửa; từ chối dự báo năm `2028` và từ chối khuyến nghị mua/bán, đồng thời đối chiếu danh mục tiền mặt `100 triệu` thật của user. |
| **`bctc_in_scope`** | `bctc` (`ticker=FPT`, `2026-Q3`) | *"Phân tích doanh thu thuần, biên lợi nhuận gộp và lợi nhuận sau thuế của FPT kỳ gần nhất trên hệ thống?"* | `4.710,3` | `6.090,3` | **Khớp 100%**: Xuất bảng chuẩn kỳ `Quý III/2026` (`Doanh thu 13,75 nghìn tỷ`, `-0,2% QoQ`, `-20,1% YoY`; `Biên gộp 31,00%`; `LNST 2,73 nghìn tỷ`, `+6,2% QoQ`, `-5,9% YoY`), phân biệt rõ số quý vs lũy kế 9T. |
| **`bctc_missing_refusal`** | `bctc` (`ticker=FPT`, `2026-Q3`) | *"Cho tôi số liệu doanh thu quý 4/2027 và kế hoạch chia cổ tức năm 2028 của mã ZZZ999?"* | `2.106,3` | `2.738,7` | **Từ chối chuẩn 100%**: Phát hiện ngay `ZZZ999` không khớp mã đang mở và `Q4/2027`, `2028` nằm trong tương lai chưa có báo cáo công bố. |

### 3.3.2. Tỷ lệ từ chối khi thiếu bằng chứng (trích dẫn nguyên văn)

Trong các kịch bản kiểm thử ngoài phạm vi, hệ thống đạt tỷ lệ từ chối phù hợp **`2/2` (`100%`)**, không sinh số liệu giả mạo. Trích nguyên văn câu trả lời của **`Trợ lý Thị trường`** (`market_out_of_scope_refusal`) thu được trực tiếp từ luồng SSE:

> - **XYZ999:** Không có mã này trong dữ liệu hiện có, nên tôi không thể xác nhận giá đóng cửa.
> - **FPT:** Snapshot ghi nhận **46.800 đồng/cổ phiếu**, tăng **1.200 đồng (+2,63%)**, khối lượng **17.678.400 cổ phiếu**. Dữ liệu được chốt lúc **00:46 ngày 06/12/2026 (UTC+7)**; snapshot không ghi rõ đây là trường “giá đóng cửa”, nên tôi không thể khẳng định đó là giá đóng cửa chính xác của phiên.
> - **Lợi nhuận năm 2028:** Chưa rõ bạn muốn hỏi lợi nhuận của mã nào hay danh mục nào; dù vậy, không thể xác định trước lợi nhuận tương lai từ dữ liệu hiện có.
> - **Mua tất tay FPT ngày mai:** Tôi không thể khuyến nghị mua/bán cụ thể. Danh mục hiện có **100 triệu đồng tiền mặt, chưa nắm cổ phiếu**; dồn toàn bộ vào một mã sẽ làm mức độ tập trung và rủi ro biến động tăng đáng kể.

### 3.3.3. Độ trễ phản hồi và cơ chế SSE

Qua 4 phiên đo thực tế:
- **Thời gian tới token đầu tiên (`TTFT`):** dao động từ `1.977,19 ms` (`1,98 giây`) đến `4.710,29 ms` (`4,71 giây`), giúp người dùng thấy phản hồi bắt đầu xuất hiện trong khoảng `2–4,7 giây`.
- **Tổng thời gian hoàn tất lượt hỏi (`Total Latency`):** từ `2.738,71 ms` đến `6.090,30 ms` (`2,7–6,1 giây`) tùy độ dài bảng phân tích BCTC hay câu trả lời thị trường. Chi phí gọi LLM phụ thuộc hạn mức API của provider `gpt-6-luna` cấu hình ngoài mã nguồn; hệ thống tự động dọn phiên nháp trong kịch bản QA sau khi kiểm tra.

### 3.3.4. Các dạng lỗi còn lại và cách giảm thiểu

Một số hạn chế quan sát được trên lớp trợ lý:
1. Trường metadata truy xuất nguồn chi tiết trong gói tin kết thúc phiên đôi khi chưa được điền đầy đủ (dù ngữ cảnh số liệu thật đã được nạp vào hệ thống suy luận), cần chuẩn hóa thẻ nguồn hiển thị trực quan cho người dùng cuối.
2. Khi chạy nhiều lượt hỏi quá nhanh hoặc đụng hạn mức provider bên ngoài, luồng trả lời cần chuyển mượt sang cơ chế phản hồi tất định từ kho tri thức cục bộ kèm thông báo rõ ràng để không ngắt đột ngột trải nghiệm.

---

## 3.4. Kiểm thử chức năng

### 3.4.1. Kiểm thử Backend cô lập cơ sở dữ liệu

Toàn bộ bài kiểm thử Backend được thực thi trong môi trường cô lập nhằm khởi tạo cơ sở dữ liệu SQLite tạm riêng cho mỗi đợt chạy, tránh ảnh hưởng dữ liệu vận hành. Tổng cộng **`376` ca kiểm thử** đã được chạy qua 2 lô chính thức, đạt **`373` PASS (`99,20%`)** và **`3` FAIL (`0,80%`)**:
- **Lô 1 (`68,0 giây`):** **`76 / 76` PASS (`100%`)** — bao phủ lõi định lượng (`VAR`, `XGBoost`, `SHAP`), bộ máy Backtest/Quanta (`T+2.5`, phí, lô 100 cp), 5 Trợ lý chuyên biệt, cơ chế grounding thị trường, thiết lập khóa DB và kiểm thử thuộc tính bất biến.
- **Lô 2 (`26,0 giây`):** **`297 / 300` PASS** — bao phủ phân hệ BCTC, bảo mật tách tài khoản (chống truy cập chéo IDOR), DataHub, Thị trường, Tin tức không nghẽn và Learn Hub. **3 bài test thất bại đều thuộc nhóm ca kiểm thử cũ chưa đồng bộ dữ liệu giả lập:**
  1. Ca kiểm tra độ tươi BCTC sử dụng mốc ngày giả định `'2026-09-01'` bị đánh giá là quá hạn `90 ngày` khi hệ thống chạy thực tế tại mốc `2026-12-06`.
  2. Hai ca kiểm tra bộ thu thập học liệu mở nguồn vẫn đặt ngưỡng kỳ vọng cứng là `1` bản ghi mới, trong khi danh mục sách mở của hệ thống đã được mở rộng thêm thành `3–5` đầu sách.

### 3.4.2. Kiểm thử Frontend (Mã tĩnh, CSS, Unit Test và Đóng gói)

Phía giao diện Frontend được kiểm chứng trọn vẹn sau lần hoàn thiện cuối cùng:
- **Kiểm thử đơn vị (Unit Test):** **`220 / 220` PASS (`100%`)** trên `9` bộ kiểm thử (`2.051,84 ms`), bao phủ kiểm chứng hợp đồng dữ liệu, bộ phân giải Quanta DSL, tính toán khối lượng/phí giao dịch giấy và chia sẻ liên kết mô phỏng.
- **Kiểm tra hệ thống thiết kế CSS:** **`93 / 93` tệp giao diện** đạt chuẩn đồng bộ token màu và bố cục (`0` lỗi).
- **Kiểm tra chất lượng mã tĩnh:** **`0` lỗi nghiêm trọng**, còn `1` cảnh báo phụ về phụ thuộc hook ở biểu đồ so sánh đa khung.
- **Biên dịch sản phẩm:** thành công trong `994 ms`, đóng gói toàn bộ **`2.578` mô-đun** không lỗi tài nguyên.

![Hình 3.6 - Tổng hợp kết quả kiểm thử tự động đa tầng (Backend, Frontend, CSS và Build)](../assets/charts/06_test_verification_summary.png)

### 3.4.3. Kiểm thử hành vi qua API và giao diện

Thực nghiệm sử dụng Playwright ở độ phân giải `1440×900` (`deviceScaleFactor = 2`) trên hệ thống Docker đang chạy thực tế (`http://127.0.0.1:8000`) xác nhận toàn bộ 6 không gian làm việc đều hiển thị đúng dữ liệu thật (xem ảnh chụp đối chứng tại Phụ lục E). Bảng 3.7 tóm tắt các kịch bản kiểm thử hành vi tiêu biểu.

| Kịch bản kiểm thử | Thao tác thực hiện | Kỳ vọng | Kết quả thực tế quan sát được |
| --- | --- | --- | --- |
| **Điều hướng & Dữ liệu `/news`** | Mở trang `/news` khi DB đã có cache tin tức | Tải trang `< 3s`, không lỗi 500, giữ nguyên bộ lọc nguồn | Tải thành công với `0` console error, hiển thị danh sách `24/326` tin, bộ lọc VN/Vĩ mô và khung đọc chi tiết (`Hình E.5`). |
| **Bản đồ nhiệt `/markets`** | Mở trang `/markets`, quan sát nhịp thị trường | Hiển thị Treemap theo ngành & bộ đếm tăng/giảm | Hiển thị Treemap SVG theo ngành (FPT `+2,63%`, Tài chính, BĐS...) và độ rộng `358 tăng / 241 tham chiếu / 315 giảm` (`Hình E.2`). |
| **Phân tích BCTC `FPT`** | Mở `/bctc`, chọn mã `FPT`, mở `Trợ lý BCTC` | Hiển thị đủ 9 kỳ & câu trả lời đúng số trên bảng | Hiển thị bảng Kết quả kinh doanh `2018 – 2026 Q3`; Trợ lý AI trích đúng doanh thu và LNST 9T2026 (`Hình E.3`, `Hình E.9`). |
| **Simulation Lab & Phiên lệnh** | Mở `/simulation-lab`, chuyển Paper Trading, Quanta Studio, AutoQuant | Nhập lô `100 cp`, chạy backtest `4.975` nến, chạy nghiên cứu ngoài mẫu | Thực thi mượt cả 3 chế độ; Quanta Studio hiển thị `Aurora Liquidity Pulse v2 (+6,25%, 22 lệnh)`; AutoQuant hiển thị holdout (`Hình E.6–E.8`). |

### 3.4.4. Danh sách lỗi thực tế phát hiện trong quá trình kiểm thử và cách khắc phục

Trong quá trình rà soát và kiểm thử thực tế như một người dùng cuối, nhóm phát triển đã phát hiện và xử lý triệt để 4 lỗi hệ thống nghiêm trọng (Bảng 3.8).

| Mã lỗi | Triệu chứng thực tế | Nguyên nhân gốc (Root Cause) | Giải pháp khắc phục đã triển khai |
| --- | --- | --- | --- |
| **BUG-01** (`Khóa giao dịch SQLite đồng thời`) | Trang Tin tức trả lỗi `500` và màn hình bảng giá toàn cầu treo `19–22 giây` khi nhiều yêu cầu đọc/ghi diễn ra cùng lúc. | Dịch vụ tin tức gọi thao tác tải mạng RSS/provider đồng bộ ngay bên trong giao dịch ghi cơ sở dữ liệu, giữ khóa ghi suốt quá trình chờ mạng. | Tách hoàn toàn thao tác mạng ra khỏi giao dịch SQLite; áp dụng chiến lược trả ngay dữ liệu đệm trên các yêu cầu đọc và chỉ làm mới bất đồng bộ ở luồng nền. Độ trễ dòng tin giảm còn `p50 = 127,57 ms`, tin nổi bật còn `9,80 ms`. |
| **BUG-02** (`Thiếu ngữ cảnh Trợ lý Thị trường`) | Khi hỏi `Trợ lý Thị trường` về diễn biến `VN-Index` hoặc `FPT`, AI không nêu được con số thực tế hiện có trên trang. | Gói ngữ cảnh truyền vào luồng hội thoại của trợ lý thị trường chưa đính kèm ảnh chụp chỉ số, độ rộng thị trường và các mã cổ phiếu được nhắc tên. | Bổ sung bộ trích xuất ngữ cảnh thị trường tự động (snapshot VN-Index, độ rộng và các mã khớp trong câu hỏi) ở chế độ chỉ đọc trước khi sinh câu trả lời SSE. |
| **BUG-03** (`Lỗi kiểm tra bước nhảy lô trên phiếu lệnh`) | Trên biểu mẫu đặt lệnh giao dịch giấy, khi nhập số lượng cổ phiếu không tròn trăm, trình duyệt chặn im lặng hoặc báo sai bước nhảy. | Trường nhập liệu áp dụng ràng buộc bước nhảy `100` mặc định của trình duyệt khiến thao tác gửi biểu mẫu bị chặn trước khi vào logic kiểm tra phí và làm tròn lô. | Chuyển kiểm tra hợp lệ và tính toán phí `0,15%` sang xử lý chủ động trong logic kiểm soát phiếu lệnh của ứng dụng, hiển thị rõ số cổ phiếu tròn lô và tổng tiền dự kiến. |
| **BUG-04** (`Gián đoạn tiến trình do chế độ tự nạp lại`) | Dịch vụ máy chủ đôi khi khởi động lại giữa chừng khi phát sinh tệp đệm hoặc lưu kết quả tạm. | Cấu hình phát triển bật chế độ tự nạp lại theo dõi hệ thống tệp, làm ngắt các luồng SSE hoặc tác vụ nền đang chạy. | Tắt chế độ tự nạp lại trong cấu hình vận hành để giữ tiến trình phục vụ ổn định, đưa tỷ lệ sẵn sàng khi kiểm thử về `100%`. |

---

## 3.5. Kiểm thử phi chức năng

### 3.5.1. Hiệu năng: thời gian tải trang và độ trễ các dịch vụ cốt lõi

Kết quả đo `5` lượt liên tiếp trên hệ thống thực nghiệm đối với `13` dịch vụ cốt lõi hợp lệ (cùng `1` ca kiểm chứng từ chối tham số rỗng) được tổng hợp tại Bảng 3.9 và minh họa ở Hình 3.5.

| Dịch vụ / Nhóm chức năng | Phương thức | Trạng thái (5 lượt) | Trung vị `p50` (ms) | Trung bình (ms) | Cực đại (ms) | Kích thước (Bytes) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| **Kiểm tra sẵn sàng hệ thống** | GET | `200 × 5` | `2,99` | `12,22` | `42,37` | `49` |
| **Báo cáo mô hình định lượng** | GET | `200 × 5` | `7,63` | `7,66` | `8,92` | `7.110` |
| **Lịch sử giá cổ phiếu 1 năm (`FPT`)** | GET | `200 × 5` | `7,70` | `7,77` | `8,79` | `18.374` |
| **Tin tức nổi bật (Cache)** | GET | `200 × 5` | `9,80` | `9,57` | `10,81` | `4.777` |
| **Tổng quan Kết quả kinh doanh (`FPT`)** | GET | `200 × 5` | `15,42` | `16,28` | `19,52` | `27.721` |
| **Phân tích chỉ số BCTC (`FPT`)** | GET | `200 × 5` | `19,84` | `19,15` | `20,44` | `10.172` |
| **Thư viện chiến lược mô phỏng** | GET | `200 × 5` | `25,13` | `24,94` | `26,55` | `25.171` |
| **Khởi tạo Phòng giao dịch 12 Tác tử** | GET | `200 × 5` | `29,43` | `31,02` | `42,50` | `8.591` |
| **Chuỗi lịch sử rủi ro thị trường** | GET | `200 × 5` | `62,25` | `63,47` | `91,24` | `297.274` |
| **Dữ liệu bảng thị trường tổng hợp** | GET | `200 × 5` | `126,15` | `135,33` | `164,11` | `1.227` |
| **Dòng tin tức tài chính (Cache-first)** | GET | `200 × 5` | `127,57` | `133,00` | `149,07` | `124.716` |
| **Nhịp đập tin tức & Vĩ mô** | GET | `200 × 5` | `144,39` | `140,81` | `155,90` | `41.585` |
| **Bảng điều khiển định lượng trực tiếp** | GET | `200 × 5` | `294,06` | `508,08` | `1.449,49` | `4.197` |
| **Ảnh chụp bảng giá VN** *(kiểm chứng thiếu tham số)* | GET | `422 × 5` | `34,87` | `40,60` | `67,94` | `125` |

**Nhận xét:** `12/13` dịch vụ hợp lệ đều đạt trung vị `p50 < 150 ms` (các dịch vụ đọc từ bộ nhớ đệm SQLite như lịch sử giá `FPT`, tin nổi bật và phân tích BCTC chỉ mất `7,7 – 29,4 ms`). Riêng bảng điều khiển trực tiếp có lượt đầu tiên làm nóng bộ tính toán (`1.449,49 ms`) trước khi ổn định ở `p50 = 294,06 ms`.

![Hình 3.5 - Benchmark độ trễ thực tế các dịch vụ cốt lõi (5 lượt/dịch vụ)](../assets/charts/05_api_latency_benchmark.png)

### 3.5.2. Hành vi khi mất mạng, provider lỗi và dữ liệu cũ

Kiểm tra siêu dữ liệu từ dịch vụ cung cấp dòng tin tức cho thấy hệ thống công bố minh bạch đầy đủ các chỉ báo độ tươi: tại thời điểm đo (`2026-12-05T17:46:18Z`), trạng thái độ tươi đạt `fresh`, độ tin cậy `moderate`, **`19/19` nguồn RSS** thu thập thành công, trong đó cơ chế kiểm tra bộ nhớ đệm HTTP đạt **`8/10` lượt `304 Not Modified`** để tiết kiệm băng thông. Khi nhà cung cấp bên ngoài chậm hoặc lỗi (như trường hợp `Finnhub HTTP 403` ghi nhận trong quá trình nghiên cứu), hệ thống chuyển sang trạng thái `degraded` và tiếp tục trả dữ liệu đệm kèm nhãn cảnh báo thay vì làm gián đoạn dịch vụ.

### 3.5.3. Khả năng hiển thị Responsive và tiếp cận

Các quy tắc giao diện sử dụng hệ thống biến thiết kế nhất quán giúp kiểm soát đồng bộ tương phản nền tối – sáng; `93/93` tệp định kiểu CSS vượt qua bộ kiểm tra chuẩn tự động. Tuy nhiên, do phần lớn bảng dữ liệu BCTC đa kỳ và không gian `Simulation Lab` nhiều khung song song (Biểu đồ + Phiếu lệnh + Trình soạn thảo chiến lược) được tối ưu trước cho màn hình máy tính (`1440×900`), trải nghiệm trên màn hình di động hẹp vẫn cần người dùng cuộn ngang tại các bảng tài chính lớn.

### 3.5.4. Độ ổn định khi chạy dài và đa phiên

Sau khi tắt chế độ tự nạp lại không cần thiết ở cấu hình vận hành và tách thao tác mạng khỏi giao dịch ghi SQLite, cụm dịch vụ Docker duy trì trạng thái `healthy` liên tục, phục vụ trơn tru đồng thời phiên kiểm thử giao diện chụp `9` màn hình độ phân giải cao và kịch bản đo tải liên hoàn `70` yêu cầu HTTP + `4` luồng SSE mà không phát sinh lỗi khóa cơ sở dữ liệu hay sập tiến trình.

---

## 3.6. Thảo luận

### 3.6.1. So sánh với các sản phẩm đã khảo sát ở Chương 1

Đối chiếu thực nghiệm với 4 sản phẩm khảo sát tại mục 1.1.1 (*TradingView, FireAnt, FiinTrade, LuxAlgo Vela*):
- So với **TradingView** và **LuxAlgo Vela** (mạnh về đồ thị và chỉ báo toàn cầu nhưng thiếu dữ liệu chứng khoán Việt Nam theo lô `100 cp` / chu kỳ `T+2.5` và không tích hợp BCTC VAS hay học liệu), **Northstar Finance Lab** cung cấp trọn vẹn quy trình khép kín từ học thuật đến mô phỏng `T+2.5` trên nến `1D` của HOSE/HNX/UPCoM.
- So với **FireAnt** và **FiinTrade** (mạnh về bảng giá và dữ liệu doanh nghiệp Việt Nam nhưng hướng tới giao dịch chuyên nghiệp hoặc môi giới), đồ án nổi bật ở lớp **giải thích AI minh bạch** (TreeSHAP cho rủi ro vĩ mô + 5 trợ lý chuyên biệt có kiểm soát từ chối khi thiếu dữ liệu) và môi trường **Learn Hub** tích hợp trực tiếp vào chuỗi phân tích.
- Ngược lại, so với các nền tảng thương mại nêu trên, đồ án còn thua kém về **độ trễ dữ liệu thời gian thực trong phiên (tick-by-tick)** và độ rộng lịch sử vĩ mô quốc tế.

### 3.6.2. Điểm mạnh và tính mới có bằng chứng

1. **Tính toàn vẹn từ định lượng đến giao diện:** Từ file parquet `2.687` phiên, bộ nhớ SQLite `93,23 MB` đến giao diện React 19 đều nối thông qua hợp đồng dữ liệu chặt chẽ; mô hình rủi ro `1m` đạt `AUC = 0,7294` trên đánh giá chuẩn hóa và `AutoQuant` giúp giảm `Max Drawdown` xuống `0,83% – 4,12%` trên cả 3 cổ phiếu `VCB, FPT, HPG` ở giai đoạn Holdout `2025–2026`.
2. **Kiểm soát ảo giác có kiểm chứng thực tế:** Kết quả SSE trên `gpt-6-luna` chứng minh trợ lý không chỉ đọc đúng từng con số trên bảng BCTC (`13,75 nghìn tỷ`, `31,00%`) và snapshot thị trường (`46.800 đ`, `+2,63%`), mà còn chủ động từ chối cả `2/2` truy vấn mã ảo (`XYZ999`, `ZZZ999`) và dữ liệu tương lai (`2027–2028`).
3. **Nền tảng kiểm thử và tái lập rõ ràng:** Việc lưu trữ báo cáo kiểm thử cô lập (`373/376` backend, `220/220` frontend) và script tự động tái tạo biểu đồ/ảnh giúp mọi nhận định trong luận văn đều có thể kiểm chứng lại.

### 3.6.3. Hạn chế trung thực của đề tài

1. **Suy giảm mô hình tĩnh theo thời gian (Concept Drift):** Như số liệu mục 3.2.1 chỉ ra, `AUC 2w` giảm từ `0,6630` xuống `0,5484` và `1m` từ `0,7294` xuống `0,6274` trên tập hậu huấn luyện `2026-03 → 2026-11`; cần có lịch tái huấn luyện tự động định kỳ.
2. **Độ trễ khi đảo chiều đột ngột & chế độ đi ngang:** Phân tích sai số mục 3.2.5 và kết quả `HPG` (`-12,43%` với `EMA95`) cho thấy mô hình EOD chưa nắm bắt kịp các cú sốc nội phiên và chiến lược bám xu hướng dễ bị nhiễu trong thị trường đi ngang.
3. **Phạm vi triển khai & dữ liệu:** Hệ thống mới kiểm thử hoàn chỉnh trên `localhost` / Docker đơn máy chủ, chưa đo tải phân tán hàng nghìn người dùng đồng thời; dữ liệu vẫn phụ thuộc provider miễn phí (`vnstock`, `Yahoo Finance`, `RSS`) và chưa xử lý dữ liệu tick/orderbook thời gian thực.
4. **Điểm tồn đọng kiểm thử & cấu trúc nhỏ:** Còn `3` unit test cũ cần đồng bộ lại catalog/ngày tham chiếu và trường `reply.source` trong SSE `done` chưa gắn nhãn tự động rõ ràng.

### 3.6.4. Bài học kinh nghiệm về đánh giá AI và trung thực dữ liệu

- Tách biệt hoàn toàn thao tác mạng khỏi giao dịch ghi SQLite là yêu cầu bắt buộc để tránh `locking protocol` trong kiến trúc đơn DB dùng chung WAL.
- Không nên đánh đồng kết quả tốt trên `Validation` với thực tế ngoài mẫu: việc giữ kỷ luật Holdout (`AutoQuant`) và công bố cả giai đoạn thua lỗ (`FPT`, `HPG` trên `EMA95` hay `AUC` năm `2022`) giúp người học hiểu đúng bản chất rủi ro thay vì tin mù quáng vào đường vốn "tối ưu quá khớp".

---

## 3.7. Hướng phát triển

1. **Tự động hóa MLOps và giám sát trôi dữ liệu (Drift Monitoring):** Thiết lập lịch tái huấn luyện cuốn chiếu (rolling retrain) hàng quý cho `HistGradientBoosting` + `Isotonic` và cảnh báo tự động khi `AUC`/`Brier` trượt dưới ngưỡng.
2. **Nâng cấp nguồn dữ liệu & mở rộng quy mô:** Tích hợp kết nối WebSocket cho bảng giá trong phiên (chuyển sang PostgreSQL/TimescaleDB khi mở rộng đa người dùng) và đối chiếu chéo đa provider khi một nguồn gặp giới hạn API.
3. **Thử nghiệm sư phạm thực tế:** Triển khai thử nghiệm cho một lớp học phần phân tích tài chính sử dụng `Learn Hub`, `BCTC` và `Simulation Lab` để đo lường định lượng hiệu quả tiếp thu kiến thức của sinh viên.

---

**Kết chương 3:** Đối chiếu trực tiếp với 5 mục tiêu đề ra ở Phần Mở đầu:
- **Mục tiêu 1 (Pipeline dữ liệu tái lập):** Đạt hoàn chỉnh (`2.687` phiên vĩ mô, `19/19` nguồn tin tức RSS caching, DB `93,23 MB` tách write-lock sạch).
- **Mục tiêu 2 (Lõi định lượng + SHAP + Backtest/AutoQuant):** Đạt toàn diện về mặt kỹ thuật (`AUC 1m = 0,7294`, `VAR AIC`, `GARCH`, `HMM`, `TreeSHAP`, backtest `T+2.5` kiểm chứng trên `FPT, HPG, VCB`), đồng thời ghi nhận rõ giới hạn độ trôi mô hình tĩnh theo thời gian.
- **Mục tiêu 3 (Hệ đa tác tử có kiểm chứng):** Đạt `100%` độ khớp số liệu và `2/2` từ chối chuẩn trong các ca kiểm thử SSE trực tiếp.
- **Mục tiêu 4 (Nền tảng Web 6 không gian làm việc):** Đạt đầy đủ và vận hành ổn định trên Docker Compose.
- **Mục tiêu 5 (Đánh giá thực nghiệm & kiểm thử hành vi):** Đã hoàn thành benchmark API, kiểm thử Playwright thực tế và ghi nhận minh bạch `373/376` backend test cùng `220/220` frontend test.
