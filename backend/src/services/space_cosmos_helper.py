import os
import sys
import re
import json
import html
import base64
import argparse
import subprocess
from playwright.sync_api import sync_playwright

SERVICES_DIR = os.path.dirname(os.path.abspath(__file__))
if SERVICES_DIR not in sys.path:
    sys.path.insert(0, SERVICES_DIR)
from vieneu_helper import synthesize_vieneu


def fmt_ass_time(sec: float) -> str:
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    cs = min(99, int(round((sec - int(sec)) * 100)))
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def get_audio_dur(path: str, ffmpeg_exe: str) -> float:
    res = subprocess.run([ffmpeg_exe, "-i", path], capture_output=True, text=True)
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+\.\d+)", res.stderr)
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)) if m else 3.5


COSMOS_HTML = """<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@600;700;800;900&family=JetBrains+Mono:wght@600;700&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1080px; height: 1920px; overflow: hidden; background: #02040a; font-family: 'Be Vietnam Pro', sans-serif; }
  canvas { position: absolute; inset: 0; width: 1080px; height: 1920px; }
</style>
</head>
<body>
<canvas id="c" width="1080" height="1920"></canvas>
<script>
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const W = 1080, H = 1920;

const STARS = Array.from({length: 140}, (_, i) => ({
  x: (i * 197) % W,
  y: (i * 313) % H,
  r: (i % 3) * 0.8 + 0.8,
  ph: i * 0.7
}));

const IMGS = {};
window.loadSceneImages = async function(map) {
  await Promise.all(Object.entries(map || {}).map(([k, src]) => new Promise((res) => {
    if (!src) return res();
    const im = new Image();
    im.onload = () => { IMGS[k] = im; res(); };
    im.onerror = () => res();
    im.src = src;
  })));
  return true;
};

window.renderCosmosFrame = function(t, st) {
  ctx.fillStyle = '#02040a';
  ctx.fillRect(0, 0, W, H);

  // Subtle deep space radial nebula
  const neb = ctx.createRadialGradient(540, 880, 40, 540, 880, 720);
  neb.addColorStop(0, 'rgba(14, 165, 233, 0.14)');
  neb.addColorStop(0.55, 'rgba(30, 58, 138, 0.08)');
  neb.addColorStop(1, 'rgba(2, 4, 10, 0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, W, H);

  // Twinkling stars
  for (const s of STARS) {
    const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.8 + s.ph));
    ctx.fillStyle = `rgba(226, 232, 240, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Visual center stage
  const customImg = st.imgKey ? IMGS[st.imgKey] : null;
  if (customImg) {
    ctx.save();
    const z = 1.0 + (st.u || 0) * 0.08;
    const base = Math.max(960 / customImg.width, 960 / customImg.height);
    const dw = customImg.width * base * z;
    const dh = customImg.height * base * z;
    ctx.beginPath();
    ctx.roundRect(60, 410, 960, 960, 32);
    ctx.clip();
    ctx.drawImage(customImg, 540 - dw / 2, 890 - dh / 2, dw, dh);
    ctx.restore();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(60, 410, 960, 960, 32);
    ctx.stroke();
  } else {
    // Procedural Earth + Moon / Sun / Black Hole
    const mode = st.mode || 'earth_moon';
    const cx = 540, cy = 910;
    if (mode === 'sun') {
      const sg = ctx.createRadialGradient(cx, cy, 80, cx, cy, 340);
      sg.addColorStop(0, '#fef08a');
      sg.addColorStop(0.45, '#f59e0b');
      sg.addColorStop(0.75, 'rgba(234, 88, 12, 0.35)');
      sg.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(cx, cy, 340, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(cx, cy, 175 + Math.sin(t * 3) * 4, 0, Math.PI * 2); ctx.fill();
    } else if (mode === 'black_hole') {
      const ag = ctx.createRadialGradient(cx, cy, 110, cx, cy, 320);
      ag.addColorStop(0, 'rgba(0,0,0,1)');
      ag.addColorStop(0.45, 'rgba(251, 146, 60, 0.85)');
      ag.addColorStop(0.72, 'rgba(56, 189, 248, 0.25)');
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(cx, cy, 320, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000000';
      ctx.beginPath(); ctx.arc(cx, cy, 125, 0, Math.PI * 2); ctx.fill();
    } else {
      // Earth atmosphere glow
      const eg = ctx.createRadialGradient(cx, cy, 180, cx, cy, 290);
      eg.addColorStop(0, 'rgba(56, 189, 248, 0.48)');
      eg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.arc(cx, cy, 290, 0, Math.PI * 2); ctx.fill();
      // Earth sphere
      const es = ctx.createRadialGradient(cx - 75, cy - 75, 25, cx, cy, 225);
      es.addColorStop(0, '#38bdf8');
      es.addColorStop(0.55, '#0369a1');
      es.addColorStop(1, '#082f49');
      ctx.fillStyle = es;
      ctx.beginPath(); ctx.arc(cx, cy, 220, 0, Math.PI * 2); ctx.fill();
      // Rotating continent hints
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, 218, 0, Math.PI * 2); ctx.clip();
      const ox = Math.sin(t * 0.45) * 90;
      ctx.fillStyle = 'rgba(34, 197, 94, 0.45)';
      ctx.beginPath(); ctx.ellipse(cx - 40 + ox, cy - 30, 85, 55, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 95 + ox, cy + 50, 65, 45, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      if (mode === 'earth_moon') {
        // Orbiting Moon
        const ang = t * 0.65;
        const mx = cx + Math.cos(ang) * 330;
        const my = cy + Math.sin(ang) * 110;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(cx, cy, 330, 110, 0, 0, Math.PI * 2); ctx.stroke();
        const ms = ctx.createRadialGradient(mx - 12, my - 12, 5, mx, my, 46);
        ms.addColorStop(0, '#f1f5f9');
        ms.addColorStop(1, '#64748b');
        ctx.fillStyle = ms;
        ctx.beginPath(); ctx.arc(mx, my, 44, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // Top Header Pills
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(56, 68, 340, 56, 28); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(92, 96, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '800 22px "Be Vietnam Pro", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('VŨ TRỤ TỐI GIẢN', 116, 97);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath(); ctx.roundRect(874, 68, 150, 56, 28); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(st.epTag || 'COSMOS', 902, 97);
  ctx.restore();

  // Telemetry HUD Card
  ctx.save();
  ctx.fillStyle = 'rgba(10, 18, 34, 0.88)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(56, 154, 968, 156, 22); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(56, 178, 6, 108);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText((st.hudLabel || 'TELEMETRY DATA').toUpperCase(), 92, 206);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 42px "Be Vietnam Pro", sans-serif';
  ctx.fillText((st.hudValue || '').toUpperCase(), 92, 266);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.90);
};
</script>
</body>
</html>"""


