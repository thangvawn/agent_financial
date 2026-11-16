# Northstar · Earnings quality design preview

Bản thử nghiệm giao diện ngày 12/11/2026 cho một luồng đọc số liệu và viết nhận định. Chưa gắn vào route hoặc navigation của sản phẩm chính; chưa phải chấp thuận toàn bộ định hướng chiến lược.

## Điều chỉnh sau phản hồi giao diện khó hiểu

Người dùng yêu cầu sửa những phần trông như giao diện AI mẫu, khó nhìn và khó hiểu. Bản sửa tập trung vào một điểm cần đọc, hai số liệu chính, biểu đồ và ghi chú. Bỏ thanh bước, bảng tiến độ bên phải, thẻ số liệu lặp và nút viết cố định trên mobile. Tiêu đề mô tả diễn biến số liệu của năm đang chọn; nguyên nhân chỉ là câu hỏi tìm hiểu, chưa khẳng định cho FPT.

Phần viết bắt đầu bằng một nhận xét, hai ô bổ sung mở khi cần. Bỏ yêu cầu tối thiểu số ký tự, thao tác gắn bằng chứng bắt buộc và trạng thái “hoàn thành cấu trúc”. Hai số liệu chính được chọn sẵn cho nháp mới; nháp cũ giữ nguyên lựa chọn. Gợi ý và ví dụ chỉ nối thêm nội dung, không ghi đè phần đã viết. Kết quả có thể đọc, in/lưu PDF và tải về thành trang HTML có bố cục.

Đây là thay đổi thực hiện theo phản hồi, chưa phải xác nhận rằng người dùng đã hài lòng với thiết kế.

## Chạy local

Từ thư mục `frontend`:

```sh
npx vite --config previews/earnings-quality/vite.config.mjs
```

Mở `http://127.0.0.1:5193`. Server chỉ bind loopback. Bài phân tích đọc snapshot FPT qua static asset; nút cập nhật số liệu gọi API đọc `/financials/FPT/company-workspace` qua proxy đến ứng dụng local cổng 8000. Không tạo tài khoản, chạy collector hoặc ghi vào DB ứng dụng.

## Phạm vi dùng được

- Bốn năm lịch sử; chuyển năm cập nhật cả tiêu đề, số liệu và phần giải thích. Có bảng số liệu thay thế biểu đồ.
- Xem nguồn, công thức, giới hạn dữ liệu; ba câu hỏi hướng dẫn đọc tiếp.
- Nhận xét ngắn, ví dụ và hai ô ghi chú tùy chọn. Nháp tách theo năm, lưu trên trình duyệt; tương thích khóa nháp `v1`.
- Bản nhận định với số liệu đã chọn, nguồn và nội dung đã viết; tải HTML độc lập hoặc in/lưu PDF qua trình duyệt.
- Hai theme, mobile, bàn phím, modal trả focus, reduced motion, thông báo khi lưu hoặc cập nhật thất bại.
- Dữ liệu thay đổi yêu cầu xem lại nháp trước khi tạo bản nhận định; giữ nguyên nội dung đã viết.

## Dữ liệu và giới hạn

`public/case-data/fpt-workspace.json` là response API thật của ứng dụng local, lấy trong lượt review 12/11/2026; nguồn ghi thời điểm thu thập 11/10/2026. Chưa đối chiếu PDF gốc hoặc xác nhận phạm vi hợp nhất/đủ bốn quý cho từng năm. Năm tại hoặc sau thời điểm thu thập được loại khỏi so sánh; đây không phải chứng nhận các năm còn lại đã kiểm toán.

Liên kết nguồn chính thức: https://fpt.com/vi/nha-dau-tu (HTTP 200, kiểm tra 12/11/2026). Kiến thức nền về điều chỉnh từ lợi nhuận sang dòng tiền tham khảo [IFRS Foundation — IAS 7](https://www.ifrs.org/issued-standards/list-of-standards/ias-7-statement-of-cash-flows.html/); không xác nhận chuẩn mực áp dụng cho bộ số liệu này.

Preview chỉ có trường hợp FPT. Nháp chưa đồng bộ tài khoản; hướng dẫn được biên soạn sẵn, không gọi AI và không thẩm định lập luận. Quyền thương mại của nguồn dữ liệu chưa được xác nhận. Không publish/deploy.

## Kiểm chứng

```sh
npm run test:unit -- --testPathPattern=earningsQuality
npx eslint src/features/bctc/earnings-quality src/__tests__/earningsQuality.test.js previews/earnings-quality/main.jsx
npm run lint:css
npx vite build --config previews/earnings-quality/vite.config.mjs
node previews/earnings-quality/check.mjs
```

Bản sửa ngày 12/11/2026: 8 kiểm thử dữ liệu, nội dung và HTML export đạt; scoped ESLint, kiểm tra cú pháp 55 file CSS và build preview đạt. Chromium đạt 12 nhóm kiểm tra, gồm API local thực trả 200, bản nháp cũ, gợi ý giữ nội dung, đổi năm/theme, tải HTML thật và tạo PDF. Lỗi provider, dữ liệu đổi và storage lỗi được tạo riêng trong browser QA. Desktop/mobile ở 320, 390, 768, 1440px và hai theme không tràn ngang; không có JavaScript page error trong luồng chính.

Đã xem ảnh desktop/mobile, nguồn, bản nhận định và bản in. PDF mẫu 1 trang và nhận định dài 3 trang giữ được phần cuối; kiểm tra lề giấy trắng khi in từ theme tối. Chưa kiểm thử Safari/iOS thật hoặc accessibility đầy đủ. Kết quả kỹ thuật không thay thế đánh giá thiết kế của người dùng.

Bằng chứng bản sửa: `output/qa/earnings-quality-preview/revision-2/` ở root, gồm `browser-checks.json`, ảnh giao diện, `sample-analysis.html`, `sample-analysis.pdf` và các trang PDF render để kiểm tra. Ảnh ở thư mục cha là bản trước, không dùng làm bằng chứng bản sửa. Build nằm ở `output/qa/earnings-quality-preview/dist`; không ghi đè `frontend/dist`.
