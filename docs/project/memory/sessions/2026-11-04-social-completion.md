# Hoàn thiện Social — 04/11/2026

**Trạng thái: verified theo phạm vi source/API/QA và asset local.**
Yêu cầu: đọc logic, thiết kế và hoàn thiện `/dashboard-static/news/social`.
[Tiêu chí nghiệm thu](../../engineering/specs/social-completion.md),
[hợp đồng hiện hành](../../engineering/SOCIAL.md).

## Kết quả và lý do

- Feed trước đây lọc bài, reader lại gom độc lập nên có thể thêm bài ngoài bộ lọc,
  nguồn đã tắt hoặc bài chưa lưu. Snapshot giờ giữ ID/revision/nhãn thị trường của
  từng thành viên; reader đọc đúng phiên bản, chỉ bookmark lấy trạng thái hiện tại.
  Phát hiện thêm trường hợp đổi nhãn thị trường không tăng revision; đã tái hiện
  và cố định nhãn theo snapshot. Giữ API đọc không snapshot cho caller cũ.
- Bookmark cập nhật tại chỗ trong Khám phá; không mất trang sau hoặc selection.
  Guard thao tác đồng thời, abort khi đổi scope/unmount, remount theo session,
  bỏ phản hồi cũ và giữ kết quả save mới khi request cũ trả về muộn.
- Refresh không có nguồn bật trả 409; thêm lại nguồn đã có vẫn idempotent khi đủ
  12 nguồn. Lịch sử hiển thị mọi job gần đây cùng tiến trình/lỗi/kết quả rỗng,
  không chỉ lỗi của job mới nhất. Import lỗi giữ URL và hiển thị ngay cạnh form.
- Giữ bố cục News danh sách–reader; rõ lựa chọn, trạng thái nguồn, skeleton,
  empty state và xóa bộ lọc. Mobile có nút quay lại cả khi tải/lỗi, phục hồi focus,
  cuộn đến reader sau khi nội dung tải xong; input 16px. Dùng palette sáng/tối chung.

## Bằng chứng

Artifact ngoài repo: `/private/tmp/northstar-social-20261104/`.
Không đưa script dùng một lần, screenshot, build QA hoặc DB thử vào source.

| Kiểm chứng | Kết quả / bằng chứng |
| --- | --- |
| Backend API, DB tạm qua isolated runner | 33 ca đạt; `backend-final.log`, `backend-runs/` |
| Tái hiện trước sửa | 7 ca đỏ ban đầu; thêm ca đỏ đổi nhãn thị trường; `backend-red.log`, `market-red.log` |
| Frontend | 183 ca đạt toàn bộ; 6 Social chạy lại đạt sau sửa; `frontend-all.log`, `frontend-final.log` |
| ESLint, CSS, build | 0 lỗi/warning; CSS 54 file; Vite thành công; `lint.log`, `css.log`, `build.log` |
| Python style | Ruff format/check trên 4 file Python thay đổi đạt |
| Chromium luồng chính | 10 nhóm: auth, phân trang/save, save lỗi, filter/saved/watchlist, source CRUD, queue/completion, import, mobile back, themes/layout, expiry; `browser-report.json` |
| Chromium lỗi/race | 8 nhóm: filter/reader phản hồi chậm, save liên tiếp, source lỗi, collector vắng, import thất bại, nội dung dài, focus/contrast; `browser-edges-report.json` |
| Giao diện | 320/390/768/1024/1440px; sáng/tối, không tràn ngang, không pageerror; `desktop-dark.png`, `desktop-light.png`, `mobile-reader.png`, `mobile-light-final.png`, `import-error.png` |
| Contrast có giới hạn | Chữ chính/phụ/accent trên nền sáng: 13.67/5.60/5.64; `contrast.json`; không phải chứng nhận WCAG toàn app |
| Localhost:8000 | GET OpenAPI có `snapshot`; index và SHA-256 index JS/CSS, SocialPage JS khớp build QA. Watcher sẵn có tự cập nhật; không restart/push/deploy |

Lệnh chạy lại:

```sh
.venv/bin/python scripts/qa/run_isolated_tests.py -- tests/test_social_intelligence.py -q
cd frontend
npm run test:unit
npm run lint
npm run lint:css
npm run build -- --outDir /private/tmp/northstar-social-qa-dist --emptyOutDir
```

## Giới hạn và bàn giao

- Browser/API dùng tài khoản, DB tạm và nội dung QA; worker completion được điều
  khiển bằng fixture. Không gọi provider ngoài và không xác nhận độ phủ nguồn live.
- Phiên trình duyệt kiểm chứng không có login thật của user; localhost được đối
  chiếu read-only về schema/asset. Không ghi dữ liệu tài khoản user để kiểm tra.
- Không thêm LLM/dịch, X/Facebook, điểm nóng hay tín hiệu tài chính. Những phần đó
  vẫn là proposed như tài liệu Social trước đây.
- Hai file runtime `data/vn_market/snapshot.json`, `universe.json` đã thay đổi trước
  lượt này; giữ nguyên công việc đó. Không stage/commit. QA server và DB tạm đã dọn.
- Notion không có tool kết nối trong phiên; hồ sơ này chưa được lưu vào Notion.
