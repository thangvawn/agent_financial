# Social — vận hành và phạm vi hiện hành

04/11/2026 · **verified trên workspace/QA và collector local**. Compose có worker
Linux riêng, đang dùng DB thật với API. Chỉ khởi động/restart worker Social để nối
nguồn theo yêu cầu; không restart app, push hoặc publish.

## Người dùng sử dụng

Mở **News → Social** (`/dashboard-static/news/social`), chọn **Cập nhật** để thu thập lần đầu. Tám nguồn tìm kiếm mặc định trên Facebook, TikTok, X, Threads, YouTube và Reddit; có thể tắt hoặc thêm chủ đề riêng trong **Nguồn theo dõi** (tối đa 12 nguồn/tài khoản). Sau lần thu thập được yêu cầu, nguồn tự chạy lại khoảng mỗi giờ khi worker hoạt động.

**Thêm liên kết** nhận URL bài/video gốc trên sáu nền tảng, đưa vào hàng đợi và tự lưu bài đọc được vào **Đã lưu**. Bài đã lưu không bị giới hạn 7 ngày. Video có thể chỉ đọc được mô tả; phụ đề có trạng thái riêng. Dòng khám phá lọc theo ngày đăng thật hoặc thời điểm ghi nhận đầu tiên nếu nguồn không cung cấp ngày; trường hợp sau luôn ghi “Chưa rõ ngày đăng”.

**Lịch sử thu thập** hiển thị 20 lượt gần nhất, nguồn/liên kết tương ứng, kết quả,
lỗi và lượt đang chờ thử lại. Khi collector chưa kết nối hoặc không có nguồn bật,
giao diện giải thích nguyên nhân và khóa thao tác thu thập tương ứng. Lưu bài trong
Khám phá không làm mất các trang đã tải hoặc bài đang đọc. Mobile giữ nút quay lại
ở cả trạng thái tải/lỗi, trả focus về bài được chọn.

Nguồn dùng public search, tối đa 6 bài hợp lệ/lượt. Facebook/TikTok/X/Threads dùng
chỉ mục web Exa miễn phí với bộ lọc domain (tối đa 18 ứng viên trước khi lọc URL).
Đây không phải kết nối tài khoản hay API mạng xã hội, không bảo đảm đầy đủ hoặc
real-time. Không nhận trang hồ sơ, nhóm hoặc liên kết rút gọn. Facebook hỗ trợ URL
posts/videos có slug, permalink/story và reel; TikTok nhận URL video đầy đủ.

Reddit có thể trả bài rất cũ dù đã thêm điều kiện ngày vào query; ứng dụng vẫn lọc ngày ở phía server. Phạm vi Việt Nam/quốc tế là nhãn của nguồn hoặc lựa chọn khi nhập, không phải kết luận về quốc tịch tác giả hay một bộ phân loại ngôn ngữ.

## Collector local

Agent-Reach v1.6.1 khóa commit `7a38047acf26a729cbb27851e3cb81639da86b29`, chạy trong Python environment riêng. File `requirements-social.txt` khóa dependency đã kiểm tra. Từ root, nếu cần tái tạo environment:

```sh
python3 -m venv .venv-social-tools
.venv-social-tools/bin/python -m pip install -r requirements-social.txt
```

Cần Git khi cài từ commit. Không cài package trùng tên từ PyPI, không chạy trình setup/import cookie tự động. Environment này đã được tạo và thử live trên máy local trong lượt triển khai.

API tự khởi động worker khi module News được bật, `ENABLE_SOCIAL_WORKER` không bằng `0` và Python collector tồn tại. GET chỉ đọc cache/DB; POST trả 202 và job ID. Có thể tắt worker trong API và chạy riêng:

```sh
ENABLE_SOCIAL_WORKER=0 .venv/bin/uvicorn risk_dashboard.api.main:app --app-dir src --port 8000
.venv/bin/python -m risk_dashboard.cli.social_worker
```

API và worker phải dùng **cùng DB** qua `RISK_DASHBOARD_DB_PATH`. `--once` xử lý tối đa một job. Worker và API có thể cùng tồn tại: lease DB bảo đảm một job đang thu thập ở một thời điểm. Các biến tùy chọn:

| Biến | Mặc định / ý nghĩa |
| --- | --- |
| `ENABLE_SOCIAL_WORKER` | `1`; đặt `0` khi dùng worker riêng |
| `SOCIAL_REACH_PYTHON` | `<project>/.venv-social-tools/bin/python` |
| `SOCIAL_REACH_RUNTIME` | `<project>/.local-dev/social-reach`; cache công cụ, không phải cookie trình duyệt |

Compose dựng collector Linux bằng target `social-worker` của Dockerfile; không mount
Python macOS vào container. Worker dùng `./data:/app/data`, DB
`/app/data/db/northstar.db`, cache tạm và chạy user không phải root.

```sh
docker compose build social-worker
docker compose up -d --no-deps social-worker
docker compose logs --tail=20 social-worker
```

