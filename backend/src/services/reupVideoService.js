import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ffmpegBinary = path.join(__dirname, '../../bin/ffmpeg.exe');
const ffmpegPath = fs.existsSync(ffmpegBinary) ? ffmpegBinary : 'ffmpeg';
const uploadsDir = path.join(__dirname, '../../uploads');
const previewsDir = path.join(uploadsDir, 'voice_previews');
const pythonScript = path.join(__dirname, 'reup_engine.py');
const editorialHelperScript = path.join(__dirname, 'reup_editorial_helper.py');
const vieneuHelperScript = path.join(__dirname, 'vieneu_helper.py');
const nqAvatarPath = path.join(__dirname, '../../../ngoquanhthegioi/logo/avatar_ngo_quanh_the_gioi.png');

if (!fs.existsSync(previewsDir)) {
  fs.mkdirSync(previewsDir, { recursive: true });
}

export const VIENEU_PRESET_VOICES = [
  { id: 'Hải Đăng', label: '⭐ Hải Đăng — Nam · Bắc · Tự nhiên (Mặc định)' },
  { id: 'Thiện Minh', label: '⭐ Thiện Minh — Nam · Bắc · Kể chuyện' },
  { id: 'Adam bựa', label: '⭐ Adam bựa — Nam · Bắc · Tự nhiên giải trí' },
  { id: 'Thiền Tâm Đức', label: '⭐ Thiền Tâm Đức — Nam · Bắc · Trầm ấm kể chuyện' },
  { id: 'Trúc Ly', label: '⭐ Trúc Ly — Nữ · Bắc · Tự nhiên' },
  { id: 'Mai Anh', label: '⭐ Mai Anh — Nữ · Bắc · Tin tức' },
  { id: 'Thùy Dung', label: '⭐ Thùy Dung — Nữ · Nam · Tin tức' },
  { id: 'Ngọc Huyền', label: '⭐ Ngọc Huyền — Nữ · Bắc · Tự nhiên' },
  { id: 'Quang Sơn', label: '⭐ Quang Sơn — Nam · Trung · Tự nhiên' },
  { id: 'Ngọc Trân', label: '⭐ Ngọc Trân — Nữ · Trung · Tự nhiên' },
  { id: 'Thái Sơn', label: 'Thái Sơn — Nam · Nam · Kể chuyện' },
  { id: 'Thanh Bình', label: 'Thanh Bình — Nam · Bắc · Kể chuyện' },
  { id: 'Minh Đức', label: 'Minh Đức — Nam · Bắc · Tin tức' },
  { id: 'Phạm Tuyên', label: 'Phạm Tuyên — Nam · Bắc · Tự nhiên' },
  { id: 'Xuân Vĩnh', label: 'Xuân Vĩnh — Nam · Bắc · Tự nhiên' },
  { id: 'Quốc Tuấn', label: 'Quốc Tuấn — Nam · Bắc · Tự nhiên' },
  { id: 'Adam', label: 'Adam — Nam · Nam · Tự nhiên' },
  { id: 'Minh Triết', label: 'Minh Triết — Nam · Nam · Tin tức' },
  { id: 'Đức Trí', label: 'Đức Trí — Nam · Nam · Đọc truyện' },
  { id: 'Ngọc Linh', label: 'Ngọc Linh — Nữ · Bắc · Kể chuyện' },
  { id: 'Quỳnh Anh', label: 'Quỳnh Anh — Nữ · Bắc · Đọc truyện' },
  { id: 'Đoan Trang', label: 'Đoan Trang — Nữ · Bắc · Tự nhiên' },
  { id: 'Thục Đoan', label: 'Thục Đoan — Nữ · Nam · Kể chuyện' },
  { id: 'Mỹ Duyên', label: 'Mỹ Duyên — Nữ · Nam · Đọc truyện' },
  { id: 'Kim Thanh', label: 'Kim Thanh — Nữ · Nam · Đọc truyện' }
];

