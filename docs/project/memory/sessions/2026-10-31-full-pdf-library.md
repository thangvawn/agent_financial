# 2026-10-31 · PDF toàn văn

**Status: verified trên workspace.** Người dùng làm rõ rằng muốn bản PDF đầy đủ, không phải bản ghi chú. Quyết định này ưu tiên hơn hành vi hiển thị ghi chú local đầu danh sách trong đợt audit trước.

- DocumentLibrary mặc định Sách & Giáo trình / PDF toàn văn; notes/sample riêng. matchesBookFormat không coi HTML/text/Archive chưa kiểm chứng là PDF.
- fullPdfBooks.js cung cấp ba PDF OpenStax nguyên bản: Finance 2e 629 trang, Macro 3e 635 trang, Micro 3e 595 trang (tiếng Anh). File, hash, nguồn và giấy phép CC BY-NC-SA 4.0 nằm ở frontend/public/learning-assets/books/.
- BookCardItem có Đọc PDF/Tải PDF; reader mở tài liệu thật trước, ghi chú cá nhân vẫn dùng được.
- LearningAssetStaticFiles trong app_factory.py phục vụ data assets trước, rồi bundle dist và public; tránh file PDF có trong build nhưng HTTP 404 khi data volume chưa có.
- Verified: 120 frontend, 37 backend, 8 browser; lint/build/CSS đạt. Download và cả ba reader blob khớp SHA-256 nguồn. Xem [báo cáo](../../qa/results/PDF_LIBRARY_2026_10_31.md).
- Test backend dùng DB /tmp rõ ràng; QA server tự tạo DB riêng. Không chạy test reset DB cũ. Không thay đổi 200 dòng catalog đối chiếu.
- Giữ nguyên công việc sẵn có, 116 mục staged. Chưa push/deploy. Sự cố DB của lượt trước vẫn unresolved, xem [session trước](2026-10-31-book-source-audit.md); lượt này không tuyên bố đã khôi phục.

## Cập nhật 10/12/2026

Trên cổng 19865, API catalog trả 0 sách. Hai bản toàn văn tiếng Anh đi kèm frontend là *Your Money, Your Goals* (CFPB, 244 trang, `cfpb-your-money-your-goals.pdf`) và *Grinstead and Snell’s Introduction to Probability* (CHANCE, 518 trang). Thông tin nguồn và giấy phép nằm trong `frontend/public/learning-assets/books/sources.txt`. Mục Bogle mở bản ghi chú HTML của Northstar.

Chromium đọc và tải cả hai PDF đúng SHA-256 của bản gốc, kiểm tra lọc ghi chú Bogle và tải lại ở 390 px. Máy chủ gửi cùng biểu diễn byte cho yêu cầu Range và toàn bộ tệp ở `/learning-assets/books/`. [Kết quả chạy](../../../../output/qa/learnhub-book-pdf/verified.json) · [Trình đọc](../../../../output/qa/learnhub-book-pdf/reader.png).

## Cập nhật 11/12/2026 · Danh mục chỉ có sách PDF

Mục Sách và giáo trình hiển thị các nguồn toàn văn đã trả về PDF mở được. Thẻ sách có hai thao tác trực tiếp Đọc PDF và Tải PDF. Bộ chọn bản tóm tắt và các ghi chú sách giới thiệu đã được gỡ. Các mục cũ trên kệ vẫn cho mở sổ ghi chú riêng và thêm một PDF cá nhân vào kệ.

Bản đi kèm thứ ba là *Saving and Investing* của SEC, ấn phẩm 009 tháng 6/2011, 32 trang, từ GovInfo. Đây là tài liệu riêng về tiết kiệm, quỹ chỉ số và phí. Danh mục chưa có PDF nguyên tác của Bogle hoặc Housel. Trên cổng 19865, Chromium đã mở và tải cả ba bản đúng SHA-256, kiểm tra tìm kiếm, kệ cũ và tải PDF cá nhân. [Kết quả kiểm thử](../../../../output/qa/learnhub-full-editions/verified.json) · [Danh mục](../../../../output/qa/learnhub-full-editions/catalog.png).
