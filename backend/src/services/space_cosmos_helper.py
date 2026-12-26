import os
import sys
import re
import json
import html
import base64
import shutil
import argparse
import subprocess
from playwright.sync_api import sync_playwright

SERVICES_DIR = os.path.dirname(os.path.abspath(__file__))
if SERVICES_DIR not in sys.path:
    sys.path.insert(0, SERVICES_DIR)
from vieneu_helper import synthesize_vieneu

COSMOS_ASSETS = os.path.abspath(os.path.join(SERVICES_DIR, "../../assets/cosmos"))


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


def build_cosmos_html(three_js_uri: str, tex_uris: dict) -> str:
    tex_json = json.dumps(tex_uris)
    return f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@600;700;800;900&family=JetBrains+Mono:wght@600;700&display=swap');
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{ width: 1080px; height: 1920px; overflow: hidden; background: #02040a; font-family: 'Be Vietnam Pro', sans-serif; }}
  canvas {{ position: absolute; inset: 0; width: 1080px; height: 1920px; }}
</style>
<script src="{three_js_uri}"></script>
</head>
<body>
<canvas id="gl" width="1080" height="1920"></canvas>
<canvas id="hud" width="1080" height="1920"></canvas>
<script>
const W = 1080, H = 1920;
const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const ctx = hudCanvas.getContext('2d');

const renderer = new THREE.WebGLRenderer({{ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true }});
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 200);
camera.position.set(0, 0.15, 7.2);

// Sunlight + space fill
const sunLight = new THREE.DirectionalLight(0xfff5e4, 2.8);
sunLight.position.set(6, 2.5, 4.5);
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0x283a5a, 0.65));

// Starfield
const starGeo = new THREE.BufferGeometry();
const starPos = new Float32Array(900 * 3);
for (let i = 0; i < 900; i++) {{
  starPos[i*3] = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 40;
  starPos[i*3+1] = ((Math.sin(i * 78.233) * 43758.5453) % 1) * 60;
  starPos[i*3+2] = -15 - Math.abs(((Math.sin(i * 45.164) * 43758.5453) % 1) * 35);
}}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({{ color: 0xe2e8f0, size: 0.08, transparent: true, opacity: 0.85 }}));
scene.add(stars);

const TEX = {tex_json};
const loader = new THREE.TextureLoader();

let earthGroup = new THREE.Group();
earthGroup.rotation.z = THREE.MathUtils.degToRad(23.4);
scene.add(earthGroup);

let earthMesh, cloudMesh, moonMesh, ringMesh;

function createRingTexture() {{
  const c = document.createElement('canvas');
  c.width = 512; c.height = 16;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.00, 'rgba(220,235,255,0.00)');
  grad.addColorStop(0.08, 'rgba(210,230,250,0.45)');
  grad.addColorStop(0.22, 'rgba(245,235,215,0.82)');
  grad.addColorStop(0.38, 'rgba(190,220,248,0.65)');
  grad.addColorStop(0.46, 'rgba(120,150,180,0.12)');
  grad.addColorStop(0.52, 'rgba(245,240,225,0.88)');
  grad.addColorStop(0.74, 'rgba(200,225,250,0.72)');
  grad.addColorStop(0.88, 'rgba(180,210,240,0.35)');
  grad.addColorStop(1.00, 'rgba(180,210,240,0.00)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 16);
  const t = new THREE.CanvasTexture(c);
  return t;
}}

