import path from 'path';
import fs from 'fs';
import os from 'os';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { renderReupShortsVideo } from './reupVideoService.js';
import { generateShortsCommentaryScript } from './shortsRadarService.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ffmpegBinary = path.join(__dirname, '../../bin/ffmpeg.exe');
const ffmpegPath = fs.existsSync(ffmpegBinary) ? ffmpegBinary : 'ffmpeg';
const uploadsDir = path.join(__dirname, '../../uploads');
const hookHelperScript = path.join(__dirname, 'game_hook_helper.py');
const socialHubRoot = path.join(__dirname, '../../..');
const onisBankaiRoot = path.join(socialHubRoot, 'onisbankai');
const kaizoRespawnRoot = path.join(socialHubRoot, 'kaizorespawn');
const defaultAvatarPath = 'C:\\Users\\XUAN SON\\Downloads\\Onis Bankai\\assets\\characters\\09_smirk.png';
const kaizoAvatarPath = path.join(kaizoRespawnRoot, '5-26-9-24-8-36-19m.jpg');

function formatTimestampFolder(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}`;
}

function slugify(str) {
  return String(str || 'game_shorts')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'game_shorts';
}

/**
 * Sinh gói kịch bản + Hook 3 dòng + Title/Description/Tags cho Xưởng Game Shorts.
 */
export async function generateGameShortsPackage({
  title = '',
  gameName = 'GTA',
  durationSec = 28,
  userNote = '',
  channelPreset = 'onis_bankai'
} = {}) {
  const isKaizo = channelPreset === 'kaizo_respawn';
  const brandHandle = isKaizo ? '@KaizoRespawn' : '@OnisBankai';
  const brandTag = isKaizo ? 'Kaizo Respawn' : 'Onis Bankai';
  const cleanGame = String(gameName || 'Game').trim();
  const cleanTitle = String(title || userNote || `Khoảnh khắc hài trong ${cleanGame}`).trim();
  const targetSec = Math.max(15, Math.min(55, Number(durationSec) || 28));

  let fullScript = '';
  let ytTitle = '';
  let ytDescription = '';
  let ytTags = `${brandTag}, Shorts, YouTube Shorts, ${cleanGame}, gaming shorts, lỗi game hài hước, game vật lý, viral shorts`;

  try {
    const aiRes = await generateShortsCommentaryScript({
      title: `[Tựa game: ${cleanGame}] ${cleanTitle}`,
      source: 'reddit',
      subreddit: 'GamePhysics',
      durationSec: targetSec,
      description: `Bắt buộc nhắc rõ tên game "${cleanGame}" ngay câu mở đầu để người xem biết đây là trong game, phong cách kể chuyện tấu hài hoặc trầm trồ vật lý. ${userNote || ''}`,
      tone: 'funny_gaming'
    });
    if (aiRes?.fullScript) {
      fullScript = aiRes.fullScript;
      ytTitle = aiRes.ytTitle || '';
      ytDescription = aiRes.ytDescription || '';
    }
  } catch {
    // Fallback cleanly to deterministic Vietnamese template below
  }

  if (!fullScript) {
    fullScript = [
      `Đây là pha xử lý cực hài vừa xuất hiện trong tựa game ${cleanGame} khiến người xem cười xỉu!`,
      `Nhìn cách nhân vật phản ứng theo cơ chế vật lý của ${cleanGame} lúc đầu tưởng bình thường.`,
      `Nhưng chỉ vài giây sau, tình huống bất ngờ xảy ra ngay trên màn hình khiến ai cũng phải đứng hình!`,
      `Đúng là chỉ trong thế giới ${cleanGame} mới có những khoảnh khắc khó đỡ như thế này!`
    ].join('\n');
  }

  const hookLine1 = 'Game gì mà';
  const hookLine2Red = cleanTitle.length <= 24 ? cleanTitle.toUpperCase() : 'GẶP PHA KHÓ ĐỠ';
  const hookLine3 = 'ngay trên màn hình?!';
  const hudTitle = cleanTitle && cleanTitle !== `${cleanGame} gameplay moment`
    ? cleanTitle
    : `Khoảnh khắc vật lý khó đỡ trong ${cleanGame}`;

  if (!ytTitle) {
    ytTitle = `Game gì mà ${hookLine2Red.toLowerCase()} ngay trên màn hình?! 🤣🎮 (${cleanGame}) #Shorts`;
  }
  if (!ytDescription) {
    ytDescription = `${fullScript.split('\n')[0]}\n\n👉 Bạn đã từng gặp tình huống nào hài hơn trong ${cleanGame} chưa? Bình luận bên dưới nhé!\n🔔 Đăng ký ${brandHandle} để xem thêm nhiều pha tấu hài & game vật lý cực cuốn.\n\n#${brandTag.replace(/\s+/g, '')} #Shorts #${cleanGame.replace(/\s+/g, '')} #GamingShorts #GameHaiHuoc`;
  }

  return {
    success: true,
    gameName: cleanGame,
    hookLine1,
    hookLine2Red,
    hookLine3,
    hudTitle,
    fullScript,
    ytTitle,
    ytDescription,
    ytTags
  };
}

