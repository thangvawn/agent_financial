# BCTC Northstar và các lựa chọn thay thế

Nghiên cứu ngày 18/11/2026 trên working tree có HEAD `6e7930a`. Trạng thái đề xuất. Đối tượng giả định là người đã biết ba báo cáo chính và muốn tự phân tích doanh nghiệp niêm yết. Chưa thực hiện nghiên cứu người dùng hoặc thay đổi sản phẩm.

## Những gì đã kiểm chứng

- [Trang chính](../../../../frontend/src/features/bctc/pages/BctcLabPage.jsx) mở workbook. [Bản thử FPT](../../../../frontend/previews/earnings-quality/README.md) đã có luồng đọc dòng tiền, viết và xuất nhận định ở một preview riêng.
- Dùng Chromium headless mở component workbook từ source với [phản hồi FPT đã lưu](../../../../frontend/previews/earnings-quality/public/case-data/fpt-workspace.json). Các yêu cầu mạng được chặn và trả dữ liệu thử. Workbook hiện Revenue năm 2025 là 70.207,7 tỷ và Cost of Revenue là 44.319,2 tỷ. Trong phản hồi, dòng revenue mang nhãn “Doanh thu thuần”. Báo cáo kiểm toán ghi 70.207,7 tỷ trước giảm trừ, 70.112,8 tỷ sau giảm trừ và 44.224,3 tỷ giá vốn. Chênh lệch 94,9 tỷ bằng khoản giảm trừ doanh thu. [FPT, BCTC hợp nhất 2025, trang in 9, thuyết minh 26–27](https://fpt.com/-/media/project/fpt-corporation/fpt/ir/information-disclosures/year-report/2026/march/20260319---fpt---audited-consolidated-financial-statements-for-2025.pdf)
- Trong cùng phiên, chọn Net Margin 2025 và nhập `=NET_INCOME + REVENUE` vẫn nhận “Công thức hợp lệ” và 16%. Nút “Mẫu ngành” thông báo mẫu sẽ được bổ sung. Cột năm hiện “2026” dù cache FPT mới có Q1 và Q2. Không suy ra rằng mọi mã có cùng vấn đề số liệu.
- Kiểm tra JSON trong `data/financials/cache/` có cả ticker và periods cho thấy 110/110 thiếu industry. Nhóm so sánh của bản lưu FPT gồm 20 mã, có ACB, BID, CTG. [Logic chọn nhóm](../../../../src/risk_dashboard/engines/quant/peer_compare.py) lấy mã trong cache khi thiếu ngành hoặc thiếu mã cùng ngành. Nên chỉ hiện so sánh ngành khi xác định được thành viên, kỳ tương đồng và mẫu đủ cho chỉ tiêu.
- Lần đọc máy chủ local cổng 8080 và API FPT cổng 8000 lần lượt hết thời gian chờ sau 8 và 10 giây. Các kết quả trên đến từ source, bộ dữ liệu đã lưu và workbook cô lập. 

## Các lựa chọn người dùng đã có

- **Simplize** cho người tra cứu chọn báo cáo hợp nhất, công ty mẹ và tài liệu soát xét ngay trên hồ sơ HPG. [Hồ sơ báo cáo HPG](https://simplize.vn/co-phieu/HPG/bao-cao)
- **FiinTrade** minh họa cách chọn doanh nghiệp để so chỉ số và đặt AAA cạnh ngành hóa chất. [Phân tích tài chính](https://web.fiintrade.vn/nhom-trang-tinh-nang/phan-tich-co-ban/phan-tich-tai-chinh/)
- **FinLens** mô tả tra bằng AI từ một dòng số đến bảng thuyết minh và trang gốc. **Tầm Soát Cổ Phiếu** hiển thị ngay tài liệu đã đọc, đường dẫn PDF, phạm vi hợp nhất và trạng thái kiểm toán trên trang HPG. [FinLens](https://docs.finlens.vn/mcp/bao-cao-goc) · [Tầm Soát HPG](https://tamsoatcophieu.ai4e.vn/stock/HPG)
- **Tâm An Chứng Khoán** công bố khóa học theo loại hình doanh nghiệp với bài tự tính, đáp án và thuyết minh thật. Đây là lựa chọn thay thế trực tiếp cho thời gian học của người dùng. [Chương trình học](https://tamanchungkhoan.vn/khoa-hoc-doc-bao-cao-tai-chinh)

## Đề xuất để kiểm tra với người dùng

Sửa định nghĩa số, kỳ và phản hồi công thức trước. Tận dụng preview để đưa một câu hỏi FPT vào luồng chính. Năm 2025, LNST hợp nhất tăng khoảng 19,1% trong khi dòng tiền HĐKD giảm 13,4%. Mỗi 100 đồng LNST tương ứng 90,2 đồng CFO so với 124,1 đồng năm 2024. Dòng phải thu làm tiền giảm thêm khoảng 961 tỷ so với năm trước, thuế đã nộp tăng khoảng 1.028 tỷ. Người đọc cần xem được các dòng bù trừ khác trước khi gán nguyên nhân. [BCTC FPT, trang in 9–10](https://fpt.com/-/media/project/fpt-corporation/fpt/ir/information-disclosures/year-report/2026/march/20260319---fpt---audited-consolidated-financial-statements-for-2025.pdf)

Cho 5 người dùng thử hai ca tương đương, đổi thứ tự giữa workbook hiện tại và ca có hướng dẫn. Ngưỡng thăm dò đề xuất là 4/5 người tự nêu đúng kỳ, tính đúng và tìm được dòng nguồn trong 5 phút. Ghi thời gian và lỗi ở cả hai cách. Sau đó đưa kỳ tiếp theo và quan sát họ có mở lại nhận định, sửa hoặc giữ giả thuyết bằng bằng chứng mới hay không. Tính độc quyền, khả năng trả tiền và quyền phân phối tài liệu cần bằng chứng riêng. Các tính năng đối thủ được đối chiếu qua trang công khai, chưa kiểm thử các gói trả phí.

## Bản thử giao diện FPT

[Mẫu đọc số liệu và viết nhận định](../../../../frontend/previews/bctc-evidence-desk/index.html) dùng số từ báo cáo FPT hợp nhất kiểm toán năm 2025, cột so sánh 2024. Bảng nguồn tô sáng dòng đang chọn và mở tệp tiếng Việt ở trang PDF 12 hoặc 13, tương ứng trang in 9 hoặc 10. Nhận định và dòng đính kèm được lưu trong trình duyệt của máy đang dùng. Mẫu chạy độc lập với luồng BCTC chính.

Đã kiểm tra Chromium ở chiều rộng 320–1440 px, phép tính, chuyển dòng nguồn, thêm/bỏ bằng chứng, khôi phục nháp sau tải lại, đóng bảng di động bằng Esc và trả focus. ESLint cho JavaScript và phân tích cú pháp CSS đều đạt. [Ảnh desktop](../../../../output/playwright/bctc-evidence-desk/desktop.png) · [Ảnh nguồn trên điện thoại](../../../../output/playwright/bctc-evidence-desk/mobile-source.png) · [PDF FPT tiếng Việt](https://fpt.com/api/media/20260319_fpt_bctc_hop_nhat_nam_2025_da_kiem_toan_0159f59257.pdf)

## Bản thử theo lựa chọn đọc trên tài liệu gốc

Người dùng chọn lấy tài liệu gốc làm màn hình chính, ghi chú bên cạnh. [Phòng đọc FPT](../../../../frontend/previews/bctc-report-reader/index.html) mở trực tiếp tệp PDF hợp nhất 2025 tiếng Việt, đủ 73 trang. Trên desktop, người đọc chọn dòng hoặc vị trí trên scan rồi viết ở bên phải. Trên điện thoại, ghi chú mở từ cạnh dưới. Ghi chú gắn trang và tọa độ trong tài liệu, lưu trên thiết bị của người dùng. Mười dòng trên trang PDF 12–13 đã gắn sẵn tên chỉ tiêu và số liệu. Các vị trí khác có thể được ghim bằng tay.

Kiểm chứng cho bản thử độc lập gồm Chromium đọc trang 6, 12, 13 và 73, chọn mã 09 và 20, ghim điểm tự do, lưu, tải lại và quay về vị trí, chuyển mục, phóng to và kiểm tra chiều rộng 320–1440 px. ESLint và phân tích cú pháp CSS đạt. [Ảnh desktop](../../../../output/playwright/bctc-report-reader/desktop.png) · [Ảnh điện thoại](../../../../output/playwright/bctc-report-reader/mobile.png)
