# Trang chủ theo hướng LuxAlgo, thẻ nổi và GSAP

Ngày: 17/11/2026. Trạng thái: **verified**, trong phạm vi UI trang chủ chạy local.

## Chạy Docker, cập nhật mới nhất

Theo yêu cầu tiếp theo của người dùng, đã tắt Vite ở 4187/4188 và recreate riêng service frontend bằng `docker compose up -d --no-build --force-recreate --no-deps frontend`. Container cài dependency mới rồi build thành công; app hiện phục vụ UI GSAP tại **http://localhost:8080/**. Không còn listener ở hai cổng cũ. Không cần rebuild/restart backend vì Compose mount chung `frontend/dist`.

9/9 kiểm tra UI trên Docker đạt, desktop/mobile đã xem; SHA-256 JS/CSS phục vụ khớp đúng bản preview đã qua 213 ca trước đó. `/health` HTTP 200 nhưng degraded; `/ready` 503 vì panel parquet cũ thiếu, cùng nguyên nhân đã ghi 12/11. Không đụng dữ liệu để sửa readiness. [Bằng chứng Docker, ảnh và giới hạn](../../../../output/docker/2026-11-17-gsap/REPORT.md). Các URL 4187/4188 ở bản ghi dưới đây nay là lịch sử, đã tắt theo yêu cầu.

## Cập nhật GSAP, lượt hiện hành

Người dùng tiếp tục yêu cầu dùng skill GSAP để thiết kế trang chủ trước đăng nhập, tham khảo LuxAlgo. Đã thêm CTA ở phần mở đầu, bộ chọn doanh nghiệp bên cạnh product tabs, thống kê học tập, giáo trình hai cột, FAQ và CTA cuối. Cảnh 3D giữ module cũ, tự chạy và không bị nội dung che. Thêm `gsap`/`@gsap/react`; motion riêng trong `useHomeMotion.js`, FAQ trong `HomeQuestions.jsx`, CSS mới trong `home-refinements.css`.

Lưu ý triển khai: chỉ hoàn tất reveal ngay khi focus bằng bàn phím (`:focus-visible`). Hoàn tất tween trên mọi `focusin` làm nút dịch giữa pointerdown/pointerup và mất lần click đầu. Đã tái hiện, sửa và kiểm chứng. GSAP matchMedia/context revert khi giảm chuyển động, chuyển tab và unmount; ResizeObserver refresh các mốc cuộn khi chiều cao thay đổi.

Kiểm chứng hiện hành: 213/213 UI browser tại 1440/768/390/360px, sáng/tối; 9/9 lifecycle (27 trigger → 0 khi unmount/reduced motion, không tích lũy qua ba vòng); 72 mẫu tương phản CSS, tối thiểu 5,82:1. Scoped ESLint, 75-file CSS, build và diff-check đạt. [Biên bản, ảnh, log và giới hạn](../../../../output/playwright/gsap-home/ACCEPTANCE.md), [kế hoạch](../../../../plans/home-gsap-2026-11-17.md).

Bản kiểm chứng mới ở http://127.0.0.1:4188/. Chưa cập nhật container localhost:8080; không stage/commit/push/deploy. Chưa kiểm tra Safari, thiết bị thật, đăng nhập/thanh toán thực. Notion không khả dụng nên ghi chú chỉ ở repo. Những số kiểm chứng bên dưới thuộc lượt trước GSAP và được giữ như lịch sử.

## Yêu cầu và quyết định hiện hành

Người dùng yêu cầu thay cả màu sắc, bố cục và hình ảnh chuyển động theo LuxAlgo; sau đó yêu cầu thiết kế lại các thẻ nổi. Hướng xanh ngọc cũ và cách chỉ đổi sang nền trắng đã bị bác bỏ. Bản hiện hành dùng thanh đầu sáng, phần mở đầu tối với ánh cam ấm, nội dung sản phẩm trắng/đen và các thẻ minh họa xếp lớp. Giữ nội dung giáo dục Northstar, không sao chép khuyến mãi hay lời hứa thương mại của mẫu.

Cảnh Three.js thật tự chuyển động, có tạm dừng/tiếp tục, giảm chuyển động và dự phòng khi WebGL không khả dụng. Chữ và điều khiển nằm ngoài chủ thể. Các thẻ BCTC, bài học và AI liên kết với doanh nghiệp đang chọn; trên điện thoại chúng xếp theo luồng dọc. Số liệu được ghi rõ là minh họa.

## Trạng thái kiểm chứng

Đã tích hợp vào ứng dụng local, giữ nguyên staging và công việc có sẵn. Rà soát độc lập và lượt kiểm tra cuối cùng đã chấp nhận cùng bản nguồn. Kết quả cuối: 42/42 ca kiểm tra hình học, nút cuộn và thanh điều hướng; 20/20 dấu vân tay nguồn, 17/17 tài nguyên đang phục vụ khớp. Các bằng chứng bổ sung gồm 86/86 ca hành vi và 264/264 mẫu tương phản trên bản chạy thực tế. Lint theo phạm vi, kiểm tra 74 tệp CSS và build đạt.

Đã xử lý lỗi tương phản khi kết hợp chế độ sáng/tối, tham chiếu tiêu đề ghi chú, thanh điều hướng trôi khi cuộn và phần sáng trang trí dư 3px trên điện thoại. Hai kết quả nút cuộn từng báo lỗi đã được kiểm tra lại tới khi chuyển động ổn định; cả 16 ca nhấp thực tế đạt. Giữ nguyên báo cáo lỗi cũ và ghi rõ kết quả mới thay thế, không sửa lịch sử thành đạt.

## Bằng chứng và giới hạn

- [Biên bản nghiệm thu và liên kết bằng chứng](../../../../output/qa/home-redesign-integrated/ACCEPTANCE.md)
- [Kế hoạch đã đóng](../../../../plans/home-redesign-2026-11-17.md)
- [Ảnh thẻ máy tính](../../../../output/qa/home-redesign-integrated/delivery/cards-desktop.png), [ảnh điện thoại](../../../../output/qa/home-redesign-integrated/delivery/cards-mobile.png), [video chuyển động 3D](../../../../output/qa/home-redesign-integrated/delivery/northstar-motion.mp4)

Đã thử trên Chromium với các kích thước desktop/tablet/mobile mô phỏng và sáng/tối. Chưa kiểm tra điện thoại thật, Safari, trình đọc màn hình hay các luồng đăng nhập/giao dịch thanh toán thực sự. Lỗi tải favicon cũ còn tồn tại, không cản nội dung hoặc thao tác trang chủ. Không suy ra toàn ứng dụng đã được chứng nhận từ phạm vi này. Không commit/push/publish/deploy; Notion không khả dụng nên không có bản ghi tại đó.