export function previewVieneuVoice({ voice = 'Thiện Minh', text = 'Xin chào, chào mừng bạn đến với kênh Ngó Quanh Thế Giới.' } = {}) {
  return new Promise((resolve, reject) => {
    const cleanVoice = String(voice || 'Thiện Minh').replace(/^vieneu:/, '').trim();
    const safeSlug = Buffer.from(cleanVoice).toString('hex').slice(0, 24);
    const filename = `vieneu_preview_${safeSlug}.mp3`;
    const outPath = path.join(previewsDir, filename);

    // Return cached preview instantly if using default text
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 1000 && text.includes('Ngó Quanh Thế Giới')) {
      return resolve({
        success: true,
        cached: true,
        voice: cleanVoice,
        audioUrl: `/uploads/voice_previews/${filename}`
      });
    }

    const py = spawn(
      'python',
      [
        vieneuHelperScript,
        '--preview',
        '--voice', cleanVoice,
        '--text', text,
        '--out', outPath,
        '--ffmpeg', ffmpegPath
      ],
      { windowsHide: true }
    );

    let stderr = '';
    py.stderr.on('data', (d) => { stderr += d.toString(); });
    py.on('close', (code) => {
      if (code !== 0 || !fs.existsSync(outPath)) {
        return reject(new Error(stderr || 'Không thể tạo bản nghe thử VieNeu.'));
      }
      resolve({
        success: true,
        cached: false,
        voice: cleanVoice,
        audioUrl: `/uploads/voice_previews/${filename}?t=${Date.now()}`
      });
    });
    py.on('error', (err) => reject(err));
  });
}

