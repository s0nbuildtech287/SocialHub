# Hướng Dẫn Sản Xuất & Đăng YouTube Shorts — Kênh **Stoic Frames**

Tài liệu này là quy trình chuẩn (SOP) để AI Agent (Codex / Claude Code) hoặc người dùng tạo trọn gói 1 tập truyện tranh ngắn triết lý cho kênh **Stoic Frames**, kiểm tra chất lượng, render MP4 + thumbnail, đăng lên YouTube và lưu trữ gọn gàng.

---

## 1. Thông Tin Cố Định Của Kênh & Môi Trường

- **Project Workspace:** `C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub`
- **Thư mục Staging (tạm):** `C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub\ideatoday`
- **Thư mục Lưu trữ cuối (Archive):** `C:\Users\XUAN SON\Downloads\Stoic Frames\<Story Name>\`
- **Kênh YouTube mục tiêu:** `Stoic Frames` — Channel ID trong DB: `yt_UCSQMj_OX3cgp819Mb_hid6Q`
- **Backend Server:** `C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub\backend\src\server.js` (cổng `5000`)
- **Frontend Server:** `C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub\frontend` (cổng `3000`)
- **Engine render Video:** `backend/src/services/video_engine.py`
- **FFmpeg local:** `backend/bin/ffmpeg.exe`
- **Kho nhạc nền BGM:** `backend/assets/bgm/`
  - `warm_acoustic.mp3` *(ưu tiên cho truyện ấm áp, nhân văn)*
  - `nostalgic_piano.mp3` *(hoài niệm, cảm xúc sâu lắng)*
  - `deep_reflection.mp3` *(trầm lắng, triết lý ban đêm)*
  - `emotional_crescendo.mp3` *(cao trào, truyền lửa)*
- **Định dạng đầu ra chuẩn mỗi tập (3 file):**
  1. `<slug>_comic.jpg` — Trang truyện tranh dọc 9:16
  2. `<slug>_thumb.jpg` — Ảnh bìa dọc `1080x1920` (tự sinh kèm lúc render)
  3. `<slug>_shorts.mp4` — Video Shorts dọc `1080x1920`, `25 fps`, có intro toàn cảnh + zoom từng ô + voice + BGM

---

## 2. Quy Trình 6 Bước Chuẩn (Agent Execution Workflow)

### Bước 1: Chốt Ý Tưởng & Kịch Bản 11 Ô (Tiếng Anh, Stoic Fable)

1. Chọn câu chuyện ngụ ngôn ngắn, có **2 nhân vật đối thoại tương phản** + **1 cú twist triết lý đắt giá** + **1 câu Quote chốt hạ**:
   - `charA`: Người thông thái / điềm tĩnh / sâu sắc (ví dụ: ông lão, thợ gốm già, người mù cầm đèn).
   - `charB`: Người bốc đồng / hoài nghi / thực dụng (ví dụ: chàng trai trẻ, người qua đường vội vã).
   - `narrator`: Người dẫn chuyển cảnh + đọc Quote chốt ở đáy trang.
2. Cấu trúc bố cục **11 khung tranh (panels) trên 1 trang dọc 9:16** + **1 dải Quote đáy (`footer_box`)**:
   - **Header:** Tên truyện IN HOA (ngắn gọn), không chạm vào viền Row 1.
   - **Row 1 (Panel 1–2):** Giới thiệu bối cảnh + câu hỏi/nhận xét thực dụng của `charB`.
   - **Row 2 (Panel 3–4):** Lời đáp điềm tĩnh của `charA` + phản biện của `charB`.
   - **Row 3 (Panel 5–6):** Cú lật ngược tư duy (The Wisdom) của `charA` + khoảnh khắc sững sờ suy ngẫm của `charB`.
   - **Row 4 (Panel 7–9, 3 ô nhỏ hoặc 2–3 ô):** Minh họa dòng thời gian / hành động chứng minh nhân quả (tránh vẽ nhầm đạo cụ giữa các nhân vật!).
   - **Row 5 (Panel 10–11):** Kết cục ấm áp / sự giác ngộ.
   - **Bottom Footer (nằm dưới Panel 11, khoảng `y >= 89%` chiều cao ảnh):** Câu Quote chốt hạ tách biệt sạch sẽ khỏi khung Panel 11.
3. **Quy tắc viết thoại (Bắt buộc):**
   - Mỗi bong bóng thoại `<= 10–12 từ`, tiếng Anh tự nhiên, chính xác 100% chính tả và dấu nháy (`isn't`, `don't`, `you're`...).
   - **KHÔNG** ghi nhãn `"Narrator:"` hoặc lời giải thích trong ngoặc `(...)` lên tranh.

