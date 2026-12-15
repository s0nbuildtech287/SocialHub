# Quy Trình Sản Xuất Shorts — Kênh **Ngó Quanh Thế Giới** (`@NgoQuanhTheGioi`)

> Tài liệu chuẩn (SOP) ghi nhớ bắt buộc cho AI Agent & người vận hành khi lên nội dung cho kênh **Ngó Quanh Thế Giới**, tránh lặp lỗi cũ.

---

## 1. Quy Tắc Bất Di Bất Dịch (Lessons Learned)

### 1.1 Chống Trùng Lặp Trước Khi Làm
- Kiểm tra toàn bộ các thư mục đã làm trong:
  - `C:\Users\XUAN SON\Desktop\Xuan Son Version\SocialHub\ngoquanhthegioi\`
  - `C:\Users\XUAN SON\Downloads\Ngo Quanh The Gioi\`
  - (Với **Stoic Frames**, kiểm tra thêm danh sách video thực tế qua `GET /api/youtube/channel?channelId=yt_UCSQMj_OX3cgp819Mb_hid6Q`.)

### 1.2 Tiêu Chuẩn Chọn Chủ Đề (Không Làm Clip Nhạt)
- Clip phải có **giá trị rõ ràng, mới mẻ, đủ cao trào** (kiến thức lạ/ảo giác khoa học, kỳ tích thực tế, pha xử lý sinh tử kịch tính, hoặc câu chuyện cảm xúc có điểm nhấn thật).
- **Loại bỏ** các clip trôi tuột một màu, không có diễn biến hoặc cái kết rõ ràng.

### 1.3 Nội Dung Phải Đủ Ý & Trọn Vẹn Cái Kết (CỰC KỲ QUAN TRỌNG)
- **Không bao giờ cắt ngang trước khi hết cao trào / cái kết:** `reup_engine.py` tự cắt video theo độ dài giọng đọc (`voiceDuration`). Do đó phải **trích contact sheet của clip gốc** xác định giây cao trào/cái kết nằm ở đâu (`ví dụ t=25s..29s`), rồi viết kịch bản đủ ý sao cho `voiceDuration` chạm qua mốc kết đó (nhưng **không dài hơn `sourceDuration`** để tránh bị lặp lại đầu clip).
- **Cấu trúc lời bình 4 phần rõ ràng để người xem hiểu ngay:**
  1. **Hook 3s đầu:** Đặt câu hỏi gây tò mò hoặc tình huống nghẹt thở ngay lập tức.
  2. **Bối cảnh & Nguyên nhân:** Giải thích chuyện gì đang xảy ra và *tại sao* lại như vậy.
  3. **Diễn biến / Cơ chế:** Mô tả đúng chi tiết đang hiện trên màn hình.
  4. **Kết cục & Ý nghĩa:** Chốt trọn vẹn kết quả cuối cùng + 1 câu thông điệp đọng lại.

---

## 2. Quy Trình Kỹ Thuật & QC Bắt Buộc

1. **Tải clip gốc & trích Contact Sheet (`4–8` mốc thời gian):**
   - Kiểm tra độ phân giải, thời lượng gốc (`sourceDuration`), và soi kỹ xem có **chữ tiếng Anh / logo / watermark** dính trên màn hình không (và xuất hiện từ giây nào tới giây nào).
2. **Cấu hình `reup_engine.py` chuẩn kênh `@NgoQuanhTheGioi`:**
   - **Giọng đọc:** `voiceMode: "vieneu"`, `voiceName: "Hải Đăng"`, `voiceRate: "+5%"` đến `"+12%"`.
   - **Nhạc nền (`backend/assets/bgm/`):**
     - `upbeat_shorts.mp3` *(khoa học, khám phá, tiết tấu nhanh)*
     - `warm_acoustic.mp3` *(cảm xúc, nhân văn, thiên nhiên)*
     - `emotional_crescendo.mp3` *(kịch tính, sinh tử, cao trào)*
   - **Che chữ gốc bằng `spotBlurs`:** Đo đúng `%` tọa độ `(xPct, yPct, wPct, hPct)` và hẹn giờ `startSec..endSec` nếu chữ chỉ hiện ở 1 đoạn; trích frame kiểm tra lại đảm bảo **không bị thò mép chữ** ra ngoài ô blur.
   - **Phụ đề & Nhãn:** `subtitlePosition: "center"`, `subtitleFontSize: 60`, `captionStyle: "white_bold"`, `brandWatermark: "@NgoQuanhTheGioi"`, `colorMask: "amber_channel"`.
3. **QC Thành Phẩm Sau Render:**
   - Trích 4 frame (`đầu / giữa / cao trào / 0.5s trước khi hết`) bằng OpenCV + kiểm tra `read_file` bằng mắt để chắc chắn video **không bị cắt cụt kết cục** và **không bị lặp đầu clip**.
   - Chạy FFmpeg `volumedetect` đảm bảo `mean_volume` quanh `-22 dB`, `max_volume` <= `-3 dB`.
4. **Lưu Trữ & Ghi File Metadata `THONG_TIN_DANG_BAI.md`:**
   - Lưu thành phẩm + thumbnail vào `ngoquanhthegioi\day{N}_{ngày}\` và sao lưu sang `C:\Users\XUAN SON\Downloads\Ngo Quanh The Gioi\`.
   - **Bắt buộc tạo/cập nhật file `THONG_TIN_DANG_BAI.md`** ngay trong thư mục ngày đó với đầy đủ **Title, Description, Tags** để người dùng mở ra copy đăng bài không bị quên.
