import os
import json
import argparse
import subprocess
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920

FONT_BRAND = ImageFont.truetype(r"C:\Windows\Fonts\seguibl.ttf", 32)
FONT_HOOK_THUMB = ImageFont.truetype(r"C:\Windows\Fonts\seguibl.ttf", 72)
FONT_HOOK_VID = ImageFont.truetype(r"C:\Windows\Fonts\seguibl.ttf", 60)


def build_avatar_badge(avatar_path, size=46):
    if not avatar_path or not os.path.exists(avatar_path):
        return None
    im = Image.open(avatar_path).convert("RGBA")
    w, h = im.size
    head_crop = im.crop((int(w * 0.08), 0, int(w * 0.92), int(h * 0.54)))
    head_crop.thumbnail((size - 6, size - 6), Image.Resampling.LANCZOS)
    badge = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(badge, "RGBA")
    d.ellipse([0, 0, size - 1, size - 1], fill=(28, 22, 26, 255), outline=(225, 45, 52, 255), width=3)
    badge.paste(head_crop, ((size - head_crop.width) // 2, (size - head_crop.height) // 2 + 2), head_crop)
    return badge


def draw_brand_badge(canvas_pil, draw, center_x, y, brand_name="ONIS BANKAI", avatar=None):
    spaced = "   ".join(" ".join(w) for w in brand_name.upper().split())
    bb = draw.textbbox((0, 0), spaced, font=FONT_BRAND)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    av_w = (avatar.width + 14) if avatar else 0
    pad_x = 28
    pw = tw + av_w + pad_x * 2
    ph = 64
    x0, y0 = center_x - pw // 2, y
    draw.rounded_rectangle(
        [x0, y0, x0 + pw, y0 + ph],
        radius=12,
        fill=(26, 24, 30, 248),
        outline=(215, 42, 48, 220),
        width=2,
    )
    draw.rounded_rectangle([x0 + 10, y0 + 14, x0 + 16, y0 + ph - 14], radius=3, fill=(230, 48, 52, 255))
    cur_x = x0 + pad_x + 4
    if avatar:
        canvas_pil.paste(avatar, (cur_x, y0 + (ph - avatar.height) // 2), avatar)
        cur_x += avatar.width + 14
    draw.text((cur_x, y0 + (ph - th) // 2 - bb[1]), spaced, font=FONT_BRAND, fill=(246, 248, 252, 255))
    return y0 + ph


def draw_hook_lines(draw, lines, font, start_y, line_step):
    ty = start_y
    for text, is_red in lines:
        if not text:
            continue
        bb = draw.textbbox((0, 0), text, font=font)
        tw = bb[2] - bb[0]
        tx = (W - tw) // 2
        fill_col = (255, 62, 62, 255) if is_red else (246, 248, 252, 255)
        draw.text((tx + 3, ty + 4), text, font=font, fill=(0, 0, 0, 240))
        draw.text((tx, ty), text, font=font, fill=fill_col)
        ty += line_step


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", required=True)
    args = parser.parse_args()
    with open(args.config, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    base_mp4 = cfg["baseVideoPath"]
    out_mp4 = cfg["outputPath"]
    out_thumb = cfg["thumbPath"]
    ffmpeg_exe = cfg["ffmpegPath"]
    brand_name = cfg.get("brandName", "ONIS BANKAI")
    avatar_path = cfg.get("avatarPath", "")
    hook_sec = float(cfg.get("hookDurationSec", 1.0))

    lines = [
        (cfg.get("hookLine1", "").strip(), False),
        (cfg.get("hookLine2Red", "").strip(), True),
        (cfg.get("hookLine3", "").strip(), False),
    ]
    avatar = build_avatar_badge(avatar_path, size=46)

    # 1. Extract dramatic frame near 75% of base video (or custom sec) for Top half of Thumbnail
    cap = cv2.VideoCapture(base_mp4)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total_dur = (cap.get(cv2.CAP_PROP_FRAME_COUNT) / fps) if fps else 10.0
    thumb_sec = float(cfg.get("thumbTimeSec") or max(1.2, total_dur * 0.78))
    cap.set(cv2.CAP_PROP_POS_MSEC, min(thumb_sec, max(0.2, total_dur - 0.3)) * 1000)
    ok, frame = cap.read()
    cap.release()
    if not ok or frame is None:
        raise RuntimeError("Could not capture thumbnail frame from base video")

    # Crop middle gameplay region (~y=30%..80% of 1080x1920 reup video, or full 16:9 if landscape)
    fh, fw = frame.shape[:2]
    if fh > fw:
        # 1080x1920 reup output: grab centered action band y=580..1360 -> resize to 1080x980
        y0 = max(0, int(fh * 0.30))
        y1 = min(fh, int(fh * 0.72))
        crop = frame[y0:y1, :]
    else:
        crop = frame
    top_img = cv2.resize(crop, (W, 980), interpolation=cv2.INTER_AREA)
    for y in range(980 - 150, 980):
        a = (y - (980 - 150)) / 150.0
        top_img[y] = np.clip(top_img[y].astype(np.float32) * (1 - a) + np.array([22, 16, 18], np.float32) * a, 0, 255).astype(np.uint8)

    th_pil = Image.new("RGBA", (W, H), (18, 16, 22, 255))
    th_pil.paste(Image.fromarray(cv2.cvtColor(top_img, cv2.COLOR_BGR2RGB)).convert("RGBA"), (0, 0))
    td = ImageDraw.Draw(th_pil, "RGBA")
    td.line([(120, 995), (W - 120, 995)], fill=(215, 38, 46, 230), width=4)
    bbot = draw_brand_badge(th_pil, td, W // 2, 1042, brand_name=brand_name, avatar=avatar)
    draw_hook_lines(td, lines, FONT_HOOK_THUMB, start_y=bbot + 62, line_step=104)
    th_pil.convert("RGB").save(out_thumb, quality=94)

    # 2. Build bottom 1s Hook Overlay PNG strictly below 16:9 gameplay (y=1285..1795)
    ov_path = out_mp4 + ".hook.png"
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    hd = ImageDraw.Draw(ov, "RGBA")
    hd.rounded_rectangle([44, 1285, W - 44, 1795], radius=24, fill=(14, 14, 20, 240), outline=(215, 42, 48, 220), width=3)
    bb2 = draw_brand_badge(ov, hd, W // 2, 1285 + 32, brand_name=brand_name, avatar=avatar)
    draw_hook_lines(hd, lines, FONT_HOOK_VID, start_y=bb2 + 32, line_step=88)
    ov.save(ov_path)

    try:
        flt = f"[0:v][1:v]overlay=0:0:enable='between(t,0,{hook_sec:.2f})'[vout]"
        res = subprocess.run([
            ffmpeg_exe, "-y", "-i", base_mp4, "-i", ov_path,
            "-filter_complex", flt,
            "-map", "[vout]", "-map", "0:a",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
            "-c:a", "copy", out_mp4
        ], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, errors="ignore")
        if res.returncode != 0 or not os.path.exists(out_mp4):
            raise RuntimeError(f"Hook overlay FFmpeg failed: {res.stderr[-500:]}")
    finally:
        if os.path.exists(ov_path):
            try:
                os.remove(ov_path)
            except OSError:
                pass

    print(json.dumps({"success": True, "outputPath": out_mp4, "thumbPath": out_thumb}))


if __name__ == "__main__":
    main()
