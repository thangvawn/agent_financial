# Nguồn và tốc độ tải dữ liệu cho Simulation Lab

Ngày 27/11/2026 · Nghiên cứu và đo trên localhost · Phạm vi là cổ phiếu Việt Nam, nến ngày, màn thiết kế backtest và worker paper.

**Đề xuất cho bản kế tiếp:** dùng một lịch sử nến có phiên bản cho mỗi mã và loại giá. Màn thiết kế chỉ đọc khoảng ngày cần xem. Quanta dùng cùng phiên bản dữ liệu để chạy và lưu kết quả. Ưu tiên giảm tải lần đầu và công khai phạm vi lịch sử thực có. Cơ chế cache phía client hiện đã xử lý tốt việc đổi ngày và quay lại mã vừa xem.

## Đo luồng người dùng

Chromium mở trực tiếp màn thiết kế với tài khoản QA mới. API có thể đã có cache trên máy chủ. Các số bên dưới là một lượt quan sát trên localhost. Thời gian thao tác bao gồm điều hướng hoặc chờ biểu đồ xuất hiện, tùy từng hàng. Số request chỉ tính endpoint lịch sử giá. [Log Chromium](../../output/qa/simlab-data-research/browser.json)

| Thao tác | Request lịch sử | Thời gian quan sát |
| --- | ---: | ---: |
| Mở thiết kế, chờ biểu đồ FPT | 1, tải toàn bộ lịch sử ngày | 1.146 ms |
| Đổi sang 02/01/2024–31/12/2025, chờ hiển thị 499 nến | 0 | 27 ms |
| Chuyển sang HPG, chờ biểu đồ | 1, tải toàn bộ lịch sử ngày | 85 ms |
| Quay lại FPT | 0 | 7 ms |

Đo trực tiếp Data Hub bằng GET thông thường. Cột dung lượng là byte của body nhận được. Các mẫu không có Content-Encoding. Lượt FPT thứ hai vẫn chuyển đủ body vì đây là yêu cầu HTTP độc lập. Trong một phép thử riêng bằng module client thật, hai lời gọi FPT đồng thời chỉ tạo một HTTP request. [Số đo API và cache client](../../output/qa/simlab-data-research/baseline.json)

| Mã, kỳ | Nến | Body | Thời gian | Máy chủ báo |
| --- | ---: | ---: | ---: | --- |
| FPT, toàn bộ | 3.665 | 550.070 B | 65,4 rồi 11,9 ms | cached ở cả hai lần |
| FPT, 1 năm | 258 | 39.672 B | 377,6 ms | updated |
| HPG, toàn bộ | 3.661 | 546.196 B | 725,2 ms | updated |
| HPG, 1 năm | 258 | 39.788 B | 102,6 ms | updated |
| SSI, toàn bộ | 3.665 | 547.238 B | 656,6 ms | updated |

Trên 258 phiên giao nhau của từng mã FPT và HPG, OHLC và khối lượng trong phản hồi 1 năm khớp với phản hồi toàn bộ. Mẫu này ủng hộ việc dùng lại lịch sử theo mã để cắt kỳ. Nó chưa chứng minh các nguồn tương đương trên mọi mã hoặc quanh mọi ngày hưởng quyền. Lượt có nhãn updated bao gồm thời gian qua Data Hub, không tách riêng độ trễ từng nhà cung cấp.

## Phép thử giảm dung lượng có đối chứng

Từ cùng một phản hồi FPT, so sánh đường hiện tại với cách chọn 499 phiên ở phía trả dữ liệu, chỉ gửi ngày, OHLCV và metadata tối thiểu. Chạy cả hai tập nến bằng bộ chạy Quanta thật với mẫu Bollinger mặc định, vốn 100 triệu đồng. Hai tập nến sau chuẩn hóa, toàn bộ đường vốn, danh sách lệnh và bộ chỉ số đều trùng nhau. Kết quả có 13 giao dịch đóng, lợi nhuận −3,03%, MDD 7,29%. Cách làm nóng chỉ báo được giữ như nhau. [Đối chứng phát lại](../../output/qa/simlab-data-research/replay.json)

