# Kế Hoạch Xây Dựng: Xưởng Phim Dài — Onis Bankai (Long-Form Stickman Studio)

> **Trạng thái:** Đã chốt hướng & giữ chỗ tab `Xưởng Phim Dài (Onis)` (`status: soon`) trong SocialHub. Triển khai ở giai đoạn tiếp theo.

---

## 1. Hướng đã chốt sau thử nghiệm thực tế
Sau khi test 3 phương án (Slide ảnh tĩnh -> Puppet ghép ảnh PNG tách khớp -> Người que vector 2-khớp IK):
- **Không dùng Puppet ghép mảnh PNG cứng** cho phim hành động toàn thân vì thiếu khớp khuỷu tay/gối và nếp vải, dễ bị cảm giác cứng/giả.
- **Không dùng Video AI trả phí** vì tốn credit và khó giữ đồng nhất 8–10 phút.
- **Chốt kiến trúc tối ưu (`0đ` API Video):**
  1. **Nhân vật:** Người que tối giản **2-khớp Inverse Kinematics (IK)** vẽ bằng code Python (`OpenCV` + `NumPy` + `Pillow`), có khớp khuỷu tay & đầu gối gập tự nhiên, phong cách tấu hài.
  2. **Nhận diện thương hiệu Onis Bankai:** Nhân vật chính giữ **tóc rối + 2 sừng đỏ + hoodie xám đen** trên form đầu tròn người que.
  3. **Bối cảnh nền 16:9:** Ảnh tĩnh AI chất lượng cao (tạo miễn phí theo từng phân đoạn: quán nhậu, quán net, siêu thị, phố đêm...) kết hợp camera pan/zoom & hiệu ứng thời tiết/ánh sáng 2.5D.
  4. **Âm thanh:** `VieNeu-TTS` chạy local (hỗ trợ nhiều giọng cho nhiều vai) + thư viện SFX tấu hài + nhạc nền tự động ducking.

---

## 2. Kiến trúc hệ thống (4 Module chính)

### Module A: Dàn diễn viên & Thư viện hành động (`stickman_actors.py`)
- **Preset nhân vật cấu hình bằng JSON:**
  - `onis`: Tóc rối, 2 sừng đỏ, hoodie xám đen.
  - `buddy`: Mũ cam / áo thun xám (hoặc các biến thể áo xanh, áo vàng...).
  - `zombie`: Da xanh rêu, mắt thâm quầng đỏ, dáng đi lảo đảo.
  - `npc`: Tùy biến màu áo, tóc, mũ, kính để tạo đám đông/nhân vật phụ nhanh.
- **Thư viện Action Primitives (tính toán góc khớp tự động):**
  - `idle_talk`: Đứng thở nhẹ, gật đầu & vung tay theo nhịp giọng.
  - `sit_talk`: Ngồi ghế (nhậu / quán net), tay cầm đũa, điện thoại hoặc gõ phím.
  - `walk` / `sneak` / `sprint`: Bước đi thường, rón rén, hoặc chạy thục mạng + khói bụi + tia tốc độ.
  - `panic_shock`: Nhảy giật mình, mắt trợn tròn, há mồm, popup `!` hoặc `?`.
  - `zombie_shamble`: Dáng đi khập khiễng giơ hai tay về trước.
- **Thư viện Đạo cụ (`props`):** Điện thoại, đèn pin (có chùm sáng volumetric), gậy bóng chày, chảo, ly nước, ba lô... gắn trực tiếp vào bàn tay IK.

### Module B: Đạo diễn Kịch bản & Timeline (`director_engine.py`)
- Nhận **Kịch bản phân cảnh JSON** (15–30 cảnh cho video 8–10 phút):
  - `scene_id`, `background_image` (hoặc preset nền), `camera` (`static`, `zoom_in`, `pan_left`, `shake`).
  - `actors`: Vị trí, hướng mặt, hành động theo từng mốc thời gian.
  - `dialogues`: Người nói (`speaker`), nội dung thoại, giọng đọc (`voice`), biểu cảm (`smug`, `normal`, `shocked`).
  - `sfx_cues`: Chèn tiếng động đúng mili-giây (`pop`, `blackout`, `footsteps`, `zombie_groan`).
- Hỗ trợ **AI Script Helper** (tùy chọn): Chuyển văn bản truyện/ý tưởng thô thành JSON phân cảnh chuẩn để người dùng sửa nhanh trước khi bấm Render.

### Module C: Bộ máy Audio & Lip-Sync 60fps (`audio_lipsync.py`)
- Tổng hợp giọng đọc từng câu bằng `VieNeu-TTS` (có cache theo hash nội dung để sửa 1 cảnh không phải render lại cả phim).
- Tính biên độ **RMS 60fps riêng cho từng nhân vật đang nói** -> truyền vào `mouth_open` của đúng nhân vật đó (cảnh có 3 người nói chuyện không bị nhép nhầm miệng!).
- Trộn giọng + SFX + BGM ducking + giới hạn đỉnh âm lượng (`-1 dB`, chuẩn YouTube `-14..-18 LUFS`).

### Module D: Trình Render Hàng Loạt & Tích hợp SocialHub UI
- **Backend (`SocialHub/backend`):**
  - Endpoint tạo project mới, upload/chọn ảnh nền 16:9 theo từng cảnh, lưu `project.json`, chạy render từng cảnh song song hoặc nối tiếp (`render_scene_01.mp4 .. render_scene_20.mp4` -> `ffmpeg concat` để an toàn cho phim dài 8–10 phút, tránh tràn RAM!).
  - Trả tiến độ realtime (`%` hoàn thành từng cảnh) về Frontend.
- **Frontend (`YouTubeLongFilmStudioTab.jsx`):**
  - Cột trái: Danh sách phân cảnh (Timeline), nút thêm/sắp xếp cảnh, chọn ảnh nền & nhạc nền.
  - Cột giữa: Chỉnh sửa thoại, chọn diễn viên + hành động + đạo cụ + biểu cảm cho từng cảnh.
  - Cột phải: Xem trước video đã render, tải MP4 hoặc đẩy thẳng vào `YouTube Channel Hub` để lên lịch đăng.

---

## 3. Lộ trình triển khai khi bắt đầu làm
1. **Giai đoạn 1 (Engine lõi tách cảnh):** Chuẩn hóa script Python nhận file `project.json` + folder ảnh nền 16:9 -> render từng cảnh riêng rồi `concat` thành video 3–5 phút ổn định.
2. **Giai đoạn 2 (Mở rộng diễn viên & đạo cụ):** Bổ sung thêm 5–6 dáng ngồi/nằm/cầm đồ vật, đa giọng `VieNeu` cho đối thoại 2–3 người.
3. **Giai đoạn 3 (Giao diện Xưởng Phim Dài trên SocialHub):** Thay `PlaceholderPage` ở route `youtube-long-film-studio` bằng giao diện `YouTubeLongFilmStudioTab.jsx` hoàn chỉnh + API backend lưu project & theo dõi tiến trình render.
