import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ffmpegBinary = path.join(__dirname, '../../bin/ffmpeg.exe');
const ffmpegPath = fs.existsSync(ffmpegBinary) ? ffmpegBinary : 'ffmpeg';
const uploadsDir = path.join(__dirname, '../../uploads');
const pythonScript = path.join(__dirname, 'reup_engine.py');

export function renderReupShortsVideo(options = {}) {
  return new Promise((resolve, reject) => {
    const {
      videoPath = null,
      videoUrl = null,
      voiceMode = 'ai_voice',
      voiceName = 'vi-VN-NamMinhNeural',
      voiceRate = '+5%',
      recordedAudioPath = null,
      fullScript = '',
      subtitleCues = [],
      showSubtitles = true,
      subtitlePosition = 'center',
      subtitleFontSize = 60,
      blurTopPct = 0,
      blurBottomPct = 0,
      flipHorizontal = false,
      zoomPercent = 100,
      originalAudioVolume = 0,
      bgmPreset = 'warm_acoustic',
      bgmVolume = 0.15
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
      fullScript,
      subtitleCues,
      showSubtitles: showSubtitles !== false && showSubtitles !== 'false',
      subtitlePosition,
      subtitleFontSize: parseInt(subtitleFontSize, 10) || 60,
      blurTopPct: parseInt(blurTopPct, 10) || 0,
      blurBottomPct: parseInt(blurBottomPct, 10) || 0,
      flipHorizontal: flipHorizontal === true || flipHorizontal === 'true',
      zoomPercent: parseInt(zoomPercent, 10) || 100,
      originalAudioVolume: parseFloat(originalAudioVolume) || 0,
      bgmPreset: bgmPreset || 'none',
      bgmVolume: parseFloat(bgmVolume) || 0.15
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
