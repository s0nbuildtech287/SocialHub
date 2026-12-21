import os
import html
import json
import base64
import argparse
import subprocess
import cv2
from playwright.sync_api import sync_playwright

W, H = 1080, 1920


def get_avatar_data_uri(avatar_path, full_circle=False):
    if not avatar_path or not os.path.exists(avatar_path):
        return ""
    im = cv2.imread(avatar_path, cv2.IMREAD_UNCHANGED)
    if im is None:
        return ""
    h, w = im.shape[:2]
    crop = im if full_circle else im[0:int(h * 0.56), int(w * 0.12):int(w * 0.88)]
    ok, buf = cv2.imencode(".png", crop)
    if not ok:
        return ""
    return "data:image/png;base64," + base64.b64encode(buf.tobytes()).decode("ascii")


def extract_thumb_top_bg(video_path, tmp_bg_jpg, thumb_time=None):
    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
    dur = total / fps if total > 0 else 10.0
    t_sec = thumb_time if (thumb_time is not None and 0 < thumb_time < dur) else min(max(dur * 0.45, 2.5), max(dur - 1.5, 1.0))
    cap.set(cv2.CAP_PROP_POS_MSEC, t_sec * 1000.0)
    ok, frame = cap.read()
    cap.release()
    if not ok or frame is None:
        raise RuntimeError("Cannot read frame from base video for thumbnail")

    fh, fw = frame.shape[:2]
    if fh > fw * 1.4:
        # 1080x1920 reup base: crop crisp gameplay band excluding bottom subtitle strip
        y0 = int(fh * 0.34)
        y1 = int(fh * 0.62)
        gameplay = frame[y0:y1, :]
    else:
        gameplay = frame

    gh, gw = gameplay.shape[:2]
    target_h = 960
    target_w = max(1080, int(gw * (target_h / max(gh, 1))))
    top_img = cv2.resize(gameplay, (target_w, target_h), interpolation=cv2.INTER_LANCZOS4)
    x0 = max(0, (target_w - 1080) // 2)
    top_crop = top_img[:, x0:x0 + 1080]
    top_crop = cv2.convertScaleAbs(top_crop, alpha=1.08, beta=4)
    cv2.imwrite(tmp_bg_jpg, top_crop, [int(cv2.IMWRITE_JPEG_QUALITY), 96])
    with open(tmp_bg_jpg, "rb") as f:
        return "data:image/jpeg;base64," + base64.b64encode(f.read()).decode("ascii")


def render_html_assets(cfg, avatar_uri, thumb_bg_uri, overlay_png, out_thumb):
    is_kaizo = cfg.get("channelPreset") == "kaizo_respawn"
    brand = html.escape(str(cfg.get("brandName", "KAIZO RESPAWN" if is_kaizo else "ONIS BANKAI")).upper())
    game = html.escape(str(cfg.get("gameName", "GAME")).upper())
    hud_title = html.escape(str(cfg.get("hudTitle") or cfg.get("hookLine2Red") or "Khoảnh khắc khó đỡ trong game"))
    l1 = html.escape(str(cfg.get("hookLine1", "Game gì mà")))
    l2 = html.escape(str(cfg.get("hookLine2Red", "PHA XỬ LÝ KHÓ ĐỠ")).upper())
    l3 = html.escape(str(cfg.get("hookLine3", "ngay trên màn hình?!")))

    if is_kaizo:
        bars_html = f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@600;700;800;900&family=Orbitron:wght@800;900&display=swap');
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: 1080px; height: 1920px; background: transparent; overflow: hidden;
    font-family: 'Be Vietnam Pro', sans-serif;
  }}
  .top-hud {{
    position: absolute; top: 0; left: 0; width: 1080px; height: 380px;
    background:
      radial-gradient(circle at 15% 40%, rgba(250, 204, 21, 0.16), transparent 55%),
      linear-gradient(180deg, #0b1a1a 0%, #153230 100%);
    border-bottom: 4px solid #facc15;
    display: flex; align-items: flex-end; justify-content: space-between;
    padding: 0 46px 34px 46px;
  }}
  .brand-left {{ display: flex; align-items: center; gap: 22px; }}
  .avatar {{
    width: 98px; height: 98px; border-radius: 50%;
    border: 3px solid #facc15;
    box-shadow: 0 0 24px rgba(250, 204, 21, 0.35);
    object-fit: cover;
  }}
  .brand-meta {{ display: flex; flex-direction: column; gap: 6px; }}
  .brand-name {{
    font-family: 'Orbitron', 'Be Vietnam Pro', sans-serif;
    font-size: 42px; font-weight: 900; color: #ffffff; letter-spacing: 0.04em;
  }}
  .brand-name span {{ color: #facc15; }}
  .brand-sub {{ font-size: 20px; font-weight: 700; color: #9ac4bd; letter-spacing: 0.14em; }}
  .game-tag {{
    padding: 14px 28px;
    background: linear-gradient(135deg, #facc15 0%, #eab308 100%);
    color: #0b1a1a; font-size: 24px; font-weight: 900; letter-spacing: 0.08em;
    clip-path: polygon(14px 0%, 100% 0%, calc(100% - 14px) 100%, 0% 100%);
    box-shadow: 0 8px 24px rgba(250, 204, 21, 0.30);
  }}
  .bottom-hud {{
    position: absolute; bottom: 0; left: 0; width: 1080px; height: 460px;
    background:
      radial-gradient(circle at 85% 80%, rgba(154, 196, 189, 0.16), transparent 55%),
      linear-gradient(180deg, #153230 0%, #0b1a1a 100%);
    border-top: 4px solid #facc15;
    padding: 44px 48px 56px 48px;
    display: flex; flex-direction: column; justify-content: flex-start; gap: 22px;
  }}
  .hud-box {{
    border-left: 6px solid #facc15;
    background: rgba(11, 26, 26, 0.85);
    border-top: 1px solid rgba(250, 204, 21, 0.25);
    border-right: 1px solid rgba(154, 196, 189, 0.25);
    border-bottom: 1px solid rgba(250, 204, 21, 0.25);
    padding: 24px 30px;
    border-radius: 0 14px 14px 0;
  }}
  .hud-kicker {{ font-size: 21px; font-weight: 800; color: #9ac4bd; letter-spacing: 0.12em; margin-bottom: 10px; }}
  .hud-title {{ font-size: 36px; font-weight: 900; color: #f8fafc; line-height: 1.28; }}
  .hud-footer {{ display: flex; justify-content: space-between; align-items: center; font-size: 21px; font-weight: 700; color: #7da8a1; letter-spacing: 0.08em; }}
  .hud-footer b {{ color: #facc15; }}
</style>
</head>
<body>
  <div class="top-hud">
    <div class="brand-left">
      <img class="avatar" src="{avatar_uri}" />
      <div class="brand-meta">
        <div class="brand-name">KAIZO <span>RESPAWN</span></div>
        <div class="brand-sub">GAME PHYSICS &bull; SHORTS</div>
      </div>
    </div>
    <div class="game-tag">GAME: {game}</div>
  </div>
  <div class="bottom-hud">
    <div class="hud-box">
      <div class="hud-kicker">TRONG GAME {game} &bull; PHA KHÓ ĐỠ</div>
      <div class="hud-title">{hud_title}</div>
    </div>
    <div class="hud-footer">
      <span>TÌNH HUỐNG TRONG GAME {game}</span>
      <b>@KAIZORESPAWN</b>
    </div>
  </div>
</body>
</html>"""

        thumb_html = f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@600;700;800;900&display=swap');
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{ width: 1080px; height: 1920px; background: #0b1a1a; overflow: hidden; font-family: 'Be Vietnam Pro', sans-serif; }}
  .photo-wrap {{ position: absolute; top: 0; left: 0; width: 1080px; height: 980px; overflow: hidden; }}
  .photo-wrap img {{ width: 100%; height: 100%; object-fit: cover; }}
  .photo-fade {{ position: absolute; inset: 0; background: linear-gradient(180deg, rgba(11,26,26,0.4) 0%, rgba(11,26,26,0) 24%, rgba(11,26,26,0) 70%, rgba(11,26,26,0.95) 100%); }}
  .hud-bracket {{ position: absolute; top: 32px; left: 32px; right: 32px; bottom: 32px; border: 2px solid rgba(250, 204, 21, 0.40); pointer-events: none; }}
  .game-pill {{
    position: absolute; top: 52px; left: 52px; padding: 12px 28px;
    background: rgba(11, 26, 26, 0.92); border-left: 5px solid #facc15;
    color: #facc15; font-size: 26px; font-weight: 900; letter-spacing: 0.1em;
    clip-path: polygon(0% 0%, 100% 0%, calc(100% - 14px) 100%, 0% 100%);
  }}
  .bottom-card {{
    position: absolute; top: 980px; left: 0; width: 1080px; height: 940px;
    background: radial-gradient(circle at 80% 18%, rgba(154, 196, 189, 0.22), transparent 55%), linear-gradient(180deg, #153230 0%, #091515 100%);
    border-top: 6px solid #facc15; padding: 54px 56px 52px 56px;
    display: flex; flex-direction: column; justify-content: space-between;
  }}
  .zr-pill {{
    display: inline-flex; align-items: center; align-self: flex-start;
    padding: 10px 26px; border-radius: 8px;
    background: rgba(154, 196, 189, 0.16); border: 1.5px solid rgba(154, 196, 189, 0.55);
    color: #b8ded7; font-size: 24px; font-weight: 900; letter-spacing: 0.1em;
  }}
  .headline {{ margin-top: 16px; display: flex; flex-direction: column; gap: 18px; }}
  .l1 {{ font-size: 62px; font-weight: 900; color: #ffffff; line-height: 1.15; }}
  .l2-wrap {{
    display: inline-block; align-self: flex-start; padding: 14px 34px;
    background: linear-gradient(135deg, #facc15 0%, #eab308 100%);
    clip-path: polygon(16px 0%, 100% 0%, calc(100% - 16px) 100%, 0% 100%);
    box-shadow: 0 12px 32px rgba(250, 204, 21, 0.35);
  }}
  .l2 {{ font-size: 68px; font-weight: 900; color: #0b1a1a; line-height: 1.08; }}
  .l3 {{ font-size: 56px; font-weight: 800; color: #e2f0ed; line-height: 1.2; }}
  .footer-row {{ border-top: 2px solid rgba(154, 196, 189, 0.20); padding-top: 24px; display: flex; justify-content: space-between; align-items: center; font-size: 24px; font-weight: 700; }}
  .footer-left {{ color: #9ac4bd; }}
  .footer-right {{ color: #facc15; font-weight: 900; }}
</style>
</head>
<body>
  <div class="photo-wrap">
    <img src="{thumb_bg_uri}" />
    <div class="photo-fade"></div>
    <div class="hud-bracket"></div>
    <div class="game-pill">GAME: {game} &bull; PHA KHÓ ĐỠ</div>
  </div>
  <div class="bottom-card">
    <div>
      <div class="zr-pill">{brand}</div>
      <div class="headline">
        <div class="l1">{l1}</div>
        <div class="l2-wrap"><div class="l2">{l2}</div></div>
        <div class="l3">{l3}</div>
      </div>
    </div>
    <div class="footer-row">
      <div class="footer-left">Game Physics &bull; Pha Khó Đỡ</div>
      <div class="footer-right">@KaizoRespawn</div>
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
        return

    bars_html = f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800;900&family=JetBrains+Mono:wght@600;700&display=swap');
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: 1080px;
    height: 1920px;
    background: transparent;
    overflow: hidden;
    font-family: 'Montserrat', 'Segoe UI', sans-serif;
  }}

  .top-card {{
    position: absolute;
    top: 0; left: 0; width: 1080px; height: 420px;
    background:
      radial-gradient(circle at 30% 35%, rgba(225, 29, 72, 0.28), transparent 62%),
      linear-gradient(180deg, #090a0f 0%, #121520 100%);
    border-bottom: 4px solid #e11d48;
    box-shadow: 0 12px 34px rgba(0, 0, 0, 0.7);
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 84px 48px 28px 48px;
  }}
  .top-grid {{
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px);
    background-size: 36px 36px;
    pointer-events: none;
  }}
  .brand-row {{
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    z-index: 2;
  }}
  .brand-left {{
    display: flex;
    align-items: center;
    gap: 26px;
  }}
  .avatar-wrap {{
    width: 132px; height: 132px;
    border-radius: 50%;
    background: radial-gradient(circle, #31131c 0%, #120b0e 100%);
    border: 4px solid #e11d48;
    box-shadow: 0 0 28px rgba(225, 29, 72, 0.6);
    overflow: hidden;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
  }}
  .avatar-wrap img {{
    width: 92%; height: 92%; object-fit: contain; margin-top: 8px;
  }}
  .brand-text h1 {{
    font-size: 54px;
    font-weight: 900;
    letter-spacing: 4px;
    line-height: 1.05;
    color: #ffffff;
    text-shadow: 0 4px 16px rgba(0,0,0,0.75);
  }}
  .brand-sub {{
    margin-top: 10px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 23px;
    font-weight: 700;
    letter-spacing: 2px;
    color: #fda4af;
    text-transform: uppercase;
  }}
  .game-pill {{
    padding: 18px 30px;
    border-radius: 18px;
    background: linear-gradient(135deg, rgba(225, 29, 72, 0.28), rgba(159, 18, 57, 0.35));
    border: 2px solid rgba(251, 113, 133, 0.85);
    color: #ffffff;
    font-size: 28px;
    font-weight: 900;
    letter-spacing: 2px;
    text-transform: uppercase;
    box-shadow: 0 6px 24px rgba(225, 29, 72, 0.35);
    flex-shrink: 0;
    max-width: 300px;
    text-align: center;
  }}

  .bottom-card {{
    position: absolute;
    top: 1500px; left: 0; width: 1080px; height: 420px;
    background:
      radial-gradient(circle at 50% 80%, rgba(225, 29, 72, 0.24), transparent 65%),
      linear-gradient(180deg, #121520 0%, #090a0f 100%);
    border-top: 4px solid #e11d48;
    padding: 38px 48px 96px 48px;
    display: flex;
    align-items: center;
  }}
  .bottom-hud {{
    position: relative;
    z-index: 2;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 28px;
    background: rgba(255, 255, 255, 0.045);
    border: 1.5px solid rgba(255, 255, 255, 0.12);
    border-left: 8px solid #e11d48;
    border-radius: 24px;
    padding: 32px 36px;
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
  }}
  .hud-info .hud-kicker {{
    font-family: 'JetBrains Mono', monospace;
    font-size: 22px;
    font-weight: 700;
    color: #fb7185;
    letter-spacing: 2px;
    text-transform: uppercase;
    margin-bottom: 12px;
  }}
  .hud-info .hud-title {{
    font-size: 38px;
    font-weight: 900;
    line-height: 1.24;
    color: #ffffff;
    letter-spacing: 0.2px;
  }}
  .eq-bars {{
    display: flex;
    align-items: flex-end;
    gap: 9px;
    height: 88px;
    flex-shrink: 0;
  }}
  .eq-bars span {{
    width: 12px;
    border-radius: 6px;
    background: linear-gradient(180deg, #fda4af 0%, #e11d48 100%);
    box-shadow: 0 0 14px rgba(225, 29, 72, 0.45);
  }}
  .eq-bars span:nth-child(1) {{ height: 34px; }}
  .eq-bars span:nth-child(2) {{ height: 68px; }}
  .eq-bars span:nth-child(3) {{ height: 88px; }}
  .eq-bars span:nth-child(4) {{ height: 48px; }}
  .eq-bars span:nth-child(5) {{ height: 76px; }}
  .eq-bars span:nth-child(6) {{ height: 32px; }}
  .bottom-accent {{
    position: absolute;
    bottom: 0; left: 0; right: 0;
    height: 8px;
    background: linear-gradient(90deg, #9f1239 0%, #e11d48 50%, #9f1239 100%);
  }}
</style>
</head>
<body>
  <div class="top-card">
    <div class="top-grid"></div>
    <div class="brand-row">
      <div class="brand-left">
        <div class="avatar-wrap">
          {f'<img src="{avatar_uri}" />' if avatar_uri else ''}
        </div>
        <div class="brand-text">
          <h1>{brand}</h1>
          <div class="brand-sub">GAME PHYSICS &bull; {game} SHORTS</div>
        </div>
      </div>
      <div class="game-pill">{game}</div>
    </div>
  </div>

  <div class="bottom-card">
    <div class="top-grid"></div>
    <div class="bottom-hud">
      <div class="hud-info">
        <div class="hud-kicker">TRONG GAME {game} &bull; @ONISBANKAI</div>
        <div class="hud-title">{hud_title}</div>
      </div>
      <div class="eq-bars">
        <span></span><span></span><span></span><span></span><span></span><span></span>
      </div>
    </div>
    <div class="bottom-accent"></div>
  </div>
</body>
</html>"""

    thumb_html = f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800;900&display=swap');
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{
    width: 1080px;
    height: 1920px;
    background: #0b0c10;
    overflow: hidden;
    font-family: 'Montserrat', 'Segoe UI', sans-serif;
  }}

  .top-media {{
    position: relative;
    width: 1080px;
    height: 980px;
    overflow: hidden;
  }}
  .top-media img {{
    width: 100%; height: 100%;
    object-fit: cover;
    display: block;
  }}
  .top-fade {{
    position: absolute;
    bottom: 0; left: 0; right: 0;
    height: 190px;
    background: linear-gradient(180deg, rgba(11,12,16,0) 0%, #0d0e14 100%);
  }}

  .thumb-card {{
    position: relative;
    width: 1080px;
    height: 940px;
    background:
      radial-gradient(circle at 50% 15%, rgba(225, 29, 72, 0.20), transparent 60%),
      linear-gradient(180deg, #0d0e14 0%, #12141d 100%);
    border-top: 4px solid #e11d48;
    padding: 54px 52px 90px 52px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }}
  .grid-bg {{
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
    background-size: 40px 40px;
    pointer-events: none;
  }}
  .channel-badge {{
    position: relative; z-index: 2;
    display: inline-flex;
    align-items: center;
    gap: 16px;
    padding: 12px 30px 12px 16px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.05);
    border: 2px solid rgba(225, 29, 72, 0.8);
    box-shadow: 0 8px 28px rgba(0, 0, 0, 0.5);
    margin-bottom: 54px;
  }}
  .channel-badge img {{
    width: 52px; height: 52px; border-radius: 50%;
    border: 2px solid #e11d48; background: #181014;
    object-fit: contain;
  }}
  .channel-badge span {{
    font-size: 28px;
    font-weight: 900;
    letter-spacing: 5px;
    color: #ffffff;
  }}
  .headline {{
    position: relative; z-index: 2;
    display: flex;
    flex-direction: column;
    gap: 18px;
    width: 100%;
  }}
  .line-white {{
    font-size: 66px;
    font-weight: 900;
    line-height: 1.15;
    color: #ffffff;
    text-shadow: 0 6px 24px rgba(0, 0, 0, 0.9);
  }}
  .line-red {{
    font-size: 74px;
    font-weight: 900;
    line-height: 1.12;
    color: #ff2e4c;
    text-transform: uppercase;
    text-shadow:
      0 2px 0 #7f1d1d,
      0 10px 36px rgba(225, 29, 72, 0.72);
  }}
  .bottom-strip {{
    position: absolute;
    bottom: 0; left: 0; right: 0;
    height: 10px;
    background: linear-gradient(90deg, #9f1239 0%, #ff2e4c 50%, #9f1239 100%);
  }}
</style>
</head>
<body>
  <div class="top-media">
    <img src="{thumb_bg_uri}" />
    <div class="top-fade"></div>
  </div>
  <div class="thumb-card">
    <div class="grid-bg"></div>
    <div class="channel-badge">
      {f'<img src="{avatar_uri}" />' if avatar_uri else ''}
      <span>{brand}</span>
    </div>
    <div class="headline">
      <div class="line-white">{l1}</div>
      <div class="line-red">{l2}</div>
      <div class="line-white">{l3}</div>
    </div>
    <div class="bottom-strip"></div>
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

    base_mp4 = cfg["baseVideoPath"]
    out_mp4 = cfg["outputPath"]
    out_thumb = cfg["thumbPath"]
    ffmpeg_exe = cfg.get("ffmpegPath", "ffmpeg")
    avatar_path = cfg.get("avatarPath", "")
    thumb_time = cfg.get("thumbTimeSec", None)

    overlay_png = out_mp4 + ".bars.png"
    tmp_bg_jpg = out_mp4 + ".thumb_bg.jpg"

    try:
        is_kaizo = cfg.get("channelPreset") == "kaizo_respawn"
        avatar_uri = get_avatar_data_uri(avatar_path, full_circle=is_kaizo)
        thumb_bg_uri = extract_thumb_top_bg(base_mp4, tmp_bg_jpg, thumb_time=thumb_time)
        render_html_assets(cfg, avatar_uri, thumb_bg_uri, overlay_png, out_thumb)

        pad_y = 380 if is_kaizo else 420
        pad_color = "#0b1a1a" if is_kaizo else "#0b0c10"
        flt = (
            "[0:v]crop=1080:636:0:650,"
            "scale=-1:1080:flags=lanczos,"
            "crop=1080:1080:(iw-1080)/2:0,"
            f"pad=1080:1920:0:{pad_y}:color={pad_color}[mid];"
            "[mid][1:v]overlay=0:0[vout]"
        )
        res = subprocess.run([
            ffmpeg_exe, "-y", "-i", base_mp4, "-i", overlay_png,
            "-filter_complex", flt,
            "-map", "[vout]", "-map", "0:a",
            "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
            "-c:a", "copy", out_mp4
        ], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, errors="ignore")
        if res.returncode != 0 or not os.path.exists(out_mp4):
            raise RuntimeError(f"Game Shorts FFmpeg failed: {res.stderr[-600:]}")
    finally:
        for p in (overlay_png, tmp_bg_jpg):
            if os.path.exists(p):
                try:
                    os.remove(p)
                except OSError:
                    pass

    print(json.dumps({"success": True, "outputPath": out_mp4, "thumbPath": out_thumb}))


if __name__ == "__main__":
    main()