---

### Bước 2: Tạo Ảnh Truyện Tranh 9:16 & QC Bắt Buộc

1. **Phong cách hình ảnh:** Vintage Storybook / Warm Watercolor & Ink Comic (giấy kem cổ ấm `#FAF3E0`, viền khung mực đen/nâu rõ nét, có khoảng trắng **gutter** sạch sẽ ngăn cách giữa các ô để OpenCV nhận diện chính xác).
2. **QC Bằng Mắt (Visual Inspection — Bắt buộc):**
   - Phóng to đọc từng chữ trong cả 11 ô + tiêu đề + quote đáy. Sửa ngay nếu sai chính tả (ví dụ lỗi chữ mờ/dính nét), mất dấu nháy, chữ đè lên viền khung, hoặc sai chi tiết cốt truyện (như nhân vật đáng lẽ đi tay không nhưng lại bị vẽ cầm đồ).
   - Đảm bảo **không để caption hoặc bóng thoại tràn ra khỏi viền ô qua rãnh trắng (gutter)** vì sẽ làm dính 2 ô thành 1 ô lớn.
3. **QC Bằng OpenCV `detect_panels` (Bắt buộc trước khi render):**
   Chạy lệnh sau để kiểm tra `video_engine.py` có tách đúng số lượng khung tranh mong muốn hay không:

   ```powershell
   python -c "import sys, cv2; sys.path.insert(0, r'C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub\backend\src\services'); from video_engine import detect_panels; img = cv2.imread(r'C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub\ideatoday\<slug>_comic.jpg'); boxes = detect_panels(img); print('Detected:', len(boxes)); [print(i+1, b) for i, b in enumerate(boxes)]"
   ```

   - **Tiêu chuẩn đạt:** Số `Detected` phải khớp đúng tổng số ô truyện thực tế trên trang (ví dụ `11` ô, đúng thứ tự từ trái sang phải, từ trên xuống dưới).
   - **Nếu bị gộp 2 ô thành 1 hoặc lọt ô:** Dùng ảnh sạch ghép vá lại rãnh gutter hoặc đẩy chữ vào trong viền khung cho tới khi `detect_panels` trả về đúng đủ số khung.

---

### Bước 3: Chuẩn Bị `config.json` & Render Video + Thumbnail

> **Lưu ý kỹ thuật cực quan trọng từ `video_engine.py`:**
> Engine luôn cộng thêm `footer_box` vào cuối danh sách cảnh:
> `all_scenes = panels + [footer_box]` -> `total_scenes = len(panels) + 1`.
> Do đó:
> - Nếu `detect_panels` ra `11` panels -> `total_scenes = 12`.
> - Hãy truyền mảng `panelDialogues` có **đúng `12` phần tử**: 11 phần tử đầu khớp 1-1 với Panel 1..11, phần tử thứ 12 (`speaker: "narrator"`) đọc câu Quote chốt cho `footer_box`.
> - Làm vậy để khớp giọng 100%, không bị engine tự chèn câu filler tiếng Anh mặc định.

