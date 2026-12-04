import sys
import os
import json
import re
import math
import time
import shutil
import asyncio
import argparse
import subprocess
import urllib.request

try:
    import edge_tts
except ImportError:
    edge_tts = None


def probe_media_info(file_path, ffmpeg_exe='ffmpeg'):
    """Return (duration_sec, width, height, has_audio) by parsing ffmpeg -i output."""
    cmd = [ffmpeg_exe, '-i', file_path]
    res = subprocess.run(cmd, stderr=subprocess.PIPE, stdout=subprocess.PIPE, text=True, errors='ignore')
    err = res.stderr or ''

    dur = 10.0
    m_dur = re.search(r'Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)', err)
    if m_dur:
        dur = float(m_dur.group(1)) * 3600 + float(m_dur.group(2)) * 60 + float(m_dur.group(3))

    w, h = 1080, 1920
    # Match video stream dimensions e.g. "720x1280" or "1920x1080"
    for line in err.splitlines():
        if 'Video:' in line:
            m_wh = re.search(r'(\d{3,5})x(\d{3,5})', line)
            if m_wh:
                w, h = int(m_wh.group(1)), int(m_wh.group(2))
                break

    has_audio = 'Audio:' in err
    return max(0.5, dur), w, h, has_audio


async def generate_edge_tts(text, voice, out_path, rate='+5%'):
    """Synthesize Edge-TTS audio AND capture exact SentenceBoundary timestamps."""
    if edge_tts is None:
        raise RuntimeError('edge-tts chua duoc cai dat trong Python.')

    max_attempts = 6
    last_err = None
    for attempt in range(max_attempts):
        try:
            comm = edge_tts.Communicate(text, voice, rate=rate)
            boundaries = []
            audio_chunks = []
            async for chunk in comm.stream():
                ctype = chunk.get('type')
                if ctype == 'audio':
                    audio_chunks.append(chunk['data'])
                elif ctype in ('SentenceBoundary', 'WordBoundary'):
                    off_sec = float(chunk.get('offset', 0)) / 1e7
                    dur_sec = float(chunk.get('duration', 0)) / 1e7
                    txt = str(chunk.get('text', '')).strip()
                    if txt and dur_sec > 0:
                        boundaries.append((off_sec, dur_sec, txt))
            if audio_chunks:
                with open(out_path, 'wb') as f:
                    for b in audio_chunks:
                        f.write(b)
                if os.path.exists(out_path) and os.path.getsize(out_path) > 300:
                    return boundaries
        except Exception as e:
            last_err = e
            if attempt < max_attempts - 1:
                await asyncio.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f'Khong the tao giong AI ({voice}): {last_err}')


def split_script_to_cues(script_text, max_words=6):
    """Split Vietnamese/English narration cleanly into short 4-6 word subtitle lines."""
    text = re.sub(r'\s+', ' ', str(script_text or '')).strip()
    if not text:
        return []
    # Split first by natural punctuation pauses
    clauses = [c.strip() for c in re.split(r'(?<=[.,!?;:…])\s+', text) if c.strip()]
    cues = []
    for clause in clauses:
        words = clause.split()
        if len(words) <= max_words:
            cues.append(clause)
        else:
            idx = 0
            while idx < len(words):
                rem = len(words) - idx
                if rem <= max_words:
                    chunk = words[idx:]
                    idx = len(words)
                elif rem <= max_words + 2:
                    # Balance last two chunks so no lonely 1-word orphan line
                    split_at = math.ceil(rem / 2)
                    chunk = words[idx:idx + split_at]
                    idx += split_at
                else:
                    chunk = words[idx:idx + max_words]
                    idx += max_words
                cues.append(' '.join(chunk))
    return [c.strip() for c in cues if c.strip()]


def fmt_ass_time(seconds):
    sec = max(0.0, float(seconds))
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f'{h}:{m:02d}:{s:05.2f}'