def render_thumbnail(cfg, out_thumb):
    l1 = html.escape(str(cfg.get("thumbHook1") or "Điều gì xảy ra nếu"))
    l2 = html.escape(str(cfg.get("thumbHighlight") or "VŨ TRỤ BIẾN ĐỔI").upper())
    l3 = html.escape(str(cfg.get("thumbHook3") or "ngay đêm nay?!"))
    ep_tag = html.escape(str(cfg.get("epTag") or "GIẢ ĐỊNH KHOA HỌC").upper())

    # Use first custom scene image if provided, else render cosmos canvas frame
    bg_uri = ""
    for sc in cfg.get("scenes", []):
        ip = sc.get("imagePath")
        if ip and os.path.exists(ip):
            with open(ip, "rb") as f:
                bg_uri = "data:image/jpeg;base64," + base64.b64encode(f.read()).decode("ascii")
            break

    thumb_html = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@700;800;900&display=swap');
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html, body {{ width: 1080px; height: 1920px; overflow: hidden; background: #02040a; font-family: 'Be Vietnam Pro', sans-serif; }}
    .bg {{ position: absolute; inset: 0; width: 1080px; height: 1920px; object-fit: cover; }}
    .neb {{ position: absolute; inset: 0; background: radial-gradient(circle at 50% 40%, rgba(56,189,248,0.22), transparent 55%), linear-gradient(180deg, rgba(2,4,10,0.4) 0%, rgba(2,4,10,0) 45%, rgba(2,4,10,0.96) 72%, #02040a 100%); }}
    .planet {{ position: absolute; top: 380px; left: 260px; width: 560px; height: 560px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #38bdf8, #0369a1 60%, #020617); box-shadow: 0 0 110px rgba(56,189,248,0.45); }}
    .content {{ position: absolute; left: 56px; right: 56px; bottom: 200px; display: flex; flex-direction: column; gap: 14px; }}
    .pill {{ display: inline-flex; align-self: flex-start; padding: 10px 26px; border-radius: 999px; background: rgba(14,165,233,0.16); border: 1.5px solid rgba(56,189,248,0.55); color: #e0f2fe; font-size: 22px; font-weight: 800; letter-spacing: 0.1em; margin-bottom: 6px; }}
    .l1 {{ font-size: 62px; font-weight: 900; color: #fff; line-height: 1.15; text-shadow: 0 4px 20px rgba(0,0,0,0.8); }}
    .l2 {{ font-size: 74px; font-weight: 900; color: #38bdf8; line-height: 1.08; text-shadow: 0 0 34px rgba(56,189,248,0.65); }}
    .l3 {{ font-size: 60px; font-weight: 900; color: #fde047; line-height: 1.18; text-shadow: 0 4px 20px rgba(0,0,0,0.85); }}
    </style></head><body>
    {f'<img class="bg" src="{bg_uri}" />' if bg_uri else '<div class="planet"></div>'}
    <div class="neb"></div>
    <div class="content">
      <div class="pill">VŨ TRỤ TỐI GIẢN • {ep_tag}</div>
      <div class="l1">{l1}</div>
      <div class="l2">{l2}</div>
      <div class="l3">{l3}</div>
    </div></body></html>"""

    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        page = b.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page.set_content(thumb_html, wait_until="load")
        page.wait_for_timeout(250)
        page.screenshot(path=out_thumb, type="jpeg", quality=94)
        b.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", required=True)
    args = parser.parse_args()
    with open(args.config, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    ffmpeg_exe = cfg.get("ffmpegPath", "ffmpeg")
    out_mp4 = cfg["outputPath"]
    out_thumb = cfg["thumbPath"]
    bgm_path = cfg.get("bgmPath", "")
    tts_voice = cfg.get("ttsVoice", "Hải Đăng")
    tts_rate = float(cfg.get("ttsSpeed", 1.05))
    scenes = cfg.get("scenes", [])
    if not scenes:
        raise RuntimeError("No scenes provided for Space Shorts")

    work_dir = out_mp4 + "_tmp"
    os.makedirs(work_dir, exist_ok=True)
    html_path = os.path.join(work_dir, "cosmos.html")
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(COSMOS_HTML)

    # 1. Synthesize each scene's narration
    seg_files = []
    timeline = []
    cur_t = 0.30
    pause = 0.25
    img_map = {}

    for idx, sc in enumerate(scenes):
        line = str(sc.get("narration") or "").strip() or "Khám phá bí ẩn vũ trụ."
        seg_mp3 = os.path.join(work_dir, f"seg_{idx}.mp3")
        ok = synthesize_vieneu(line, seg_mp3, voice=tts_voice, rate_factor=tts_rate, ffmpeg_exe=ffmpeg_exe)
        if not ok:
            raise RuntimeError(f"VieNeu failed on scene {idx}")
        d = get_audio_dur(seg_mp3, ffmpeg_exe)
        img_key = ""
        ip = sc.get("imagePath")
        if ip and os.path.exists(ip):
            img_key = f"img_{idx}"
            with open(ip, "rb") as imf:
                img_map[img_key] = "data:image/jpeg;base64," + base64.b64encode(imf.read()).decode("ascii")
        timeline.append({
            "idx": idx,
            "start": cur_t,
            "end": cur_t + d,
            "text": line,
            "hudLabel": sc.get("hudLabel", "DỮ LIỆU VŨ TRỤ"),
            "hudValue": sc.get("hudValue", "ĐANG PHÂN TÍCH"),
            "mode": sc.get("visualMode", "earth_moon"),
            "imgKey": img_key,
        })
        seg_files.append(seg_mp3)
        cur_t += d + pause

    total_dur = cur_t + 1.0
    voice_mp3 = os.path.join(work_dir, "voice.mp3")
    cmd_v = [ffmpeg_exe, "-y", "-f", "lavfi", "-t", "0.30", "-i", "anullsrc=r=44100:cl=stereo"]
    fc_parts = ["[0:a]"]
    inp_idx = 1
    for i, sf in enumerate(seg_files):
        cmd_v.extend(["-i", sf])
        fc_parts.append(f"[{inp_idx}:a]")
        inp_idx += 1
        if i < len(seg_files) - 1:
            cmd_v.extend(["-f", "lavfi", "-t", f"{pause:.2f}", "-i", "anullsrc=r=44100:cl=stereo"])
            fc_parts.append(f"[{inp_idx}:a]")
            inp_idx += 1
    fc = "".join(fc_parts) + f"concat=n={len(fc_parts)}:v=0:a=1[outa]"
    cmd_v.extend(["-filter_complex", fc, "-map", "[outa]", "-c:a", "libmp3lame", "-b:a", "192k", voice_mp3])
    subprocess.run(cmd_v, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # 2. Write ASS subtitles
    sub_ass = os.path.join(work_dir, "subs.ass")
    ass_header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Be Vietnam Pro,46,&H00FFFFFF,&H0038BDF8,&H0002040A,&H96000000,-1,0,0,0,100,100,0,0,1,5,2,2,60,60,240,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = [f"Dialogue: 0,{fmt_ass_time(s['start'])},{fmt_ass_time(s['end'])},Default,,0,0,0,,{s['text']}" for s in timeline]
    with open(sub_ass, "w", encoding="utf-8") as f:
        f.write(ass_header + "\n".join(ev) + "\n")

    # 3. Render 30fps cosmos canvas stream
    fps = 30
    total_frames = int(round(total_dur * fps))
    raw_vid = os.path.join(work_dir, "raw.mp4")
    ff_raw = subprocess.Popen(
        [ffmpeg_exe, "-y", "-f", "image2pipe", "-vcodec", "mjpeg", "-r", str(fps), "-i", "-",
         "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p", raw_vid],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
    )
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        page = b.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page.goto("file:///" + html_path.replace("\\", "/"), wait_until="load")
        if img_map:
            page.evaluate("m => window.loadSceneImages(m)", img_map)
        for fidx in range(total_frames):
            t = fidx / fps
            cur_sc = timeline[0]
            for s in timeline:
                if t >= s["start"]:
                    cur_sc = s
            u = max(0.0, min(1.0, (t - cur_sc["start"]) / max(0.1, cur_sc["end"] - cur_sc["start"])))
            st = {
                "hudLabel": cur_sc["hudLabel"],
                "hudValue": cur_sc["hudValue"],
                "mode": cur_sc["mode"],
                "imgKey": cur_sc["imgKey"],
                "epTag": cfg.get("epTag", "COSMOS"),
                "u": u,
            }
            data_url = page.evaluate("([t, st]) => window.renderCosmosFrame(t, st)", [t, st])
            ff_raw.stdin.write(base64.b64decode(data_url.split(",", 1)[1]))
        b.close()
    ff_raw.stdin.close()
    ff_raw.wait()

    # 4. Mux subtitles + voice + BGM
    ass_esc = sub_ass.replace("\\", "/").replace(":", "\\:")
    fade_start = max(0.0, total_dur - 1.5)
    if bgm_path and os.path.exists(bgm_path):
        fc_mux = (
            f"[0:v]ass='{ass_esc}'[vout];"
            "[1:a]volume=1.35[vo];"
            f"[2:a]atrim=0:{total_dur:.2f},asetpts=PTS-STARTPTS,volume=0.18,afade=t=out:st={fade_start:.2f}:d=1.5[bgm];"
            "[vo][bgm]amix=inputs=2:duration=longest:dropout_transition=2[aout]"
        )
        cmd_mux = [
            ffmpeg_exe, "-y", "-i", raw_vid, "-i", voice_mp3, "-stream_loop", "-1", "-i", bgm_path,
            "-filter_complex", fc_mux, "-map", "[vout]", "-map", "[aout]",
            "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", "-t", f"{total_dur:.2f}", out_mp4
        ]
    else:
        cmd_mux = [
            ffmpeg_exe, "-y", "-i", raw_vid, "-i", voice_mp3,
            "-vf", f"ass='{ass_esc}'", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", "-t", f"{total_dur:.2f}", out_mp4
        ]
    res = subprocess.run(cmd_mux, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Space Shorts mux failed: {res.stderr[-800:]}")

    render_thumbnail(cfg, out_thumb)

    # Cleanup temp work_dir
    import shutil
    shutil.rmtree(work_dir, ignore_errors=True)
    print(json.dumps({"success": True, "duration": round(total_dur, 2), "outputPath": out_mp4, "thumbPath": out_thumb}))


if __name__ == "__main__":
    main()