#### Bộ giọng Edge-TTS chuẩn cho **Stoic Frames**
- `charA` (người thông thái / lớn tuổi): `en-GB-RyanNeural` hoặc `en-US-RogerNeural` hoặc `en-GB-ThomasNeural` (nữ lớn tuổi: `en-US-AriaOld` / `en-GB-LibbyOld`)
- `charB` (người trẻ / hỏi / hoài nghi): `en-US-GuyNeural` hoặc `en-US-AndrewNeural` (nữ: `en-US-AriaNeural`)
- `narrator` (dẫn cảnh & quote chốt): `en-US-ChristopherNeural` hoặc `en-US-BrianNeural`

#### Mẫu `config.json` (lưu tạm trong `backend/uploads/` hoặc thư mục temp, xóa sau khi chạy xong)

```json
{
  "mode": "panels",
  "imagePath": "C:\\Users\\XUAN SON\\Desktop\\Xuan Son Version\\SocialHub\\ideatoday\\<slug>_comic.jpg",
  "outputPath": "C:\\Users\\XUAN SON\\Desktop\\Xuan Son Version\\SocialHub\\ideatoday\\<slug>_shorts.mp4",
  "ffmpegPath": "C:\\Users\\XUAN SON\\Desktop\\Xuan Son Version\\SocialHub\\backend\\bin\\ffmpeg.exe",
  "includeIntro": false,
  "introDuration": 1.8,
  "voiceRate": "+5%",
  "audioMode": "ai_voice",
  "bgmPreset": "warm_acoustic",
  "bgmVolume": 0.20,
  "voiceCast": {
    "charA": "en-GB-RyanNeural",
    "charB": "en-US-GuyNeural",
    "narrator": "en-US-ChristopherNeural"
  },
  "panelDialogues": [
    { "speaker": "narrator", "text": "Short scene 1 line cleanly phrased." },
    { "speaker": "charB", "text": "Character B line in panel 2." }
  ]
}
```

#### Lệnh chạy Render

```powershell
python "C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub\backend\src\services\video_engine.py" --config "C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub\backend\uploads\<slug>_config.json"
```

*(Ngoài ra có thể gọi endpoint `POST http://localhost:5000/api/youtube/render-shorts` bằng multipart form-data nếu chạy qua API.)*

Khi hoàn tất thành công, engine trả về JSON có `panelsCount`, `totalDuration`, `thumbnailPath` và tạo sẵn file `<slug>_shorts_thumb.jpg` cạnh video -> đổi tên thành `<slug>_thumb.jpg` cho gọn bộ 3 file.

---

### Bước 4: QC Video & Âm Thanh Sau Render

Chạy FFmpeg để xác nhận thông số video và âm lượng không bị mất tiếng hay rè:

```powershell
& "C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub\backend\bin\ffmpeg.exe" -i "C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub\ideatoday\<slug>_shorts.mp4" -af "volumedetect" -f null - 2>&1 | Select-String "Duration|Video:|Audio:|mean_volume|max_volume"
```

- **Đạt chuẩn:** `1080x1920`, `25 fps`, âm thanh `aac`, có `mean_volume` khoảng `-30 dB` đến `-20 dB`, `max_volume` khoảng `-10 dB` đến `-3 dB`, thời lượng khoảng `45s – 65s`.
- Mở xem lại ảnh `_thumb.jpg` để đảm bảo ảnh bìa toàn cảnh rõ nét, căn giữa đẹp trên nền blur.

---

### Bước 5: Push Lên Kênh YouTube `Stoic Frames`

1. Kiểm tra backend SocialHub đang chạy (`GET http://localhost:5000/api/status`). Nếu chưa chạy, khởi động từ `SocialHub/backend`: `node src/server.js`.
2. Copy tạm `<slug>_shorts.mp4` và `<slug>_thumb.jpg` vào `backend/uploads/` (nếu upload theo `videoName`/`thumbnailUrl`), hoặc gửi multipart trực tiếp tới `POST http://localhost:5000/api/youtube/upload-shorts`.

