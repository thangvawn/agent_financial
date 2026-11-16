# Social: nối nguồn công khai — 04/11/2026

## Yêu cầu và quyết định

Người dùng muốn Facebook, TikTok, X, Threads; chọn **bài công khai theo chủ đề/từ
khóa**, sau đó chọn **miễn phí, chờ cấp lại hạn mức**. Không cấu hình tài khoản,
cookie hoặc dịch vụ trả phí. Notion không có tool trong phiên này; quyết định
chưa được đồng bộ lên Notion. Hồ sơ này chỉ ghi trạng thái cần cho lượt tiếp theo.

## Thay đổi và nguyên nhân

- Docker API không có Python collector macOS nên bốn job cũ chưa được xử lý.
  Thêm target/service `social-worker` Linux riêng, dùng chung DB
  `/app/data/db/northstar.db`, tự restart cùng Docker; user không phải root,
  không port public, không quyền nâng cao. Không restart app, push/publish.
- Nguồn mặc định 8/tối đa 12, giữ nguồn và công tắc sẵn có; tài khoản đã đủ 12
  không bị thêm vượt giới hạn. API và UI hỗ trợ sáu nền tảng, nhập bài, lọc, lưu.
- Facebook/TikTok/X/Threads gọi Exa advanced public index dạng structured với
  includeDomains; tối đa 18 ứng viên, lưu tối đa 6 bài hợp lệ. Semantic search
  chỉ thêm `site:` từng trả trang đăng lại sai domain nên không dùng làm hợp đồng.
- Canonical URL loại profile/group/shortlink/host giả. Hỗ trợ Facebook slug
  trước post/video ID, alias Twitter/X và Threads.net/.com. Không lưu màn hình
  login; nút điều hướng “Log in” trong bài thật không còn bị loại nhầm.
- Quota miễn phí: mã SEARCH_QUOTA, không retry dồn; source chờ 24 giờ. Đây là
  backoff của app, không cam kết lịch cấp lại quota. Metadata thiếu results
  là SEARCH_UNAVAILABLE, không giả thành successful empty. UI ghi phương thức
  chỉ mục web, nguồn trả 0 bài và phần bị bỏ qua; không gọi là login tài khoản.

## Kiểm chứng

- 57 backend Social qua runner DB tạm; không gọi provider trong test.
- 6 frontend Social, ESLint, CSS syntax 54 file, build đạt.
- 7 nhóm Chromium: login/filter sáu nền tảng, tám nguồn và scope disclosure,
  thêm/xóa keyword từng nền tảng, bốn import qua API có auth và worker fixture,
  reject profile, responsive 320/390/768/1440, quota feedback; 0 page errors.
  Xem `/private/tmp/northstar-social-connections-20261104/browser-report.json`.
- Docker build thành công và CLI --once chạy với DB tạm trong container.
- Live: collector_configured=true, worker_active=true. Đã thực sự xử lý bốn
  job người dùng chờ và bốn nguồn mới trong tài khoản Social duy nhất.
  DB có Facebook **6**, TikTok **5**, Threads **6**, YouTube **12**, Reddit **12**
  bài; thời điểm kiểm tra feed có **23** chủ đề trong cửa sổ mặc định.
- **X chưa có bài thật**: chỉ mục miễn phí nhiều lần trả request metadata
  nhưng không có results. Job live cũ mang INVALID_PAYLOAD; bản cuối phân biệt
  SEARCH_UNAVAILABLE cho lần sau. Không quy kết là quota hay đã kết nối X.
- Probe public có gặp quota dùng chung; các lượt worker sau đó trả bài như trên.
  Không khẳng định quota hiện còn bao nhiêu hoặc thời điểm reset.
- Asset localhost:8000 khớp SHA256 build QA (index JS/CSS/SocialPage chunk),
  nhờ frontend watcher đang có. Không chủ động build/restart app.

## Bằng chứng và giới hạn

Artifact ở `/private/tmp/northstar-social-connections-20261104/`: backend-final.log,
frontend-tests.log, lint.log, css.log, frontend-build.log, docker-build-final.log,
live-assets.json, browser-report.json, sources-desktop.png, quota-mobile.png.
Browser QA dùng DB và tài khoản riêng, kết quả fixture không tính vào số liệu live.

Không bảo đảm độ phủ, độ mới hay nội dung đầy đủ của chỉ mục; ngày đăng thiếu
vẫn là “Chưa rõ ngày đăng”, không thay bằng thời điểm thu thập. Bài có thể cũ;
mốc 7 ngày dùng first_seen khi không có ngày đăng thật. API nền tảng có xác thực
và độ phủ toàn mạng chưa được triển khai. Không suy ra toàn dự án đạt từ các
kiểm tra Social. X là giới hạn live còn lại của lựa chọn miễn phí.

Giữ worker Social chạy. Đã dừng server QA, xóa DB/token QA, chuyển output test ra
/tmp và xóa OpenCLI cài thử nhưng không sử dụng. Giữ nguyên hai file runtime
vn_market và toàn bộ thay đổi Social có sẵn từ lượt trước.
