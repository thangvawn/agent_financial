# Social: bỏ thời gian chờ không cần thiết trước request

**2026-11-12 · blocked ở bước thực thi/kiểm chứng; chưa nghiệm thu.**

## Phạm vi

Người dùng đặt mục tiêu hoàn thiện vận hành, UI/UX và tốc độ phản hồi. Đây chỉ là
một đầu việc nhỏ trong mục tiêu đó, không phải chứng nhận hoàn tất toàn ứng dụng.
Không mở rộng các tính năng `proposed` trong backlog.

Đã đọc memory index, workflow, backlog và source Social hiện tại. Workspace có
`.codegraph/` nhưng không gọi được CLI do lỗi permission mode; phiên này không có
MCP CodeGraph. Đối chiếu trực tiếp các file đã biết từ hồ sơ và trạng thái Git được
cung cấp. Không chạy được Git để kiểm tra lại diff/staging hiện tại.

## Thay đổi đã ghi vào file

- [useSocialFeed.js](../../../../frontend/src/features/news/pages/hooks/useSocialFeed.js):
  trước đây mọi request feed mới đều phải chờ timer 250 ms. Giờ chỉ debounce khi
  từ khóa không rỗng thay đổi và session, bộ lọc rời rạc, phiên refresh giữ nguyên.
  Mở trang (kể cả URL có từ khóa), xóa tìm kiếm, đổi bộ lọc và refresh gửi request
  không qua timer. Giữ cleanup abort và generation guard có sẵn.
- [check-social-response.mjs](../../../../frontend/scripts/check-social-response.mjs):
  thêm kiểm thử qua SocialPage thật trong Chromium, API fixture và clock tạm dừng.
  Bao phủ mở trang, gõ liên tiếp, đổi bộ lọc khi đang chờ tìm kiếm, xóa tìm kiếm,
  market/time/scope, lỗi–thử lại và mở URL có từ khóa. Không test bằng cách đọc
  source hoặc mô phỏng lại thuật toán chọn delay.
- [package.json](../../../../frontend/package.json): lệnh `test:social:response`.

Harness dùng Vite riêng ở loopback, không nạp cấu hình proxy dự án; chặn API không
có fixture và yêu cầu ngoài origin. Cache QA ở thư mục tạm riêng, được dọn khi
kết thúc. Không cần tài khoản thật, backend, worker hay ghi DB. Playwright và
Chromium cần có sẵn như script `test:a11y`; chưa kiểm tra được dependency này.

## Tiêu chí nghiệm thu — đều đang chờ chạy

1. Initial load, mở URL có query, xóa query, filter và retry không chờ timer tìm kiếm.
2. Gõ liên tiếp chỉ gửi query cuối sau 250 ms không gõ thêm; đổi filter hủy timer cũ.
3. Không hồi quy request race, snapshot, bookmark, pagination và trạng thái lỗi.
4. Kiểm tra desktop/mobile, sáng/tối trong trình duyệt; không tràn ngang, focus
   và trạng thái tải/lỗi/rỗng đúng. Harness mới chỉ kiểm tra hành vi request, không
   thay thế kiểm tra giao diện hoặc các luồng khác.
5. Lint, CSS, unit, build và kiểm thử browser đạt; đo latency runtime riêng trước
   khi đưa ra kết luận về tốc độ thực tế.

## Lệnh cần chạy khi quyền thực thi hoạt động

Từ `frontend/`:

```sh
npm run test:social:response
npm run test:unit -- --testPathPattern=social
npm run lint
npm run lint:css
npm run build -- --emptyOutDir false
```

Sau đó dùng app thật trên QA cô lập để kiểm tra các luồng UI ở mục 3–4 và đo tốc độ.
Nếu bổ sung backend test, đọc test trước rồi chạy qua isolated runner như workflow.

## Bằng chứng và giới hạn của lượt này

- Read/Edit/Write hoạt động; các thay đổi trên đã được ghi thành công.
- Bash, điều hướng Playwright và tra tài liệu Context7 đều bị từ chối trước thực thi:
  `Auto mode is unavailable: its safety check does not run for this session`.
- Sau khi người dùng xác nhận đã đổi chế độ quyền, một lần gọi Bash kiểm tra lại
  vẫn bị từ chối với cùng lỗi trước khi thực thi. Trạng thái chặn chưa được gỡ
  trong phiên công cụ hiện tại; không tiếp tục thử lại hoặc lách bằng công cụ khác.
- **Chưa chạy bất kỳ test, lint, build, app hoặc benchmark nào trong lượt này.**
  Chưa có log chạy, screenshot hay bằng chứng RED/GREEN; không suy ra từ hồ sơ cũ.
- Không thay CSS/layout khi chưa xem được UI. Mục tiêu thiết kế UI/UX toàn app vẫn
  chưa được nghiệm thu.
- Không chạm DB/runtime data, không stage/commit/push/publish/deploy. Chỉ sửa phần
  nhỏ trong các file liên quan, không khôi phục hay ghi đè các thay đổi sẵn có.
- Bước gỡ chặn: người dùng chuyển khỏi permission mode Auto sang chế độ hỏi xác
  nhận hoạt động, rồi tiếp tục kiểm chứng. Không dùng công cụ khác để lách lỗi này.
- Người dùng đã chọn **mở phiên mới** thay vì cung cấp log chạy thủ công. Đã hướng
  dẫn dừng mục tiêu hiện tại sớm bằng `/goal clear` và mở phiên mới với
  `claude --permission-mode default`. Chưa có bằng chứng các thao tác này đã
  được thực hiện; lựa chọn trong hộp thoại không tự đổi chế độ hay xóa goal.
