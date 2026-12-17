import os
import html
import json
import base64
import argparse
import subprocess
import cv2
from playwright.sync_api import sync_playwright

W, H = 1080, 1920


def get_avatar_data_uri(avatar_path):
    if not avatar_path or not os.path.exists(avatar_path):
        return ""
    with open(avatar_path, "rb") as f:
        return "data:image/png;base64," + base64.b64encode(f.read()).decode("ascii")


def extract_thumb_photo(mp4_path, thumb_time=None):
    cap = cv2.VideoCapture(mp4_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
    dur = total / fps if total > 0 else 10.0
    t_sec = thumb_time if (thumb_time is not None and 0 < thumb_time < dur) else min(max(dur * 0.35, 2.0), max(dur - 1.5, 1.0))
    cap.set(cv2.CAP_PROP_POS_MSEC, t_sec * 1000.0)
    ok, frame = cap.read()
    cap.release()
    if not ok or frame is None:
        raise RuntimeError("Cannot read frame for editorial thumbnail")

    fh, fw = frame.shape[:2]
    band = frame[int(fh * 0.14):int(fh * 0.58), :] if fh > fw * 1.4 else frame
    top_crop = cv2.resize(band, (1080, 980), interpolation=cv2.INTER_LANCZOS4)
    top_crop = cv2.convertScaleAbs(top_crop, alpha=1.06, beta=5)
    ok, buf = cv2.imencode(".jpg", top_crop, [int(cv2.IMWRITE_JPEG_QUALITY), 95])
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii")


def render_html_assets(cfg, avatar_uri, photo_uri, overlay_png, out_thumb):
    brand_title = html.escape(str(cfg.get("brandTitle") or "NGÓ QUANH THẾ GIỚI").upper())
    location = html.escape(str(cfg.get("locationLabel") or "KHÁM PHÁ THẾ GIỚI").upper())
    fact_quote = html.escape(str(cfg.get("factQuote") or "Những khoảnh khắc kỳ thú quanh thế giới"))
    l1 = html.escape(str(cfg.get("hookLine1") or "Sự thật thú vị:"))
    l2 = html.escape(str(cfg.get("hookHighlight") or "CHUYỆN LẠ QUANH TA").upper())
    l3 = html.escape(str(cfg.get("hookLine3") or "khiến ai xem cũng bất ngờ!"))
    handle = html.escape(str(cfg.get("handleText") or "@NgoQuanhTheGioi"))

    parts = brand_title.split()
    mid = max(1, len(parts) // 2)
    b_left = " ".join(parts[:mid])
    b_right = " ".join(parts[mid:])

    bars_html = f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@600;700;800;900&family=JetBrains+Mono:wght@600;700&display=swap');
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: 1080px;
    height: 1920px;
    background: transparent;
    overflow: hidden;
    font-family: 'Be Vietnam Pro', 'Segoe UI', sans-serif;
  }}
  .top-masthead {{
    position: absolute;
    top: 0; left: 0; width: 1080px; height: 390px;
    background:
      radial-gradient(circle at 50% 10%, rgba(14, 165, 233, 0.24), transparent 65%),
      linear-gradient(180deg, #071324 0%, #0d2240 100%);
    border-bottom: 4px solid #38bdf8;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    padding: 72px 48px 34px 48px;
    text-align: center;
  }}
  .kicker-line {{
    display: flex;
    align-items: center;
    gap: 18px;
    width: 100%;
    justify-content: center;
    margin-bottom: 20px;
  }}
  .kicker-line .rule {{
    height: 2px;
    width: 160px;
    background: linear-gradient(90deg, transparent, #38bdf8, transparent);
  }}
  .kicker-badge {{
    display: inline-flex;
    align-items: center;
    padding: 8px 22px;
    border-radius: 999px;
    background: rgba(56, 189, 248, 0.16);
    border: 1.5px solid rgba(125, 211, 252, 0.55);
    color: #e0f2fe;
    font-family: 'JetBrains Mono', monospace;
    font-size: 21px;
    font-weight: 700;
    letter-spacing: 2px;
    text-transform: uppercase;
  }}
  .masthead-title-row {{
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 22px;
  }}
  .masthead-logo {{
    width: 92px; height: 92px;
    border-radius: 50%;
    border: 3px solid #38bdf8;
    box-shadow: 0 0 24px rgba(56, 189, 248, 0.45);
    overflow: hidden;
    flex-shrink: 0;
  }}
  .masthead-logo img {{
    width: 100%; height: 100%; object-fit: cover;
  }}
  .masthead-title {{
    font-size: 54px;
    font-weight: 900;
    color: #ffffff;
    letter-spacing: 2px;
  }}
  .masthead-title span {{
    color: #38bdf8;
  }}
  .bottom-fact {{
    position: absolute;
    top: 1510px; left: 0; width: 1080px; height: 410px;
    background:
      radial-gradient(circle at 50% 85%, rgba(56, 189, 248, 0.16), transparent 65%),
      linear-gradient(180deg, #0d2240 0%, #071324 100%);
    border-top: 4px solid #38bdf8;
    padding: 36px 56px 96px 56px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
  }}
  .fact-pill {{
    display: inline-flex;
    align-items: center;
    padding: 8px 24px;
    border-radius: 8px;
    background: #fbbf24;
    color: #071324;
    font-size: 21px;
    font-weight: 900;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    margin-bottom: 18px;
  }}
  .fact-quote {{
    font-size: 40px;
    font-weight: 800;
    line-height: 1.28;
    color: #f8fafc;
    max-width: 960px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }}
  .fact-meta {{
    margin-top: 16px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 21px;
    font-weight: 600;
    color: #7dd3fc;
    letter-spacing: 1.2px;
  }}
</style>
</head>
<body>
  <div class="top-masthead">
    <div class="kicker-line">
      <div class="rule"></div>
      <div class="kicker-badge">KHÁM PHÁ &bull; {location}</div>
      <div class="rule"></div>
    </div>
    <div class="masthead-title-row">
      {f'<div class="masthead-logo"><img src="{avatar_uri}" /></div>' if avatar_uri else ''}
      <div class="masthead-title">{b_left} <span>{b_right}</span></div>
    </div>
  </div>

  <div class="bottom-fact">
    <div class="fact-pill">SỰ THẬT THÚ VỊ</div>
    <div class="fact-quote">{fact_quote}</div>
    <div class="fact-meta">{handle.upper()} &bull; CHUYỆN LẠ QUANH TA</div>
  </div>
</body>
</html>"""

    thumb_html = f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@600;700;800;900&family=JetBrains+Mono:wght@600;700&display=swap');
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: 1080px;
    height: 1920px;
    background: #071324;
    overflow: hidden;
    font-family: 'Be Vietnam Pro', 'Segoe UI', sans-serif;
  }}
  .photo-stage {{
    position: relative;
    width: 1080px;
    height: 980px;
    overflow: hidden;
  }}
  .photo-stage img {{
    width: 100%; height: 100%; object-fit: cover; display: block;
  }}
  .photo-tag {{
    position: absolute;
    top: 34px; left: 40px;
    padding: 12px 24px;
    border-radius: 10px;
    background: rgba(7, 19, 36, 0.88);
    border-left: 5px solid #38bdf8;
    color: #ffffff;
    font-family: 'JetBrains Mono', monospace;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: 1.5px;
  }}
  .photo-fade {{
    position: absolute;
    bottom: 0; left: 0; right: 0;
    height: 170px;
    background: linear-gradient(180deg, rgba(7,19,36,0) 0%, #091a33 100%);
  }}
  .editorial-card {{
    position: relative;
    width: 1080px;
    height: 940px;
    background:
      radial-gradient(circle at 18% 20%, rgba(14, 165, 233, 0.28), transparent 58%),
      radial-gradient(circle at 85% 75%, rgba(251, 191, 36, 0.16), transparent 55%),
      linear-gradient(180deg, #091a33 0%, #061020 100%);
    border-top: 5px solid #38bdf8;
    padding: 50px 54px 86px 54px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    text-align: left;
  }}
  .channel-chip {{
    display: inline-flex;
    align-items: center;
    gap: 16px;
    padding: 10px 26px 10px 12px;
    border-radius: 999px;
    background: rgba(56, 189, 248, 0.14);
    border: 2px solid rgba(56, 189, 248, 0.7);
    color: #ffffff;
    margin-bottom: 40px;
  }}
  .channel-chip img {{
    width: 50px; height: 50px; border-radius: 50%; object-fit: cover;
  }}
  .channel-chip span {{
    font-size: 25px;
    font-weight: 800;
    letter-spacing: 1.5px;
  }}
  .headline {{
    display: flex;
    flex-direction: column;
    gap: 16px;
  }}
  .line-white {{
    font-size: 62px;
    font-weight: 900;
    line-height: 1.16;
    color: #ffffff;
    text-shadow: 0 6px 22px rgba(0, 0, 0, 0.65);
  }}
  .line-highlight {{
    display: inline-block;
    align-self: flex-start;
    padding: 10px 26px;
    border-radius: 16px;
    background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%);
    color: #071324;
    font-size: 70px;
    font-weight: 900;
    line-height: 1.12;
    box-shadow: 0 12px 32px rgba(245, 158, 11, 0.35);
  }}
  .footer-bar {{
    margin-top: auto;
    width: 100%;
    padding-top: 24px;
    border-top: 2px solid rgba(125, 211, 252, 0.22);
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 24px;
    font-weight: 700;
    color: #bae6fd;
  }}
  .footer-bar strong {{
    color: #fbbf24;
  }}
</style>
</head>
<body>
  <div class="photo-stage">
    <img src="{photo_uri}" />
    <div class="photo-tag">{location}</div>
    <div class="photo-fade"></div>
  </div>
  <div class="editorial-card">
    <div class="channel-chip">
      {f'<img src="{avatar_uri}" />' if avatar_uri else ''}
      <span>{brand_title}</span>
    </div>
    <div class="headline">
      <div class="line-white">{l1}</div>
      <div class="line-highlight">{l2}</div>
      <div class="line-white">{l3}</div>
    </div>
    <div class="footer-bar">
      <span>Chuyện lạ &amp; Kỹ năng quanh ta</span>
      <strong>{handle}</strong>
    </div>
  </div>
</body>
</html>"""

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)

        page.set_content(bars_html, wait_until="networkidle")
        page.screenshot(path=overlay_png, omit_background=True)

        page.set_content(thumb_html, wait_until="networkidle")
        page.screenshot(path=out_thumb, type="jpeg", quality=94)

        browser.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", required=True)
    args = parser.parse_args()

    with open(args.config, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    in_mp4 = cfg["videoPath"]
    out_mp4 = cfg["outputPath"]
    out_thumb = cfg["thumbPath"]
    ffmpeg_exe = cfg.get("ffmpegPath", "ffmpeg")
    avatar_path = cfg.get("avatarPath", "")
    overlay_png = out_mp4 + ".ed_bars.png"

    try:
        avatar_uri = get_avatar_data_uri(avatar_path)
        photo_uri = extract_thumb_photo(in_mp4, cfg.get("thumbTimeSec"))
        render_html_assets(cfg, avatar_uri, photo_uri, overlay_png, out_thumb)

        flt = (
            "[0:v]crop=1080:1120:0:260,"
            "pad=1080:1920:0:390:color=#071324[mid];"
            "[mid][1:v]overlay=0:0[vout]"
        )
        res = subprocess.run([
            ffmpeg_exe, "-y", "-i", in_mp4, "-i", overlay_png,
            "-filter_complex", flt,
            "-map", "[vout]", "-map", "0:a",
            "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
            "-c:a", "copy", out_mp4
        ], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, errors="ignore")
        if res.returncode != 0 or not os.path.exists(out_mp4):
            raise RuntimeError(f"Editorial FFmpeg failed: {res.stderr[-600:]}")
    finally:
        if os.path.exists(overlay_png):
            try:
                os.remove(overlay_png)
            except OSError:
                pass

    print(json.dumps({"success": True, "outputPath": out_mp4, "thumbPath": out_thumb}))


if __name__ == "__main__":
    main()