| Nội dung | JSON | Gzip thử ngoại tuyến |
| --- | ---: | ---: |
| Phản hồi hiện tại, 3.665 phiên | 550.070 B | 87.590 B |
| Khoảng yêu cầu, 499 phiên, trường tối thiểu | 45.968 B | 9.309 B |

**Giảm 91,6% dung lượng JSON** trong ví dụ trên. Đây là mức giảm kết hợp của việc cắt khoảng và bỏ trường dư. Kích thước gzip là phép nén thử. Thời gian tải trên mạng di động, độ trễ phân vị 95 và chi phí nhà cung cấp sau triển khai vẫn cần đo.

## Nguồn nào nên dùng?

| Nhu cầu | Chọn cho Northstar | Điều kiện đưa vào sử dụng |
| --- | --- | --- |
| Nến ngày cho nghiên cứu hiện tại | Giữ adapter Entrade/DNSE và VCI qua Vnstock. Hiện adapter thử Entrade trước. Với lịch sử ngày dài của cổ phiếu, nó thử thêm VCI khi bộ giới hạn cho phép và ưu tiên chuỗi VCI nếu dài ít nhất bằng chuỗi Entrade. API trả nhãn chung vnstock. | Ghi lại nguồn thực đã chọn, đơn vị trước/sau chuẩn hóa, giá gốc/điều chỉnh/chưa rõ, ngày đầu–cuối và ngày nhận. Xác minh vùng chồng lấn và sự kiện quyền trước khi nối hai chuỗi. Vnstock có quy ước đơn vị khác nhau giữa nến và bảng giá theo giao diện sử dụng. [Adapter thực tế](../../src/risk_dashboard/modules/data_hub/application/feed_vnstock_client.py) · [Chuẩn hóa của dự án](../../src/risk_dashboard/modules/data_hub/application/feed_history_fetchers.py) · [Tài liệu Vnstock](https://www.vnstocks.com/docs/vnstock/v6/thi-truong-market) |
| Giá mở cửa và cập nhật trong phiên cho paper | Chọn **SSI FastConnect Data** làm ứng viên chạy thử khi có quyền truy cập. SSI công bố API nến và luồng cập nhật giao dịch/OHLCV. Luồng bảng giá SSI sẵn có trong dự án là bằng chứng khác với việc đã tích hợp FastConnect cho Quanta. | Thử xác thực, giới hạn truy vấn, giờ sở, khả năng bù dữ liệu khi mất kết nối và dấu hiệu xác nhận giá mở cửa của từng mã. Đo trước khi quyết định dùng làm nguồn chính. [Danh mục API SSI](https://guide.ssi.com.vn/ssi-products/tieng-viet/fastconnect-data/danh-sach-cac-api) · [Streaming SSI](https://guide.ssi.com.vn/ssi-products/fastconnect-data/streaming-data) |
| Lịch sử dài, cổ tức, chia tách, thay đổi danh sách mã | Đề nghị **FiinGroup Datafeed** cung cấp mẫu lịch sử và dữ liệu sự kiện. Dùng thông báo **VSDC** để đối soát một số sự kiện cụ thể. | Yêu cầu dữ liệu mẫu trước 2012, mã hủy niêm yết, giá gốc, hệ số điều chỉnh, ngày công bố và ngày hiệu lực. Xác nhận độ phủ, cách sửa dữ liệu, quyền lưu trữ/phân phối và chi phí. Tài liệu công khai chưa xác nhận tất cả các trường hoặc quyền này cho dự án. [FiinGroup Datafeed](https://fiingroup.vn/upload/docs/FiinGroup_API_Datafeed.pdf) · [Ví dụ thông báo cổ tức VSDC](https://vsdc.vn/vi/ad/199467) |

Một điểm ảnh hưởng trực tiếp tới backtest dài hạn là API hiện trả **FPT từ 20/03/2012** và **HPG từ 26/03/2012**, trong khi FPT bắt đầu giao dịch từ **13/12/2006**, HPG từ **15/11/2007**. Nếu người dùng chọn từ 2010, cần ghi rõ phần không có lịch sử và cho họ chọn thu hẹp kỳ hoặc đổi nguồn. Bản lưu hiện đã có ngày yêu cầu lẫn ngày thực tế. [Dữ liệu đo](../../output/qa/simlab-data-research/baseline.json) · [Công bố FPT](https://fpt.com/vi/tin-tuc/fpt-duoc-bo-tai-chinh-tang-ky-niem-chuong) · [Công bố Hòa Phát](https://www.hoaphat.com.vn/tin-tuc/hoa-phat-nhan-bang-khen-cua-bo-tai-chinh.html)

## Các điểm cần xử lý trong đường tải

1. **Bản xem trước.** Trình duyệt dùng cache theo mã/kỳ/khung và gộp yêu cầu đang chạy, nến ngày có TTL 5 phút. Preview lấy max rồi lọc ngày ở trình duyệt. Workspace phía sau có thể đồng thời cần max để tính biểu đồ Studio. Khi vào thẳng màn thiết kế, cần hoãn phần việc Studio đến lúc mở biểu đồ, đồng thời tái sử dụng vùng dữ liệu đã có. Nếu chỉ sửa truy vấn của preview, người dùng có thể chịu cả lượt tải khoảng ngày lẫn lượt tải max. Khi đổi ngày trong vùng đã có, tiếp tục lọc tại chỗ. Giới hạn số mục cache client theo dung lượng hoặc LRU khi mở nhiều mã. [Client](../../frontend/src/features/market-portfolio/services/dataHubApi.js) · [Preview](../../frontend/src/features/simulation-lab/pages/components/BacktestPricePreview.jsx) · [Workspace](../../frontend/src/features/simulation-lab/pages/SimulationLabWorkspace.jsx)
2. **Kho lịch sử.** Data Hub đã có cache bộ nhớ tối đa 512 mục, cache JSON trên đĩa, gộp request trong tiến trình và TTL 10 phút cho nến ngày. Mỗi tổ hợp mã/kỳ/khung là một khóa riêng cho cổ phiếu Việt Nam. Cache hết hạn trên đường đọc có thể kéo theo tải lại cả kỳ. Đề xuất lưu nến ngày dùng chung theo mã, cơ sở giá và phiên bản. Đọc theo khoảng, chỉ bổ sung phần thiếu hoặc phần cuối đã thay đổi. Đối với sự kiện điều chỉnh hồi tố, đối soát và tạo bản dữ liệu mới cho đoạn bị ảnh hưởng. Dùng lại cache hiện hữu trong bước đầu. [Điều phối](../../src/risk_dashboard/modules/data_hub/application/feed_history_coordinator.py) · [Kho cache](../../src/risk_dashboard/modules/data_hub/application/feed_cache_store.py)
3. **Độ mới và chất lượng.** as_of của nhánh lấy lịch sử là thời điểm lấy dữ liệu. Cần trả riêng phiên cuối, thời điểm nguồn công bố nếu biết, trạng thái nến hoàn tất, phiên còn thiếu và lý do phục vụ bản cũ. Khi thiếu khối lượng, hiện có nhánh thay bằng 0. Khi thiếu O/H/L, có nhánh dùng close. Bản hiển thị có thể đánh dấu thiếu, còn bộ khớp cần quyết định rõ bộ trường nào đủ cho mỗi hành động. Cache gốc của cả FPT, HPG, SSI đều có hai bản ghi ngày 27/12/2022. Hàm gộp ngày hiện cộng volume. Chỉ cộng khi nguồn xác nhận chúng là hai phần giao dịch riêng. [Chuẩn hóa](../../src/risk_dashboard/modules/data_hub/application/feed_history_fetchers.py) · [Gộp nến](../../src/risk_dashboard/modules/data_hub/application/feed_timeframes.py)
4. **Backtest và paper.** Mỗi backtest lưu nến cùng mã băm nhưng vẫn đọc và chuẩn hóa toàn kỳ trước khi cắt khoảng. Paper đã chia sẻ một lần quan sát thành công cho các phiên cùng mã trong mỗi vòng 60 giây. Nếu lần lấy đó ném lỗi, vòng lặp có thể thử lại cho phiên kế tiếp cùng mã. Đề xuất backtest ghim mã băm nến đầu vào và phiên bản nguồn đã xem, tận dụng bộ dữ liệu dùng chung. Với paper, lấy phần mới từ phiên đã xử lý, kèm phiên giao nhau để phát hiện sửa lịch sử, giờ mở cửa và lịch giao dịch. Cache cả kết quả lỗi ngắn hạn theo mã trong vòng quét. Tách dữ liệu mở cửa được quan sát khỏi nến đã chốt để tránh dùng thông tin cuối ngày vào đầu phiên. [Backtest](../../src/risk_dashboard/modules/pro_lab/application/quanta_versions.py) · [Nến đủ điều kiện](../../src/risk_dashboard/modules/pro_lab/application/quanta_market.py) · [Worker](../../src/risk_dashboard/modules/pro_lab/application/quanta_worker.py) · [Đối soát phiên giấy](../../src/risk_dashboard/modules/pro_lab/application/quanta_paper.py)

## Thứ tự triển khai và nghiệm thu

| Thứ tự | Thay đổi đề xuất | Kiểm chứng qua sản phẩm |
| --- | --- | --- |
| **1. Hiển thị độ phủ và xuất xứ** | Bổ sung nguồn thật, ngày đầu/cuối, ngày yêu cầu so với ngày thực có, loại giá và trạng thái nến. Hồ sơ cũ thiếu thông tin hiển thị “chưa ghi nhận”. | Chọn FPT từ 2010 phải thấy phần trước 20/03/2012 bị thiếu với bộ dữ liệu đã đo. Khi nguồn bị lỗi, màn hình hiện ngày của bản lưu. Paper chỉ hành động trên sự kiện mới đủ điều kiện. |
| **2. Tải theo khoảng và tái sử dụng dữ liệu** | Thêm khoảng ngày vào API với định dạng OHLCV gọn. Giữ hợp đồng cũ cho màn đang dùng. Hoãn chart nền khi vào thẳng designer. Tách cache vùng đã tải khỏi cấu hình chiến lược. Thử gzip và xác thực phiên bản HTTP khi có lợi. | Ca FPT 499 phiên hướng tới dưới 60 KB JSON và dưới 15 KB khi nén. Vào thẳng designer một lần, đổi ngày trong vùng đã có và quay lại FPT còn cache lần lượt tạo 1/0/0 yêu cầu lịch sử. So mã băm nến, từng lệnh, đường vốn và chỉ số trước/sau. Bấm **ALL** vẫn lấy đủ vùng lịch sử thực có. |
| **3. Đồng bộ phần mới và thử nguồn bổ sung** | Thử trên FPT, HPG, SSI, một mã thanh khoản thấp và một mã đã hủy niêm yết. Dùng lịch nghỉ chính thức và đối soát sự kiện quyền. Chỉ chuyển nguồn sau khi giải thích được mọi sai khác trọng yếu. | Đo trong phiên mở cửa, sau chốt phiên, ngày nghỉ và khi nguồn ngắt. Nhiều phiên paper cùng mã sử dụng một lần lấy dữ liệu mới. Sửa giá quá khứ tạo phiên bản mới, còn phát lại bản backtest đã lưu cho cùng kết quả. |

Để đánh giá tốc độ sau khi triển khai, tách thời gian lấy nguồn, đọc cache, tạo phản hồi, truyền qua mạng và vẽ biểu đồ. So sánh nhiều lượt đầu/cuối phiên với cache trống/đã có, desktop và mạng di động giới hạn băng thông. Quan sát p50/p95, byte chuyển, tỷ lệ cache hit, số lần gọi upstream và độ trễ từ khi chốt phiên đến khi có nến. Ngưỡng kích thước trên là mục tiêu cho ca mẫu. Chưa đo SLA nhà cung cấp hoặc hiệu năng khi có nhiều người dùng đồng thời.