def build_ass_subtitles(
    cues,
    total_voice_dur,
    out_ass_path,
    position='center',
    font_size=62,
    sentence_boundaries=None,
    caption_style='white_bold',
    brand_watermark=''
):
    """Generate clean Hung Tich Cuc / Storytelling Shorts captions + subtle watermark in ASS format.
    Supports:
      - 'white_bold': Crisp white bold text with clean medium black border (Hung Tich Cuc signature)
      - 'yellow_bold': Vivid gold bold text with thick black outline
      - 'boxed_dark': Crisp white bold text on semi-opaque dark box
    """
    alignment = 2
    margin_v = 640 if position == 'center' else 430

    # BGR hex colors in ASS (&HAABBGGRR)
    if caption_style == 'boxed_dark':
        style_line = (
            f'Style: Default,Segoe UI,{font_size},&H00FFFFFF,&H0000FFFF,'
            f'&H55000000,&H66000000,-1,0,0,0,100,100,0,0,3,12,0,{alignment},75,75,{margin_v},1'
        )
    elif caption_style == 'yellow_bold':
        style_line = (
            f'Style: Default,Segoe UI,{font_size},&H0018D9FF,&H00FFFFFF,'
            f'&H00000000,&HA0000000,-1,0,0,0,100,100,0.3,0,1,7,3,{alignment},75,75,{margin_v},1'
        )
    else:
        # Default 'white_bold': Hung Tich Cuc crisp white bold with sleek black outline + subtle shadow
        style_line = (
            f'Style: Default,Segoe UI,{font_size},&H00FFFFFF,&H0018D9FF,'
            f'&H00000000,&H88000000,-1,0,0,0,100,100,0.2,0,1,5,2,{alignment},75,75,{margin_v},1'
        )

    watermark_style = (
        'Style: Watermark,Segoe UI,30,&H70FFFFFF,&H00FFFFFF,&H90000000,&H00000000,'
        '-1,0,0,0,100,100,0.8,0,1,2,1,9,42,42,48,1'
    )

    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
{style_line}
{watermark_style}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    timed_events = []

    if sentence_boundaries:
        # Exact millisecond sentence-anchored subtitle splitting (100% verbatim match with voice!)
        for s_start, s_dur, s_text in sentence_boundaries:
            sub_chunks = split_script_to_cues(s_text, max_words=4)
            if not sub_chunks:
                continue
            weights = [max(3, len(c)) for c in sub_chunks]
            total_w = sum(weights)
            cur = s_start
            for idx, (chunk, w) in enumerate(zip(sub_chunks, weights)):
                seg = s_dur * (w / total_w)
                end = (cur + seg) if idx < len(sub_chunks) - 1 else (s_start + s_dur)
                timed_events.append((cur, end, chunk))
                cur = end
    else:
        clean_cues = [str(c).replace('\r', ' ').replace('\n', ' ').strip() for c in cues if str(c).strip()]
        if clean_cues:
            weights = [max(4, len(c)) for c in clean_cues]
            total_w = sum(weights)
            start_pad = 0.08
            usable_dur = max(1.0, total_voice_dur - start_pad - 0.05)
            cur = start_pad
            for idx, (cue, w) in enumerate(zip(clean_cues, weights)):
                seg_dur = usable_dur * (w / total_w)
                nxt = cur + seg_dur if idx < len(clean_cues) - 1 else total_voice_dur
                timed_events.append((cur, nxt, cue))
                cur = nxt

    lines = []
    wm = str(brand_watermark or '').strip()
    if wm:
        safe_wm = wm.replace('\\', '\\\\').replace('{', '\\{').replace('}', '\\}')
        lines.append(f'Dialogue: 1,0:00:00.00,{fmt_ass_time(max(3.5, total_voice_dur + 1.0))},Watermark,,0,0,0,,{safe_wm}')

    for st, en, txt in timed_events:
        safe_txt = txt.replace('\\', '\\\\').replace('{', '\\{').replace('}', '\\}')
        lines.append(f'Dialogue: 0,{fmt_ass_time(st)},{fmt_ass_time(en)},Default,,0,0,0,,{safe_txt}')

    with open(out_ass_path, 'w', encoding='utf-8') as f:
        f.write(header + '\n'.join(lines) + ('\n' if lines else ''))
    return len(timed_events)