Service `restart: unless-stopped` tự trở lại khi Docker chạy; không cần khởi động
worker thủ công trên Mac. API hiển thị heartbeat thật, còn trạng thái lấy bài nằm
riêng ở từng nguồn và lịch sử. Nguồn trả 0 bài được ghi rõ, không coi là đã có nội dung.

Người dùng chọn **miễn phí, chờ cấp lại hạn mức** ngày 04/11. Không cấu hình khóa
trả phí. Khi Exa báo quota, job kết thúc với `SEARCH_QUOTA`, source đợi 24 giờ
trước lượt tự thử tiếp; nút Cập nhật vẫn cho phép thử thủ công. Đây là thời gian
backoff của ứng dụng, không phải cam kết thời điểm Exa cấp lại quota. Response
chỉ có metadata và thiếu results không được báo thành công 0 bài.

Frontend build theo workflow hiện có (`npm run build` trong `frontend/` hoặc service watch).
QA kết nối dùng `/private/tmp/northstar-social-connections-20261104/dist`; script,
DB tạm và output kiểm thử không được đưa vào bản bàn giao. Collector thật đã được
kiểm chứng theo từng nguồn; xem bằng chứng ở cuối tài liệu.

## Hợp đồng và giới hạn

- Migration `021_social_intelligence` chỉ thêm bảng/index; không reset dữ liệu cũ. Tài khoản từ auth principal là owner cho nguồn, job, bài, phiên bản, bookmark và cursor.
- 20 job pending và 200 job/ngày/tài khoản; chống trùng cùng nguồn/phạm vi trong 120 giây. Timeout và lỗi upstream thử tối đa 3 lần với backoff; source lỗi chờ khoảng 2 giờ. Nguồn yêu cầu login/setup hoặc bị chặn không tự chạy tiếp cho đến khi người dùng yêu cầu lại. Tắt/bỏ nguồn hủy job còn chờ; kết quả job đang chạy bị bỏ nếu nguồn không còn được bật.
- URL chỉ nhận post/video của host cho phép. Adapter public-only; không browser, không login, không dùng cookie/config yt-dlp cá nhân. Process có timeout và kiểm tra kích thước/schema JSON. Text được sanitize, React escape nội dung.
- Tổng hợp là **trích đoạn có nguồn**, không phải mô hình AI kiểm chứng/dịch/diễn giải. Nhận diện mã dùng danh mục VN và một số alias quốc tế, có ngữ cảnh gần mã; độ bao phủ chưa đầy đủ. Gom chủ đề bằng từ khóa/độ giống tiêu đề trong 48 giờ, không hợp nhất ngữ nghĩa đa ngôn ngữ. Không cam kết precision nghiên cứu khi chưa có corpus gán nhãn.
- Mỗi danh sách có dữ liệu trả `snapshot_id`, có owner/filter, TTL 15 phút, tối đa
  10/tài khoản. Reader gọi `/topics/{id}?snapshot={snapshot_id}` và đọc đúng tập bài,
  revision và nhãn thị trường đã chọn; bookmark vẫn phản ánh trạng thái hiện tại.
  Không truyền snapshot giữ hợp đồng API cũ. Snapshot hết hạn/không thuộc tài khoản
  trả 410; UI có nút tải lại, không âm thầm đổi vị trí đọc. Có dữ liệu mới khi đọc
  nhiều trang thì hiện thông báo cập nhật. Tên chủ đề lấy bài neo; ID không được cam kết
  bền qua thay đổi bộ lọc/hết cửa sổ thời gian. Dùng bảng hiện có, không thêm migration.
- Search sample không dùng tính “độ nóng toàn thị trường”, bullish/bearish hay tín hiệu mua/bán. `attention.available=false`; stance `unknown`. Metrics thiếu là null.
- Facebook/TikTok/Threads đã nhận được bài công khai thật qua chỉ mục. X hiện chưa
  nhận được kết quả hợp lệ từ chỉ mục miễn phí; không tuyên bố đã lấy được bài X.
  API nền tảng có đăng nhập, nhóm/ảnh riêng, dịch/LLM và thống kê định lượng còn
  ngoài phạm vi hiện tại. Không có lịch sử/corpus đủ để bật các metric đó.
- Chưa có bộ theo dõi thu hồi/xóa bài tại nguồn hoặc retention tự động của bài/revision. Nội dung lưu là bản đã đọc tại thời điểm thu thập; mở link gốc để kiểm tra hiện trạng.

Xem [kết nối và bằng chứng live 04/11](../memory/sessions/2026-11-04-social-connections.md),
[hoàn thiện và bằng chứng 04/11](../memory/sessions/2026-11-04-social-completion.md),
[QA triển khai ban đầu](../qa/results/SOCIAL_IMPLEMENTATION_2026_11_02.md)
và [đề xuất nghiên cứu ban đầu](specs/social-intelligence.md).
