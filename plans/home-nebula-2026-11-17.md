# Thay cảnh mở đầu bị bác bỏ bằng cảnh không gian theo LuxAlgo

17/11/2026, in_progress. Người dùng chê trực tiếp mô hình pha lê/vòng quỹ đạo trong ảnh chụp và muốn hình sát https://www.luxalgo.com/. Yêu cầu này thay thế quyết định giữ mô hình cũ. Tiếp tục bàn giao qua Docker :8080; không mở lại :4187/:4188.

## Kết quả cần thấy

- Bỏ toàn bộ pha lê, chân đế, cột và vòng quỹ đạo. Bỏ khung bo góc khiến cảnh giống widget.
- Trường sao phủ rộng, dải khí/bụi cam nhiều lớp và điểm sáng trắng như hướng thị giác LuxAlgo; dựng bằng Three.js/WebGL thật, có chiều sâu và chuyển động chậm.
- Chữ/CTA ngoài chủ thể; không sao chép thông điệp giảm giá hoặc thương hiệu của trang tham khảo.
- Giữ module state/camera/geometry/materials/world/environment/lifecycle độc lập; animation tự chạy, có pause, giảm chuyển động, offscreen suspension và fallback.
- Xem ảnh và chuyển động desktop/mobile trực tiếp. Kiểm chứng WebGL, lifecycle, không tràn ngang, tab/ticker/CTA; build Docker phục vụ đúng bản cuối.

## Công việc

- [x] Xem lại LuxAlgo và ảnh người dùng; kiểm tra source scene hiện hành.
- [ ] Dựng lại cảnh 3D và cập nhật bố cục khung cảnh.
- [ ] Xem thực tế, điều chỉnh hình ảnh trước khi đóng kiểm chứng kỹ thuật.
- [ ] Kiểm chứng và bàn giao Docker :8080, cập nhật memory về việc bác bỏ mô hình cũ.
