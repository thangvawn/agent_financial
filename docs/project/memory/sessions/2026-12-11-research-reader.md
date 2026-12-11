# Trình đọc Research Hub

Mở một bài trong thư viện hoặc mở lại bản dịch từ danh mục sẽ đưa người học vào một hộp thoại phủ toàn bộ cửa sổ. Thư viện bên dưới giữ bộ lọc và vị trí cuộn. Màn hình rộng trên 900 px mặc định đối chiếu hai bản đã có, màn hình hẹp ưu tiên bản dịch. PDF.js 5.7.284 tải tài liệu qua cơ chế xác thực hiện có. Thư viện đọc, worker, phông chữ và bộ ánh xạ của PDF.js được phục vụ từ cùng origin. Mỗi bản có số trang riêng, trừ tác vụ bảo toàn trang có cùng số trang.

Ở 1440 × 900, chiều rộng mỗi khung PDF tăng từ 504 lên khoảng 720 px và mép trên chuyển từ y=425 lên y=96. Ở 390 × 844, bản dịch hiện ngay khi mở với trang giấy rộng 382 px. Đã chạy Chrome trên bản local cổng 19865 với *finreportr* (1/2 trang) và *Fusing Narrative Semantics for Financial Volatility Forecasting* (9/10 trang). Đã thử toàn màn hình của Learn Hub và của reader, tải hai PDF, sao chép chữ, mở liên kết trích dẫn, giữ trang khi xoay khung nhìn, tải lại sau lỗi kết nối và quay về tài liệu đã mở từ danh mục. Kiểm thử điện thoại dùng viewport giả lập. 243 unit test frontend, ESLint, kiểm tra CSS và production build đã đạt.

[Ảnh desktop](../../../../output/qa/research-reader/desktop-reader.png) · [Ảnh mobile](../../../../output/qa/research-reader/mobile-reader.png) · [Đo trước thay đổi](../../../../output/playwright/research-reader-baseline/baseline.json) · [Đo và thao tác sau thay đổi](../../../../output/qa/research-reader/browser.json) · [Đối chiếu từng trang cuối và trích dẫn](../../../../output/qa/research-reader-dual-pdf/verification.json) · [Thử lỗi tải và xoay màn hình](../../../../output/qa/research-reader-independent/report.json).

## Tham chiếu thiết kế

Đã mở Mozilla PDF.js, chuyển trang và xem thanh công cụ ở 1440 × 900 và 390 × 844. Research Hub giữ điều hướng trang ngay trên tài liệu, dùng thanh riêng để đổi giữa bản gốc và bản dịch. Công cụ vẽ của viewer mẫu nằm ngoài phạm vi màn đọc. [Viewer](https://mozilla.github.io/pdf.js/web/viewer.html) · [Ảnh desktop](../../../../output/playwright/research-reader-refs/pdfjs-desktop.png) · [Ảnh mobile](../../../../output/playwright/research-reader-refs/pdfjs-mobile.png).

Đã mở danh mục tài chính định lượng của arXiv ở 1366 × 860 và mở trang tóm tắt của một bài. Danh sách Research Hub áp dụng thứ tự tiêu đề, tác giả và nguồn, đồng thời đặt trạng thái dịch và nút đọc ngay trên cùng bản ghi. Màu sắc và điều hướng dùng bộ thành phần Northstar. [Danh mục arXiv](https://arxiv.org/list/q-fin/recent) · [Ảnh danh mục](../../../../output/qa/research-reader/references/arxiv.png).
