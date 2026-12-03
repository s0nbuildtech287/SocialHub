import os
import sys
import json
import argparse
import tempfile
import subprocess

os.environ.setdefault('HF_HUB_DISABLE_SYMLINKS_WARNING', '1')

_TTS_INSTANCE = None


def get_vieneu():
    global _TTS_INSTANCE
    if _TTS_INSTANCE is None:
        from vieneu import Vieneu
        _TTS_INSTANCE = Vieneu(mode='v3turbo', precision='int8')
    return _TTS_INSTANCE


def list_vieneu_voices():
    tts = get_vieneu()
    raw = tts.list_preset_voices()
    voices = []
    for item in raw:
        if isinstance(item, (list, tuple)) and len(item) >= 2:
            label, vid = str(item[0]), str(item[1])
        else:
            label, vid = str(item), str(item)
        voices.append({
            'id': vid,
            'label': label
        })
    return voices


def prepare_ref_audio_wav(ref_audio_path, ffmpeg_exe='ffmpeg'):
    """Convert any uploaded audio (mp3/webm/m4a/wav) into clean 24kHz mono WAV (max 12s) for VieNeu voice cloning."""
    tmp_wav = tempfile.NamedTemporaryFile(suffix='.wav', delete=False)
    tmp_wav.close()
    cmd = [
        ffmpeg_exe, '-y',
        '-i', ref_audio_path,
        '-t', '12',
        '-ac', '1',
        '-ar', '24000',
        tmp_wav.name
    ]
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if res.returncode == 0 and os.path.exists(tmp_wav.name) and os.path.getsize(tmp_wav.name) > 1000:
        return tmp_wav.name, True
    try:
        os.unlink(tmp_wav.name)
    except Exception:
        pass
    return ref_audio_path, False


def synthesize_vieneu(text, out_path, voice='Thiện Minh', ref_audio=None, rate_factor=1.0, ffmpeg_exe='ffmpeg'):
    """Synthesize text using VieNeu-TTS v3 Turbo (preset voice OR instant voice cloning from ref_audio).
    Saves clean MP3 or WAV to out_path depending on extension.
    """
    tts = get_vieneu()
    clean_ref = None
    should_cleanup_ref = False

    try:
        if ref_audio and os.path.exists(ref_audio):
            clean_ref, should_cleanup_ref = prepare_ref_audio_wav(ref_audio, ffmpeg_exe=ffmpeg_exe)
            audio = tts.infer(text, ref_audio=clean_ref, denoise=True)
        else:
            preset_name = str(voice or 'Thiện Minh').replace('vieneu:', '').strip()
            audio = tts.infer(text, voice=preset_name)

        tmp_raw = tempfile.NamedTemporaryFile(suffix='.wav', delete=False)
        tmp_raw.close()
        try:
            tts.save(audio, tmp_raw.name)
            ext = os.path.splitext(out_path)[1].lower()
            af_parts = []
            if abs(float(rate_factor) - 1.0) > 0.01:
                clamped = max(0.75, min(1.35, float(rate_factor)))
                af_parts.append(f'atempo={clamped:.3f}')

            cmd = [ffmpeg_exe, '-y', '-i', tmp_raw.name]
            if af_parts:
                cmd.extend(['-af', ','.join(af_parts)])
            if ext == '.mp3':
                cmd.extend(['-c:a', 'libmp3lame', '-b:a', '192k', '-ar', '44100', '-ac', '2', out_path])
            else:
                cmd.extend(['-ar', '44100', '-ac', '2', out_path])
            subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return os.path.exists(out_path) and os.path.getsize(out_path) > 300
        finally:
            try:
                os.unlink(tmp_raw.name)
            except Exception:
                pass
    finally:
        if should_cleanup_ref and clean_ref and os.path.exists(clean_ref):
            try:
                os.unlink(clean_ref)
            except Exception:
                pass


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--list-voices', action='store_true')
    parser.add_argument('--preview', action='store_true')
    parser.add_argument('--voice', default='Thiện Minh')
    parser.add_argument('--ref-audio', default=None)
    parser.add_argument('--text', default='Xin chào, chào mừng bạn đến với kênh Ngó Quanh Thế Giới.')
    parser.add_argument('--out', default='')
    parser.add_argument('--ffmpeg', default='ffmpeg')
    args = parser.parse_args()

    if args.list_voices:
        voices = list_vieneu_voices()
        print(json.dumps({'success': True, 'voices': voices}, ensure_ascii=False))
    elif args.preview:
        if not args.out:
            print(json.dumps({'success': False, 'error': 'Missing --out path'}))
            sys.exit(1)
        ok = synthesize_vieneu(
            args.text,
            args.out,
            voice=args.voice,
            ref_audio=args.ref_audio,
            ffmpeg_exe=args.ffmpeg
        )
        print(json.dumps({'success': bool(ok), 'out': args.out}, ensure_ascii=False))
