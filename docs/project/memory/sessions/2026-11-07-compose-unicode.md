# Docker Compose: lỗi shared-key với tên thư mục có dấu

## Cập nhật 12/11/2026 — build và khởi động local đã kiểm chứng

- Người dùng chạy lại `docker compose up --build` và gặp cùng lỗi. Tái hiện lại
  `docker compose --progress plain build`: exit 1 tại load Bake definitions;
  Engine 29.4.3, Compose v5.1.3, Buildx v0.33.0-desktop.1 vẫn như trước.
- `make up` giờ phụ thuộc `docker-build`, sau đó gọi `docker compose up -d --no-build`.
  README dùng một lệnh này. Không sửa tên thư mục, Docker Desktop, `.env` hay volume.
  Lệnh trực tiếp `docker compose up --build` vẫn có thể lỗi; đây là đường khởi động
  tránh lỗi upstream, không phải bản vá vào Buildx.
- `COMPOSE_PROGRESS=plain make up` exit 0: cả hai image build thành công; app,
  frontend, redis và social-worker đang chạy, app/redis healthy, restart count 0.
- `/` và `/dashboard-static/login` trả 200. Chromium render form đăng nhập tại
  1440×900 và 390×844, không page error, mobile không tràn ngang; đã xem cả hai ảnh.
- **Giới hạn riêng:** `/health` trả 200 nhưng `degraded`, `/ready` trả 503 vì thiếu
  panel `data/cache/panel_20260329T153334Z_c80964fc.parquet` mà model report cũ tham
  chiếu. Không có panel parquet trong danh sách file hiện tại. Model có sẵn, phần
  quant chưa ready; không tạo dữ liệu thay thế để làm xanh readiness. Social worker
  có job thành công và một job `SEARCH_UNAVAILABLE`; không chứng nhận mọi nguồn live.
- Kiểm tra `docker compose config --quiet`, `make -n up`, diff whitespace trong
  Makefile/README đạt. Không push/publish/deploy lên môi trường bên ngoài.
- Bằng chứng local: [build và startup](../../../../output/docker/2026-11-12-compose-unicode/up.log),
  [HTTP/Chromium](../../../../output/docker/2026-11-12-compose-unicode/runtime-check.json),
  [service](../../../../output/docker/2026-11-12-compose-unicode/services.txt),
  [desktop](../../../../output/docker/2026-11-12-compose-unicode/login-desktop.png),
  [mobile](../../../../output/docker/2026-11-12-compose-unicode/login-mobile.png).

## Kiểm chứng trước đó — 07/11/2026

**2026-11-07 · verified trong phạm vi build local.** Người dùng gửi lỗi
`x-docker-expose-session-sharedkey ... non-printable ASCII characters`
khi chạy `docker compose up --build`.

- Docker Engine/CLI 29.4.3, Compose v5.1.3, Buildx v0.33.0-desktop.1,
  BuildKit v0.29.0; builder `desktop-linux` hoạt động.
- Tái hiện bằng `docker compose --progress plain build`: exit 1 ngay sau bước
  load Bake definitions. Đặt `COMPOSE_BAKE=false` vẫn lỗi như cũ.
- Build từng service thành công. Buildx lấy basename của context làm shared key
  trong [opt.go](https://github.com/docker/buildx/blob/v0.33.0/build/opt.go#L741-L750),
  rồi dùng key này khi [tạo session chung cho nhiều target](https://github.com/docker/buildx/blob/v0.33.0/build/build.go#L950-L1059).
  Tên thư mục dự án có ký tự ngoài ASCII gây lỗi header ở đường build chung.
- Sửa [Makefile](../../../../Makefile): `docker-build` là phony target, chạy
  `docker compose build app` rồi `docker compose build social-worker` trong cùng
  recipe. Giữ BuildKit/cache; không đổi tên thư mục, cấu hình Docker hay `.env`.
- [README](../../../../README.md) dùng
  `make docker-build && docker compose up -d --no-build`, kèm cách gọi trực tiếp.
  `docker compose up --build` vẫn có thể gặp lỗi upstream trên bộ phiên bản này.

## Kiểm chứng

- `docker compose config --quiet`, `git diff --check`: đạt.
- `COMPOSE_PROGRESS=plain make docker-build`: exit 0; cả hai image đã build.
- [Log build](../../../../output/docker/2026-11-07-compose-unicode/build.log)
  và [image IDs](../../../../output/docker/2026-11-07-compose-unicode/images.txt).
- Không chạy `compose up`, không kiểm tra runtime API/UI trong lượt này.
  Không push/publish/deploy; giữ nguyên thay đổi Social và dữ liệu có sẵn.

Notion không có tool kết nối trong phiên này; chẩn đoán và quyết định chưa được
lưu lên Notion. Hồ sơ này là bằng chứng kỹ thuật trong repository.