Ví dụ gọi upload bằng PowerShell / Node / curl tới đúng kênh `Stoic Frames`:

- **Endpoint:** `POST http://localhost:5000/api/youtube/upload-shorts`
- **Tham số JSON** (khi file đã nằm trong `backend/uploads/`):
  ```json
  {
    "channelId": "yt_UCSQMj_OX3cgp819Mb_hid6Q",
    "videoName": "<slug>_shorts.mp4",
    "thumbnailUrl": "/uploads/<slug>_thumb.jpg",
    "title": "<Tiêu đề gợi tò mò dưới 85 ký tự> #Shorts",
    "description": "<Tóm tắt 1-2 câu về câu chuyện + Quote chốt>",
    "tags": ["Shorts", "StoicFrames", "Stoicism", "Fable", "Philosophy", "LifeLessons", "Wisdom", "ComicStory"],
    "privacyStatus": "public"
  }
  ```
- Lưu ý: `youtubeService.js` tự động gắn `#Shorts` vào tiêu đề/mô tả (categoryId `22` - People & Blogs) và tự gọi `youtube.thumbnails.set` để gắn `_thumb.jpg`.
- Xóa file copy tạm trong `backend/uploads/` sau khi upload xong để tránh rác ổ đĩa.

---

### Bước 6: Sao Lưu Sang `Downloads\Stoic Frames` (KHÔNG Tự Ý Xóa `ideatoday`)

1. Tạo thư mục đích:
   `C:\Users\XUAN SON\Downloads\Stoic Frames\<Tên Câu Chuyện>\`
2. **Copy (`Copy-Item`)** bộ 3 file hoàn chỉnh từ `ideatoday` sang thư mục đích (KHÔNG dùng `Move` làm mất file khỏi `ideatoday`):
   - `<slug>_comic.jpg`
   - `<slug>_thumb.jpg`
   - `<slug>_shorts.mp4`
3. **Quy tắc giữ file:** Tuyệt đối **KHÔNG tự ý xóa** file thành phẩm (`_comic.jpg`, `_thumb.jpg`, `_shorts.mp4`) trong `ideatoday` trừ khi người dùng ra lệnh rõ ràng `"xóa"` hoặc `"clean"`. Chỉ được dọn các file cấu hình tạm (`config_*.json`) trong `backend/uploads/` sau khi upload xong.

---

## 3. Prompt Mẫu Giao Việc Cho Codex / Claude Code

Khi muốn nhờ AI tự chạy trọn gói cho 1 câu chuyện mới, anh chỉ cần gửi nội dung tương tự mẫu dưới đây:

> Đọc hướng dẫn tại `C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub\ideatoday\STOIC_FRAMES_PLAYBOOK.md` và thực hiện trọn gói cho câu chuyện mới: **[Tên truyện + Tóm tắt cốt truyện + Quote chốt]**.
> Yêu cầu:
> 1. Tạo ảnh comic 9:16 (11 ô + quote đáy), kiểm tra chính tả từng chữ và chạy `detect_panels` xác nhận đủ 11/11 ô.
> 2. Render video Shorts + thumbnail bằng `video_engine.py` với Edge-TTS 3 giọng tiếng Anh phù hợp và `warm_acoustic` BGM (0.20). Kiểm tra FFmpeg `volumedetect`.
> 3. Lưu tạm vào `SocialHub\ideatoday`, upload public lên kênh YouTube **Stoic Frames** (`yt_UCSQMj_OX3cgp819Mb_hid6Q`) kèm thumbnail.
> 4. **Copy** 3 file kết quả sang `C:\Users\XUAN SON\Downloads\Stoic Frames\<Tên Truyện>\` (giữ nguyên bản trong `SocialHub\ideatoday` đến khi anh ra lệnh clean/xóa) và báo lại link YouTube Shorts.