export function renderReupShortsVideo(options = {}) {
  return new Promise((resolve, reject) => {
    const {
      videoPath = null,
      videoUrl = null,
      voiceMode = 'ai_voice',
      voiceName = 'vi-VN-NamMinhNeural',
      voiceRate = '+10%',
      recordedAudioPath = null,
      refAudioPath = null,
      fullScript = '',
      subtitleCues = [],
      showSubtitles = true,
      subtitlePosition = 'center',
      subtitleFontSize = 62,
      captionStyle = 'white_bold',
      blurTopPct = 0,
      blurBottomPct = 0,
      spotBlurs = [],
      maskBarStyle = 'blur',
      colorMask = 'amber_channel',
      brandWatermark = '@NgoQuanhTheGioi',
      videoSpeed = 1.03,
      flipHorizontal = false,
      zoomPercent = 104,
      originalAudioVolume = 0,
      bgmPreset = 'upbeat_shorts',
      customBgmPath = null,
      bgmVolume = 0.22,
      editorialCards = true,
      editorialLocation = 'KHÁM PHÁ THẾ GIỚI',
      editorialFactQuote = '',
      editorialHookLine1 = 'Sự thật thú vị:',
      editorialHookHighlight = 'CHUYỆN LẠ QUANH TA',
      editorialHookLine3 = 'khiến ai xem cũng bất ngờ!'
    } = options;

    if (!videoPath && !videoUrl) {
      return reject(new Error('Vui lòng chọn file video MP4 hoặc cung cấp link video nguồn.'));
    }

    const outputName = `reup_shorts_${Date.now()}.mp4`;
    const outputPath = path.join(uploadsDir, outputName);

    const config = {
      ffmpegPath,
      videoPath: videoPath && fs.existsSync(videoPath) ? videoPath : null,
      videoUrl: videoUrl || null,
      outputPath,
      voiceMode,
      voiceName,
      voiceRate,
      recordedAudioPath: recordedAudioPath && fs.existsSync(recordedAudioPath) ? recordedAudioPath : null,
      refAudioPath: refAudioPath && fs.existsSync(refAudioPath) ? refAudioPath : null,
      fullScript,
      subtitleCues,
      showSubtitles: showSubtitles !== false && showSubtitles !== 'false',
      subtitlePosition,
      subtitleFontSize: parseInt(subtitleFontSize, 10) || 62,
      captionStyle: captionStyle || 'white_bold',
      blurTopPct: Number.isFinite(parseInt(blurTopPct, 10)) ? parseInt(blurTopPct, 10) : 0,
      blurBottomPct: Number.isFinite(parseInt(blurBottomPct, 10)) ? parseInt(blurBottomPct, 10) : 0,
      spotBlurs: Array.isArray(spotBlurs) ? spotBlurs : [],
      maskBarStyle: maskBarStyle || 'blur',
      colorMask: colorMask || 'amber_channel',
      brandWatermark: typeof brandWatermark === 'string' ? brandWatermark : '@NgoQuanhTheGioi',
      videoSpeed: parseFloat(videoSpeed) || 1.03,
      flipHorizontal: flipHorizontal === true || flipHorizontal === 'true',
      zoomPercent: parseInt(zoomPercent, 10) || 104,
      originalAudioVolume: parseFloat(originalAudioVolume) || 0,
      bgmPreset: bgmPreset || 'upbeat_shorts',
      customBgmPath: customBgmPath && fs.existsSync(customBgmPath) ? customBgmPath : null,
      bgmVolume: parseFloat(bgmVolume) || 0.22
    };

    const configPath = path.join(uploadsDir, `reup_cfg_${Date.now()}_${Math.random().toString(36).substring(7)}.json`);
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');

    const pyProc = spawn('python', [pythonScript, '--config', configPath], {
      windowsHide: true
    });

    let stdoutData = '';
    let stderrData = '';

    pyProc.stdout.on('data', (chunk) => {
      stdoutData += chunk.toString();
    });
    pyProc.stderr.on('data', (chunk) => {
      stderrData += chunk.toString();
    });

    pyProc.on('close', (code) => {
      if (fs.existsSync(configPath)) {
        try { fs.unlinkSync(configPath); } catch {}
      }

      if (code !== 0 || !fs.existsSync(outputPath)) {
        console.error('Lỗi Python reup_engine:', stderrData || stdoutData);
        return reject(new Error(stderrData || stdoutData || 'Lỗi dựng video Reup Shorts.'));
      }

      const thumbName = outputName.replace(/\.[^/.]+$/, '_thumb.jpg');
      const thumbPath = path.join(uploadsDir, thumbName);
      const useEditorial = editorialCards !== false && editorialCards !== 'false';

      if (useEditorial && fs.existsSync(editorialHelperScript)) {
        const tmpEdOut = outputPath.replace(/\.mp4$/, '_ed.mp4');
        const firstSentence = String(fullScript || '').split(/\n|\.|!/)[0].trim();
        const edCfgPath = path.join(uploadsDir, `ed_cfg_${Date.now()}.json`);
        fs.writeFileSync(
          edCfgPath,
          JSON.stringify({
            videoPath: outputPath,
            outputPath: tmpEdOut,
            thumbPath,
            ffmpegPath,
            avatarPath: fs.existsSync(nqAvatarPath) ? nqAvatarPath : '',
            brandTitle: 'NGÓ QUANH THẾ GIỚI',
            handleText: brandWatermark || '@NgoQuanhTheGioi',
            locationLabel: editorialLocation,
            factQuote: editorialFactQuote || firstSentence || 'Những khoảnh khắc kỳ thú quanh thế giới',
            hookLine1: editorialHookLine1,
            hookHighlight: editorialHookHighlight,
            hookLine3: editorialHookLine3
          }),
          'utf8'
        );

        const edProc = spawn('python', [editorialHelperScript, '--config', edCfgPath], {
          windowsHide: true
        });
        let edErr = '';
        edProc.stderr.on('data', (d) => { edErr += d.toString(); });
        edProc.on('close', (edCode) => {
          if (fs.existsSync(edCfgPath)) {
            try { fs.unlinkSync(edCfgPath); } catch {}
          }
          if (edCode === 0 && fs.existsSync(tmpEdOut)) {
            try { fs.renameSync(tmpEdOut, outputPath); } catch {}
          } else {
            console.warn('Cảnh báo editorial overlay:', edErr);
          }

          const hasThumb = fs.existsSync(thumbPath);
          let meta = {};
          try {
            meta = JSON.parse(stdoutData.trim().split('\n').pop() || '{}');
          } catch {}
          resolve({
            success: true,
            filename: outputName,
            videoUrl: `/uploads/${outputName}`,
            thumbnailUrl: hasThumb ? `/uploads/${thumbName}` : null,
            duration: meta.totalDuration || 0,
            voiceDuration: meta.voiceDuration || 0,
            subtitlesCount: meta.subtitlesCount || 0,
            size: fs.statSync(outputPath).size
          });
        });
        return;
      }

      const hasThumb = fs.existsSync(thumbPath);

      let meta = {};
      try {
        meta = JSON.parse(stdoutData.trim().split('\n').pop() || '{}');
      } catch {}

      resolve({
        success: true,
        filename: outputName,
        videoUrl: `/uploads/${outputName}`,
        thumbnailUrl: hasThumb ? `/uploads/${thumbName}` : null,
        duration: meta.totalDuration || 0,
        voiceDuration: meta.voiceDuration || 0,
        subtitlesCount: meta.subtitlesCount || 0,
        size: fs.statSync(outputPath).size
      });
    });

    pyProc.on('error', (err) => {
      if (fs.existsSync(configPath)) {
        try { fs.unlinkSync(configPath); } catch {}
      }
      reject(new Error('Không thể khởi chạy engine dựng video Reup: ' + err.message));
    });
  });
}