/**
 * Render trọn gói Xưởng Game Shorts:
 * 1) Gọi renderReupShortsVideo tạo bản nền (lồng giọng VieNeu + phụ đề + nhạc nền + watermark)
 * 2) Chạy game_hook_helper.py gắn 1s Hook Card phía dưới + xuất Thumbnail 1080x1920
 * 3) Lưu vào SocialHub/onisbankai/<timestamp>/ kèm THONG_TIN_DANG_BAI.md
 */
export async function renderGameShortsStudio(opts = {}) {
  const {
    channelPreset = 'onis_bankai',
    gameName = 'GTA',
    brandName = channelPreset === 'kaizo_respawn' ? 'KAIZO RESPAWN' : 'ONIS BANKAI',
    hookLine1 = 'Game gì mà',
    hookLine2Red = 'GẶP PHA KHÓ ĐỠ',
    hookLine3 = 'ngay trên màn hình?!',
    hudTitle = '',
    hookDurationSec = 1.0,
    thumbTimeSec = null,
    ytTitle = '',
    ytDescription = '',
    ytTags = '',
    ...reupOpts
  } = opts;

  // Step 1: Render base video via existing Reup engine (map friendly Studio opts -> Reup opts)
  const rawVoice = reupOpts.ttsVoice || reupOpts.voiceName || 'Hải Đăng';
  const mappedVoiceName = String(rawVoice).includes(':') || String(rawVoice).includes('Neural')
    ? rawVoice
    : `vieneu:${rawVoice}`;
  const speedDeltaPct = reupOpts.ttsSpeed !== undefined ? Math.round((Number(reupOpts.ttsSpeed) - 1) * 100) : 5;
  const mappedVoiceRate = reupOpts.voiceRate || `${speedDeltaPct >= 0 ? '+' : ''}${speedDeltaPct}%`;

  const baseRes = await renderReupShortsVideo({
    ...reupOpts,
    fullScript: reupOpts.fullScript || reupOpts.scriptText || '',
    voiceMode: reupOpts.audioPath || reupOpts.recordedAudioPath ? 'recorded_audio' : (reupOpts.voiceMode || 'ai_voice'),
    voiceName: mappedVoiceName,
    voiceRate: mappedVoiceRate,
    recordedAudioPath: reupOpts.recordedAudioPath || reupOpts.audioPath || null,
    customBgmPath: reupOpts.customBgmPath || reupOpts.bgmPath || null,
    originalAudioVolume: reupOpts.originalAudioVolume ?? reupOpts.originalAudioVol ?? 0.25,
    subtitlePosition: reupOpts.subtitlePosition || 'bottom',
    videoSpeed: reupOpts.videoSpeed || 1.0,
    brandWatermark: reupOpts.brandWatermark ?? (channelPreset === 'kaizo_respawn' ? '@KaizoRespawn' : '@OnisBankai'),
    editorialCards: false
  });

  const baseVideoPath = path.join(uploadsDir, baseRes.filename);
  const tsStamp = Date.now();
  const finalFilename = `game_shorts_${tsStamp}.mp4`;
  const finalThumbFilename = `game_shorts_${tsStamp}_thumb.jpg`;
  const finalVideoPath = path.join(uploadsDir, finalFilename);
  const finalThumbPath = path.join(uploadsDir, finalThumbFilename);

  const cfgPath = path.join(os.tmpdir(), `game_hook_${tsStamp}.json`);
  fs.writeFileSync(
    cfgPath,
    JSON.stringify({
      baseVideoPath,
      outputPath: finalVideoPath,
      thumbPath: finalThumbPath,
      ffmpegPath,
      channelPreset,
      brandName,
      gameName,
      hudTitle: hudTitle || `Khoảnh khắc cực cuốn trong ${gameName}`,
      avatarPath: channelPreset === 'kaizo_respawn'
        ? (fs.existsSync(kaizoAvatarPath) ? kaizoAvatarPath : '')
        : (fs.existsSync(defaultAvatarPath) ? defaultAvatarPath : ''),
      hookLine1,
      hookLine2Red,
      hookLine3,
      hookDurationSec: Number(hookDurationSec) || 1.0,
      thumbTimeSec: thumbTimeSec ? Number(thumbTimeSec) : null
    }),
    'utf-8'
  );

  try {
    await execFileAsync('python', [hookHelperScript, '--config', cfgPath], {
      windowsHide: true,
      timeout: 180000
    });
  } finally {
    try { fs.unlinkSync(cfgPath); } catch {}
    // Remove intermediate un-hooked base video/thumb from uploads to keep disk clean
    try { if (fs.existsSync(baseVideoPath)) fs.unlinkSync(baseVideoPath); } catch {}
    try {
      const oldThumb = path.join(uploadsDir, `${path.parse(baseRes.filename).name}_thumb.jpg`);
      if (fs.existsSync(oldThumb)) fs.unlinkSync(oldThumb);
    } catch {}
  }

  // Step 3: Save organized copy + THONG_TIN_DANG_BAI.md into channel folder
  const isKaizo = channelPreset === 'kaizo_respawn';
  const targetRoot = isKaizo ? kaizoRespawnRoot : onisBankaiRoot;
  const filePrefix = isKaizo ? 'kaizo_respawn' : 'onis_bankai';
  const folderName = formatTimestampFolder();
  const outDir = path.join(targetRoot, folderName);
  fs.mkdirSync(outDir, { recursive: true });
  const slug = slugify(`${gameName}_${hookLine2Red}`);
  const archiveMp4 = path.join(outDir, `${filePrefix}_${slug}.mp4`);
  const archiveThumb = path.join(outDir, `${filePrefix}_${slug}_thumb.jpg`);
  fs.copyFileSync(finalVideoPath, archiveMp4);
  fs.copyFileSync(finalThumbPath, archiveThumb);

  const mdContent = [
    `# Thông Tin Đăng Bài — ${brandName} (${folderName})`,
    '',
    `- **Game:** ${gameName}`,
    `- **File video:** \`${path.basename(archiveMp4)}\``,
    `- **File thumbnail:** \`${path.basename(archiveThumb)}\``,
    '',
    '### Title',
    `\`${ytTitle || `${hookLine1} ${hookLine2Red} ${hookLine3} #Shorts`}\``,
    '',
    '### Description',
    '```text',
    ytDescription || `${reupOpts.fullScript || ''}\n\n#${brandName.replace(/\s+/g, '')} #Shorts #${gameName.replace(/\s+/g, '')}`,
    '```',
    '',
    '### Tags',
    '```text',
    ytTags || `Onis Bankai, Shorts, ${gameName}, gaming shorts, viral shorts`,
    '```',
    ''
  ].join('\n');
  const mdPath = path.join(outDir, 'THONG_TIN_DANG_BAI.md');
  fs.writeFileSync(mdPath, mdContent, 'utf-8');

  return {
    success: true,
    filename: finalFilename,
    videoUrl: `/uploads/${finalFilename}`,
    thumbnailUrl: `/uploads/${finalThumbFilename}`,
    archiveDir: outDir,
    archiveVideoPath: archiveMp4,
    archiveThumbPath: archiveThumb,
    markdownPath: mdPath,
    duration: baseRes.duration,
    voiceDuration: baseRes.voiceDuration,
    subtitlesCount: baseRes.subtitlesCount,
    size: fs.statSync(finalVideoPath).size
  };
}
