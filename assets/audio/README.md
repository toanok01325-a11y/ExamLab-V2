# Thư mục Nhạc học (`assets/audio/`)

Thư mục này chứa các file nhạc cá nhân (`.mp3`, `.m4a`, `.wav`, `.ogg`) để phát trong **Góc tập trung → Nhạc học**.

## Cách thêm bài hát mới
1. Chép file nhạc (ví dụ `mua-dem-lofi.mp3`) vào thư mục `assets/audio/`.
2. Mở file `data/playlist.json` và khai báo bài hát bằng **đường dẫn tương đối**:
   ```json
   [
     {
       "id": "lofi-01",
       "title": "Mưa đêm Lo-fi",
       "artist": "Góc học tập",
       "mood": "lofi",
       "src": "assets/audio/mua-dem-lofi.mp3"
     }
   ]
   ```
3. Commit và push lên nhánh `main` (hoặc thử ngay bằng nút **+ Chọn MP3 từ máy** mà không cần push).

> Lưu ý: `sw.js` bỏ qua cache cho toàn bộ file âm thanh và request `Range` / `206` để tua nhạc mượt trên iOS Safari và Chrome.