window.init3D = async function() {{
  const loadT = (u) => new Promise((res) => loader.load(u, res));
  const [eAtmos, eNorm, eSpec, eCloud, mTex] = await Promise.all([
    loadT(TEX.earth_atmos),
    loadT(TEX.earth_normal),
    loadT(TEX.earth_specular),
    loadT(TEX.earth_clouds),
    loadT(TEX.moon)
  ]);

  const earthMat = new THREE.MeshPhongMaterial({{
    map: eAtmos,
    normalMap: eNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    specularMap: eSpec,
    specular: new THREE.Color(0x3b82f6),
    shininess: 18
  }});
  earthMesh = new THREE.Mesh(new THREE.SphereGeometry(1.42, 64, 64), earthMat);
  earthGroup.add(earthMesh);

  const cloudMat = new THREE.MeshPhongMaterial({{
    map: eCloud,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  }});
  cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(1.445, 64, 64), cloudMat);
  earthGroup.add(cloudMesh);

  // Fresnel atmosphere rim shader
  const atmosMat = new THREE.ShaderMaterial({{
    uniforms: {{}},
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {{
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }}
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {{
        float fresnel = pow(1.0 - max(dot(vNormal, normalize(vViewPos)), 0.0), 3.4);
        gl_FragColor = vec4(0.22, 0.74, 0.98, fresnel * 0.75);
      }}
    `,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false
  }});
  const atmosMesh = new THREE.Mesh(new THREE.SphereGeometry(1.56, 64, 64), atmosMat);
  earthGroup.add(atmosMesh);

  // Saturn-like icy ring geometry around Earth's equator
  const rGeo = new THREE.RingGeometry(1.78, 2.95, 128);
  const pos = rGeo.attributes.position;
  const uv = rGeo.attributes.uv;
  const v3 = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {{
    v3.fromBufferAttribute(pos, i);
    const rad = v3.length();
    const t = (rad - 1.78) / (2.95 - 1.78);
    uv.setXY(i, Math.max(0, Math.min(1, t)), 0.5);
  }}
  ringMesh = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({{
    map: createRingTexture(),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false
  }}));
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.visible = false;
  earthGroup.add(ringMesh);

  moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 48, 48),
    new THREE.MeshStandardMaterial({{ map: mTex, roughness: 0.92 }})
  );
  scene.add(moonMesh);

  // Warm-up WebGL shaders & textures so frame 0 (t=0) is never black
  renderer.render(scene, camera);
  renderer.getContext().finish();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  return true;
}};

const IMGS = {{}};
window.loadSceneImages = async function(map) {{
  await Promise.all(Object.entries(map || {{}}).map(([k, src]) => new Promise((res) => {{
    if (!src) return res();
    const im = new Image();
    im.onload = () => {{ IMGS[k] = im; res(); }};
    im.onerror = () => res();
    im.src = src;
  }})));
  return true;
}};

window.renderCosmosFrame = function(t, st) {{
  const mode = st.mode || 'earth_moon';
  const u = st.u || 0;
  const customImg = st.imgKey ? IMGS[st.imgKey] : null;

  ctx.clearRect(0, 0, W, H);

  if (!customImg) {{
    earthGroup.visible = true;
    moonMesh.visible = (mode === 'earth_moon');
    ringMesh.visible = (mode === 'earth_rings');
    earthGroup.rotation.x = (mode === 'earth_rings') ? 0.34 : 0.0;

    if (mode === 'earth_stop') {{
      // Spin fast at start, then slam to a halt at u >= 0.45!
      const spinPhase = u < 0.45 ? (t * 2.2) : (0.45 * 4.5 * 2.2);
      earthMesh.rotation.y = spinPhase;
      cloudMesh.rotation.y = spinPhase * 1.15;
      camera.position.z = 6.7 - u * 0.4;
    }} else if (mode === 'earth_reverse') {{
      // Hypothetical reverse rotation: the planet keeps spinning, but direction flips.
      const reversePhase = -t * 0.42;
      earthMesh.rotation.y = reversePhase;
      cloudMesh.rotation.y = reversePhase * 1.15;
      earthGroup.rotation.z = Math.sin(u * Math.PI) * 0.08;
      camera.position.z = 7.0 - Math.sin(u * Math.PI) * 0.3;
    }} else if (mode === 'earth_rings') {{
      earthMesh.rotation.y = t * 0.45;
      cloudMesh.rotation.y = t * 0.54;
      ringMesh.rotation.z = t * 0.12;
      camera.position.z = 8.4 - Math.sin(u * Math.PI) * 0.45;
    }} else {{
      earthMesh.rotation.y = t * 0.42;
      cloudMesh.rotation.y = t * 0.50;
      camera.position.z = 7.0 - Math.sin(u * Math.PI) * 0.25;
    }}
    if (moonMesh.visible) {{
      const ang = t * 0.55;
      moonMesh.position.set(Math.cos(ang) * 2.55, Math.sin(ang) * 0.42, Math.sin(ang) * 1.8);
      moonMesh.rotation.y = -ang;
    }}
    renderer.render(scene, camera);
    ctx.drawImage(glCanvas, 0, 0);
  }} else {{
    ctx.fillStyle = '#02040a';
    ctx.fillRect(0, 0, W, H);
    const topY = 360, boxH = 1120;
    ctx.save();
    const z = 1.0 + u * 0.08;
    const base = Math.max(W / customImg.width, boxH / customImg.height);
    const dw = customImg.width * base * z;
    const dh = customImg.height * base * z;
    ctx.beginPath();
    ctx.rect(0, topY, W, boxH);
    ctx.clip();
    ctx.drawImage(customImg, W / 2 - dw / 2, topY + boxH / 2 - dh / 2, dw, dh);
    // Soft top & bottom fade into space background (flush left/right)
    const gTop = ctx.createLinearGradient(0, topY, 0, topY + 90);
    gTop.addColorStop(0, '#02040a');
    gTop.addColorStop(1, 'rgba(2,4,10,0)');
    ctx.fillStyle = gTop;
    ctx.fillRect(0, topY, W, 90);
    const gBot = ctx.createLinearGradient(0, topY + boxH - 110, 0, topY + boxH);
    gBot.addColorStop(0, 'rgba(2,4,10,0)');
    gBot.addColorStop(1, '#02040a');
    ctx.fillStyle = gBot;
    ctx.fillRect(0, topY + boxH - 110, W, 110);
    ctx.restore();
    // Subtle top & bottom horizontal accent lines only (no side borders)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.40)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, topY); ctx.lineTo(W, topY);
    ctx.moveTo(0, topY + boxH); ctx.lineTo(W, topY + boxH);
    ctx.stroke();
  }}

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

  return hudCanvas.toDataURL('image/jpeg', 0.92);
}};
</script>
</body>
</html>"""


def render_thumbnail(cfg, out_thumb):
    l1 = html.escape(str(cfg.get("thumbHook1") or "Điều gì xảy ra nếu"))
    l2 = html.escape(str(cfg.get("thumbHighlight") or "VŨ TRỤ BIẾN ĐỔI").upper())
    l3 = html.escape(str(cfg.get("thumbHook3") or "ngay đêm nay?!"))
    ep_tag = html.escape(str(cfg.get("epTag") or "GIẢ ĐỊNH KHOA HỌC").upper())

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
    .content {{ position: absolute; left: 56px; right: 56px; bottom: 200px; display: flex; flex-direction: column; gap: 14px; }}
    .pill {{ display: inline-flex; align-self: flex-start; padding: 10px 26px; border-radius: 999px; background: rgba(14,165,233,0.16); border: 1.5px solid rgba(56,189,248,0.55); color: #e0f2fe; font-size: 22px; font-weight: 800; letter-spacing: 0.1em; margin-bottom: 6px; }}
    .l1 {{ font-size: 62px; font-weight: 900; color: #fff; line-height: 1.15; text-shadow: 0 4px 20px rgba(0,0,0,0.8); }}
    .l2 {{ font-size: 74px; font-weight: 900; color: #38bdf8; line-height: 1.08; text-shadow: 0 0 34px rgba(56,189,248,0.65); }}
    .l3 {{ font-size: 60px; font-weight: 900; color: #fde047; line-height: 1.18; text-shadow: 0 4px 20px rgba(0,0,0,0.85); }}
    </style></head><body>
    {f'<img class="bg" src="{bg_uri}" />' if bg_uri else ''}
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

    three_js_uri = "file:///" + os.path.join(COSMOS_ASSETS, "three.min.js").replace("\\", "/")
    tex_uris = {
        "earth_atmos": "file:///" + os.path.join(COSMOS_ASSETS, "earth_atmos_2048.jpg").replace("\\", "/"),
        "earth_normal": "file:///" + os.path.join(COSMOS_ASSETS, "earth_normal_2048.jpg").replace("\\", "/"),
        "earth_specular": "file:///" + os.path.join(COSMOS_ASSETS, "earth_specular_2048.jpg").replace("\\", "/"),
        "earth_clouds": "file:///" + os.path.join(COSMOS_ASSETS, "earth_clouds_1024.png").replace("\\", "/"),
        "moon": "file:///" + os.path.join(COSMOS_ASSETS, "moon_1024.jpg").replace("\\", "/"),
    }
    html_path = os.path.join(work_dir, "cosmos_3d.html")
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(build_cosmos_html(three_js_uri, tex_uris))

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
            "idx": idx, "start": cur_t, "end": cur_t + d, "text": line,
            "hudLabel": sc.get("hudLabel", "DỮ LIỆU VŨ TRỤ"),
            "hudValue": sc.get("hudValue", "ĐANG PHÂN TÍCH"),
            "mode": sc.get("visualMode", "earth_moon"), "imgKey": img_key,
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

    sub_ass = os.path.join(work_dir, "subs.ass")
    ass_header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Be Vietnam Pro,48,&H00FFFFFF,&H0038BDF8,&H0002040A,&H96000000,-1,0,0,0,100,100,0,0,1,5,2,2,60,60,240,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = [f"Dialogue: 0,{fmt_ass_time(s['start'])},{fmt_ass_time(s['end'])},Default,,0,0,0,,{s['text']}" for s in timeline]
    with open(sub_ass, "w", encoding="utf-8") as f:
        f.write(ass_header + "\n".join(ev) + "\n")

    fps = 30
    total_frames = int(round(total_dur * fps))
    raw_vid = os.path.join(work_dir, "raw.mp4")
    ff_raw = subprocess.Popen(
        [ffmpeg_exe, "-y", "-f", "image2pipe", "-vcodec", "mjpeg", "-r", str(fps), "-i", "-",
         "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p", raw_vid],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
    )
    with sync_playwright() as p:
        b = p.chromium.launch(
            headless=True,
            args=["--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader", "--allow-file-access-from-files"]
        )
        page = b.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page.goto("file:///" + html_path.replace("\\", "/"), wait_until="load")
        page.evaluate("() => window.init3D()")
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
    shutil.rmtree(work_dir, ignore_errors=True)
    print(json.dumps({"success": True, "duration": round(total_dur, 2), "outputPath": out_mp4, "thumbPath": out_thumb}))


if __name__ == "__main__":
    main()
