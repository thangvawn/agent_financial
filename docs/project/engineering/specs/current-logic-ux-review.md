# Hoàn thiện logic và UI/UX hiện tại

Ngày: 12/11/2026. Trạng thái: **in_progress**. Yêu cầu hiện hành của người dùng:
review logic và UI/UX, hoàn thiện vận hành, thống nhất UI, phản hồi nhanh và trải nghiệm tốt.

## Tiêu chí và phạm vi

1. Mở ứng dụng, đăng ký/đăng nhập/đăng xuất và điều hướng đúng; lỗi có hướng khôi phục,
   phiên hết hạn không lộ dữ liệu riêng. Kiểm chứng qua UI và API trên DB tạm.
2. Market & Portfolio: bảng giá/lọc/chi tiết, heatmap, watchlist, lệnh giấy/danh mục,
   chỉ số/FX/crypto/phái sinh/hàng hóa hoạt động theo nguồn dữ liệu hiện có.
3. Learn Hub: nội dung, thư viện, reader và lưu ghi chú; BCTC: nhập/xem/phân tích;
   News/Social/calendar: lọc/đọc/lưu/quản lý nguồn; Simulation: cấu hình/chạy/xem kết quả.
4. Sáng/tối, desktop/mobile và bàn phím: bố cục không tràn, thao tác có nhãn/trạng thái,
   nội dung chính dễ tìm, cùng chức năng dùng cùng quy ước.
5. Đo request/render tại các luồng chính; loại chờ nhân tạo, request thừa và race;
   không giả dữ liệu, không làm mất trạng thái người dùng để đổi lấy tốc độ.
6. Lint/CSS/build và kiểm thử hành vi liên quan đạt. Ghi rõ fixture so với nguồn thật,
   browser/viewport và giới hạn. Không kết luận toàn ứng dụng từ kiểm thử một module.

## Đầu việc

| ID | Kết quả quan sát được | Trạng thái |
| --- | --- | --- |
| UX-01 | Baseline toàn frontend, server QA cô lập và khảo sát các workspace | in_progress |
| SOC-RESP-01 | Social mở/lọc/retry ngay, chỉ debounce nhập tìm kiếm | in_progress — kiểm chứng lại bản sẵn có |
| UX-02 | Sửa lỗi luồng dùng chung: auth/điều hướng/loading/recovery | ready |
| UX-03 | Kiểm tra và sửa từng luồng Market & Portfolio | ready |
| UX-04 | Kiểm tra và sửa Learn Hub/BCTC/News/Social/Simulation | ready |
| UX-05 | Thống nhất UI, responsive, keyboard, đo phản hồi và kiểm tra hồi quy | ready |

Giữ thay đổi và staging sẵn có. Không push/deploy/publish. Không tự triển khai các
tính năng `proposed` trước đây (LLM Social, provider trả phí, export mới...). Các nguồn
bị hạn chế được ghi riêng với bằng chứng, không coi dữ liệu fixture là kiểm chứng live.