def render_reup_shorts(config):
    ffmpeg_exe = config.get('ffmpegPath', 'ffmpeg')
    video_path = config.get('videoPath')
    video_url = config.get('videoUrl')
    output_path = config['outputPath']

    voice_mode = config.get('voiceMode', 'ai_voice')  # 'ai_voice' | 'vieneu' | 'vieneu_clone' | 'recorded_audio'
    voice_name = config.get('voiceName', 'vi-VN-NamMinhNeural')
    voice_rate = config.get('voiceRate', '+10%')
    recorded_audio_path = config.get('recordedAudioPath')
    ref_audio_path = config.get('refAudioPath')

    full_script = str(config.get('fullScript', '')).strip()
    subtitle_cues = config.get('subtitleCues') or []
    show_subtitles = bool(config.get('showSubtitles', True))
    subtitle_position = config.get('subtitlePosition', 'center')  # 'center' | 'bottom'
    subtitle_font_size = int(config.get('subtitleFontSize', 62))
    caption_style = str(config.get('captionStyle', 'white_bold'))

    blur_top_pct = max(0, min(30, int(config.get('blurTopPct', 0))))
    blur_bottom_pct = max(0, min(30, int(config.get('blurBottomPct', 0))))
    # Optional localized frosted blur patches at exact Y% (for floating text inside video like Hung Tich Cuc)
    spot_blurs = config.get('spotBlurs') or []  # list of { "yPct": 68, "hPct": 12 }
    mask_bar_style = str(config.get('maskBarStyle', 'blur'))  # 'blur' (frosted transparent) | 'dark_bar'
    color_mask = str(config.get('colorMask', 'amber_channel'))    # 'amber_channel' | 'teal_cinematic' | 'dark_film' | 'none'
    brand_watermark = str(config.get('brandWatermark', '')).strip()
    video_speed = max(1.0, min(1.15, float(config.get('videoSpeed', 1.03))))

    flip_horizontal = bool(config.get('flipHorizontal', False))
    zoom_percent = max(100, min(120, int(config.get('zoomPercent', 100))))
    original_audio_vol = max(0.0, min(1.0, float(config.get('originalAudioVolume', 0.0))))

    bgm_preset = config.get('bgmPreset', 'upbeat_shorts') or 'upbeat_shorts'
    custom_bgm_path = config.get('customBgmPath')
    bgm_volume = max(0.0, min(0.6, float(config.get('bgmVolume', 0.22))))

    temp_dir = os.path.join(os.path.dirname(output_path), f'temp_reup_{int(time.time() * 1000)}_{os.getpid()}')
    os.makedirs(temp_dir, exist_ok=True)

    try:
        # 1. Resolve source video (local path or download remote URL)
        src_video = video_path
        if (not src_video or not os.path.exists(src_video)) and video_url:
            src_video = os.path.join(temp_dir, 'downloaded_source.mp4')
            req = urllib.request.Request(video_url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=45) as resp, open(src_video, 'wb') as out_f:
                shutil.copyfileobj(resp, out_f)

        if not src_video or not os.path.exists(src_video):
            raise ValueError('Khong tim thay file video nguon.')

        src_dur, src_w, src_h, src_has_audio = probe_media_info(src_video, ffmpeg_exe)

        # 2. Prepare voiceover audio track
        voice_wav = os.path.join(temp_dir, 'voice_norm.mp3')
        sentence_boundaries = None
        if voice_mode == 'recorded_audio' and recorded_audio_path and os.path.exists(recorded_audio_path):
            # Normalize recorded mic audio (webm/wav/mp3) for crisp broadcast clarity
            cmd_norm = [
                ffmpeg_exe, '-y', '-i', recorded_audio_path,
                '-af', 'highpass=f=80,acompressor=threshold=-18dB:ratio=3:attack=5:release=60,volume=1.35',
                '-c:a', 'libmp3lame', '-b:a', '192k', '-ar', '44100', '-ac', '2',
                voice_wav
            ]
            subprocess.run(cmd_norm, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        elif voice_mode in ('vieneu', 'vieneu_clone') or str(voice_name).startswith('vieneu:'):
            if not full_script:
                raise ValueError('Vui long nhap loi thuyet minh cho VieNeu-TTS.')
            if voice_mode == 'vieneu_clone' and (not ref_audio_path or not os.path.exists(ref_audio_path)):
                raise ValueError('Vui long tai len hoac ghi am file giong mau 3-10 giay de clone.')

            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
            from vieneu_helper import synthesize_vieneu

            # Parse voice_rate e.g. '+5%' -> 1.05
            rate_factor = 1.0
            m_rate = re.match(r'^([+-]?\d+)%$', str(voice_rate).strip())
            if m_rate:
                rate_factor = max(0.8, min(1.3, 1.0 + int(m_rate.group(1)) / 100.0))

            # Synthesize sentence-by-sentence so we get EXACT millisecond boundaries for zero-drift subtitles
            raw_sentences = [s.strip() for s in re.split(r'(?<=[.!?…])\s+', re.sub(r'\s+', ' ', full_script).strip()) if s.strip()]
            if not raw_sentences:
                raw_sentences = [full_script]

            gap_sec = 0.14
            gap_clip = os.path.join(temp_dir, 'vn_gap.mp3')
            subprocess.run(
                [ffmpeg_exe, '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', str(gap_sec), '-c:a', 'libmp3lame', '-b:a', '192k', gap_clip],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
            )

            concat_files = []
            sentence_boundaries = []
            cursor_sec = 0.0
            for idx, sent in enumerate(raw_sentences):
                sent_mp3 = os.path.join(temp_dir, f'vn_sent_{idx:02d}.mp3')
                ok = synthesize_vieneu(
                    sent,
                    sent_mp3,
                    voice=voice_name,
                    ref_audio=ref_audio_path if voice_mode == 'vieneu_clone' else None,
                    rate_factor=rate_factor,
                    ffmpeg_exe=ffmpeg_exe
                )
                if not ok:
                    raise RuntimeError(f'VieNeu-TTS khong tao duoc am thanh cho cau {idx + 1}.')
                s_dur, _, _, _ = probe_media_info(sent_mp3, ffmpeg_exe)
                sentence_boundaries.append((cursor_sec, s_dur, sent))
                concat_files.append(sent_mp3)
                cursor_sec += s_dur
                if idx < len(raw_sentences) - 1:
                    concat_files.append(gap_clip)
                    cursor_sec += gap_sec

            list_txt = os.path.join(temp_dir, 'vn_concat.txt')
            with open(list_txt, 'w', encoding='utf-8') as lf:
                for cf in concat_files:
                    lf.write(f"file '{os.path.basename(cf)}'\n")
            subprocess.run(
                [ffmpeg_exe, '-y', '-f', 'concat', '-safe', '0', '-i', 'vn_concat.txt', '-c:a', 'libmp3lame', '-b:a', '192k', '-ar', '44100', '-ac', '2', voice_wav],
                cwd=temp_dir, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
            )
        else:
            if not full_script:
                raise ValueError('Vui long nhap loi thuyet minh hoac thu am giong that.')
            raw_tts = os.path.join(temp_dir, 'voice_raw.mp3')
            sentence_boundaries = asyncio.run(generate_edge_tts(full_script, voice_name, raw_tts, rate=voice_rate))
            cmd_std = [
                ffmpeg_exe, '-y', '-i', raw_tts,
                '-c:a', 'libmp3lame', '-b:a', '192k', '-ar', '44100', '-ac', '2',
                voice_wav
            ]
            subprocess.run(cmd_std, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        voice_dur, _, _, _ = probe_media_info(voice_wav, ffmpeg_exe)
        target_dur = max(3.5, voice_dur + 0.45)

        # 3. Build subtitle cues & ASS file
        if isinstance(subtitle_cues, str):
            subtitle_cues = [l.strip() for l in subtitle_cues.splitlines() if l.strip()]
        if not subtitle_cues and full_script:
            subtitle_cues = split_script_to_cues(full_script, max_words=6)

        ass_name = 'subs.ass'
        ass_path = os.path.join(temp_dir, ass_name)
        rendered_sub_count = 0
        if (show_subtitles and (sentence_boundaries or subtitle_cues)) or brand_watermark:
            use_exact_boundaries = sentence_boundaries if (voice_mode in ('ai_voice', 'vieneu', 'vieneu_clone') and sentence_boundaries) else None
            cues_to_render = subtitle_cues if show_subtitles else []
            rendered_sub_count = build_ass_subtitles(
                cues_to_render,
                voice_dur,
                ass_path,
                position=subtitle_position,
                font_size=subtitle_font_size,
                sentence_boundaries=use_exact_boundaries if show_subtitles else None,
                caption_style=caption_style,
                brand_watermark=brand_watermark
            )
            has_ass_overlay = True
        else:
            show_subtitles = False
            has_ass_overlay = False

        # 4. Resolve optional BGM file (custom uploaded MP3 or preset)
        bgm_file = None
        if custom_bgm_path and os.path.exists(custom_bgm_path):
            bgm_file = custom_bgm_path
        elif bgm_preset and bgm_preset != 'none':
            assets_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../assets/bgm'))
            cand = os.path.join(assets_dir, f'{bgm_preset}.mp3')
            if os.path.exists(cand):
                bgm_file = cand

        # 5. Assemble FFmpeg filter_complex for 1080x1920 vertical Shorts
        TW, TH = 1080, 1920
        v_filters = []

        # Base orientation framing
        is_portrait = src_h > src_w
        if is_portrait:
            # Fill 1080x1920 cleanly with optional subtle zoom
            zoom_w = int(TW * zoom_percent / 100)
            zoom_h = int(TH * zoom_percent / 100)
            v_filters.append(
                f'[0:v]scale={zoom_w}:{zoom_h}:force_original_aspect_ratio=increase,'
                f'crop={TW}:{TH},setsar=1[vbase]'
            )
        else:
            # Blurred zoomed background + crisp centered foreground (classic Shorts look for landscape clips)
            fg_w = int(TW * zoom_percent / 100)
            v_filters.append(
                f'[0:v]split=2[bgsrc][fgsrc];'
                f'[bgsrc]scale={TW}:{TH}:force_original_aspect_ratio=increase,crop={TW}:{TH},gblur=sigma=28,eq=brightness=-0.15[bg];'
                f'[fgsrc]scale={fg_w}:-2:flags=lanczos,crop=min(iw\\,{TW}):min(ih\\,{TH})[fg];'
                f'[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1[vbase]'
            )

        cur_v = 'vbase'

        # Subtle anti-duplicate frame speed shift (e.g. 1.03x)
        if video_speed > 1.005:
            v_filters.append(f'[{cur_v}]setpts=PTS/{video_speed:.3f}[vspd]')
            cur_v = 'vspd'

        if flip_horizontal:
            v_filters.append(f'[{cur_v}]hflip[vflip]')
            cur_v = 'vflip'

        # Channel Color Mask (signature look + fingerprint transform, subtle enough to keep footage natural)
        color_mask_filters = {
            'amber_channel': 'eq=contrast=1.05:saturation=1.08,colorbalance=rs=0.05:gs=0.02:bs=-0.04:rh=0.03:bh=-0.03,vignette=PI/6',
            'teal_cinematic': 'eq=contrast=1.06:saturation=1.06,colorbalance=rs=-0.04:gs=0.02:bs=0.06:rh=-0.02:bh=0.04,vignette=PI/6',
            'dark_film': 'eq=contrast=1.08:brightness=-0.03:saturation=0.95,vignette=PI/5'
        }
        if color_mask in color_mask_filters:
            v_filters.append(f'[{cur_v}]{color_mask_filters[color_mask]}[vgrade]')
            cur_v = 'vgrade'

        def apply_blur_box(tag_in, x_px, y_px, w_px, h_px, idx_key, start_sec=None, end_sec=None):
            if w_px <= 0 or h_px <= 0:
                return tag_in
            # Keep even dimensions >= 32px inside frame bounds so yuv420p crop/boxblur never fails
            x_px = max(0, min(TW - 32, (int(x_px) // 2) * 2))
            y_px = max(0, min(TH - 32, (int(y_px) // 2) * 2))
            w_px = max(32, min(TW - x_px, (int(w_px) // 2) * 2))
            h_px = max(32, min(TH - y_px, (int(h_px) // 2) * 2))

            enable_clause = ''
            has_start = start_sec not in (None, '')
            has_end = end_sec not in (None, '')
            if has_start or has_end:
                s_val = max(0.0, float(start_sec)) if has_start else 0.0
                e_val = float(end_sec) if (has_end and float(end_sec) > s_val) else 9999.0
                enable_clause = f":enable='between(t,{s_val:.2f},{e_val:.2f})'"

            tag_out = f'vmask_{idx_key}'
            if mask_bar_style == 'dark_bar':
                v_filters.append(
                    f'[{tag_in}]drawbox=x={x_px}:y={y_px}:w={w_px}:h={h_px}:color=0x0D1117@0.92:t=fill{enable_clause}[{tag_out}]'
                )
            else:
                b_tag = f'vb_{idx_key}'
                m_tag = f'vm_{idx_key}'
                s_tag = f'vs_{idx_key}'
                # Adaptive boxblur radius respects yuv420p chroma plane limits even on small boxes
                blur_r = max(2, min(26, (min(w_px, h_px) // 4) - 1))
                v_filters.append(
                    f'[{tag_in}]split=2[{m_tag}][{s_tag}];'
                    f'[{s_tag}]crop={w_px}:{h_px}:{x_px}:{y_px},boxblur={blur_r}:3[{b_tag}];'
                    f'[{m_tag}][{b_tag}]overlay={x_px}:{y_px}{enable_clause}[{tag_out}]'
                )
            return tag_out

        if blur_top_pct > 0:
            cur_v = apply_blur_box(cur_v, 0, 0, TW, int(TH * blur_top_pct / 100), 'top')
        if blur_bottom_pct > 0:
            bh_b = max(36, int(TH * blur_bottom_pct / 100))
            cur_v = apply_blur_box(cur_v, 0, TH - bh_b, TW, bh_b, 'bot')
        for s_idx, sb in enumerate(spot_blurs):
            try:
                x_pct = max(0.0, min(95.0, float(sb.get('xPct', 0))))
                y_pct = max(0.0, min(95.0, float(sb.get('yPct', 0))))
                w_pct = max(4.0, min(100.0 - x_pct, float(sb.get('wPct', 100))))
                h_pct = max(3.0, min(60.0, float(sb.get('hPct', 0))))
                if h_pct > 0:
                    cur_v = apply_blur_box(
                        cur_v,
                        int(TW * x_pct / 100),
                        int(TH * y_pct / 100),
                        int(TW * w_pct / 100),
                        int(TH * h_pct / 100),
                        f'sp{s_idx}',
                        start_sec=sb.get('startSec'),
                        end_sec=sb.get('endSec')
                    )
            except Exception:
                pass

        # Burn ASS subtitles & channel watermark (relative path inside cwd=temp_dir avoids Windows colon escaping!)
        if has_ass_overlay:
            v_filters.append(f'[{cur_v}]ass={ass_name}[vout]')
            cur_v = 'vout'
        else:
            v_filters.append(f'[{cur_v}]null[vout]')
            cur_v = 'vout'

        # Audio inputs & mixing
        cmd = [ffmpeg_exe, '-y']
        effective_src_dur = src_dur / video_speed if video_speed > 1.0 else src_dur
        if effective_src_dur < target_dur:
            cmd.extend(['-stream_loop', '-1'])
        cmd.extend(['-i', os.path.abspath(src_video)])        # input 0: source video
        cmd.extend(['-i', os.path.abspath(voice_wav)])        # input 1: narration voice

        audio_mix_inputs = []
        a_filters = []

        # Voiceover track (input 1) — boost slightly so narration punches cleanly above BGM
        a_filters.append('[1:a]acompressor=threshold=-16dB:ratio=2.5:attack=5:release=60,volume=1.18[avoice]')
        audio_mix_inputs.append('[avoice]')

        # Optional original clip audio (if requested > 0 and source has audio)
        if original_audio_vol > 0.01 and src_has_audio:
            a_filters.append(f'[0:a]volume={original_audio_vol:.2f}[aorig]')
            audio_mix_inputs.append('[aorig]')

        # Optional BGM track (input 2)
        if bgm_file:
            cmd.extend(['-stream_loop', '-1', '-i', os.path.abspath(bgm_file)])
            fade_st = max(0.5, target_dur - 2.2)
            # Compensate for amix's 1/N attenuation so user-chosen bgm_volume sounds true & energetic
            a_filters.append(f'[2:a]volume={bgm_volume * 1.45:.2f},afade=t=out:st={fade_st:.2f}:d=2.2[abgm]')
            audio_mix_inputs.append('[abgm]')

        if len(audio_mix_inputs) > 1:
            n_in = len(audio_mix_inputs)
            # amix averages inputs by 1/N; multiplying back by N keeps exact branch levels, alimiter guards peaks
            a_filters.append(
                f"{''.join(audio_mix_inputs)}amix=inputs={n_in}:duration=first,volume={float(n_in):.2f},alimiter=limit=0.92[aout]"
            )
        else:
            a_filters.append('[avoice]alimiter=limit=0.92[aout]')

        full_filter = ';'.join(v_filters + a_filters)

        cmd.extend([
            '-filter_complex', full_filter,
            '-map', '[vout]',
            '-map', '[aout]',
            '-t', f'{target_dur:.2f}',
            '-r', '30',
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-crf', '22',
            '-pix_fmt', 'yuv420p',
            '-c:a', 'aac',
            '-b:a', '192k',
            '-movflags', '+faststart',
            os.path.abspath(output_path)
        ])

        render_res = subprocess.run(cmd, cwd=temp_dir, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, errors='ignore')
        if render_res.returncode != 0 or not os.path.exists(output_path):
            raise RuntimeError(f'FFmpeg render failed: {(render_res.stderr or "")[-600:]}')

        # 6. Export clean thumbnail JPEG from rendered video (around 1.5s)
        thumb_path = os.path.splitext(output_path)[0] + '_thumb.jpg'
        thumb_ts = min(1.5, max(0.2, target_dur * 0.25))
        subprocess.run(
            [
                ffmpeg_exe, '-y', '-ss', f'{thumb_ts:.2f}', '-i', os.path.abspath(output_path),
                '-frames:v', '1', '-q:v', '2', os.path.abspath(thumb_path)
            ],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False
        )

        print(json.dumps({
            'success': True,
            'totalDuration': round(target_dur, 2),
            'voiceDuration': round(voice_dur, 2),
            'sourceDuration': round(src_dur, 2),
            'subtitlesCount': rendered_sub_count if show_subtitles else 0,
            'hasThumb': os.path.exists(thumb_path)
        }))
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--config', required=True)
    args = parser.parse_args()
    with open(args.config, 'r', encoding='utf-8') as f:
        cfg = json.load(f)
    render_reup_shorts(cfg)
