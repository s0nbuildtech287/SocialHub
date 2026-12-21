import path from 'path';
import fs from 'fs';
import os from 'os';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ffmpegBinary = path.join(__dirname, '../../bin/ffmpeg.exe');
const ffmpegPath = fs.existsSync(ffmpegBinary) ? ffmpegBinary : 'ffmpeg';
const uploadsDir = path.join(__dirname, '../../uploads');
const bgmDir = path.join(__dirname, '../../assets/bgm');
const spaceHelperScript = path.join(__dirname, 'space_cosmos_helper.py');
const socialHubRoot = path.join(__dirname, '../../..');
const spaceRoot = path.join(socialHubRoot, 'vutrutoigian');

function formatTimestampFolder(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}`;
}

function slugify(str) {
  return String(str || 'space_shorts')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 42) || 'space_shorts';
}

export async function generateSpaceShortsPackage({ topic = 'Điều gì xảy ra nếu Mặt Trăng biến mất?', userNote = '' } = {}) {
  const cleanTopic = String(topic || 'Bí ẩn Vũ Trụ').trim();
  const lower = cleanTopic.toLowerCase();

  let scenes;
  let thumbHook1 = 'Điều gì xảy ra nếu';
  let thumbHighlight = 'VŨ TRỤ BIẾN ĐỔI';
  let thumbHook3 = 'ngay đêm nay?!';

  if (lower.includes('mặt trăng') || lower.includes('mat trang')) {
    thumbHighlight = 'MẶT TRĂNG BIẾN MẤT';
    scenes = [
      { hudLabel: 'KHOẢNG CÁCH HIỆN TẠI', hudValue: '384.400 KM', visualMode: 'earth_moon', narration: 'Điều gì xảy ra nếu Mặt Trăng đột ngột biến mất ngay đêm nay?' },
      { hudLabel: 'THỦY TRIỀU ĐẠI DƯƠNG', hudValue: 'GIẢM 75% LẬP TỨC', visualMode: 'earth_only', narration: 'Ngay lập tức, thủy triều trên toàn bộ đại dương sẽ sụp đổ tới 75%, làm đảo lộn hệ sinh thái biển.' },
      { hudLabel: 'TỐC ĐỘ TỰ QUAY', hudValue: '1 NGÀY = 6-8 TIẾNG', visualMode: 'earth_only', narration: 'Không còn lực hãm của Mặt Trăng, Trái Đất quay nhanh hơn khiến một ngày rút ngắn chỉ còn 6 đến 8 tiếng kèm siêu bão.' },
      { hudLabel: 'TRỤC NGHIÊNG HÀNH TINH', hudValue: 'DAO ĐỘNG TỚI 85°', visualMode: 'earth_moon', narration: 'Trục Trái Đất sẽ lắc lư hỗn loạn khiến các mùa biến mất và khí hậu cực đoan bao trùm.' }
    ];
  } else if (lower.includes('mặt trời') || lower.includes('mat troi')) {
    thumbHighlight = 'MẶT TRỜI TẮT NGẤM';
    scenes = [
      { hudLabel: 'THỜI GIAN ÁNH SÁNG', hudValue: '8 PHÚT 20 GIÂY', visualMode: 'sun', narration: 'Nếu Mặt Trời đột ngột tắt ngấm, phải mất đúng 8 phút 20 giây chúng ta mới nhận ra bầu trời tối sầm.' },
      { hudLabel: 'NHIỆT ĐỘ BỀ MẶT', hudValue: 'XUỐNG -73°C (1 NĂM)', visualMode: 'earth_only', narration: 'Quang hợp ngừng lại ngay lập tức, và chỉ sau một năm nhiệt độ trung bình Trái Đất giảm xuống âm 73 độ C.' },
      { hudLabel: 'ĐẠI DƯƠNG ĐÓNG BĂNG', hudValue: 'SỰ SỐNG DƯỚI ĐÁY BIỂN', visualMode: 'earth_only', narration: 'Mặt biển đóng băng dày hàng trăm mét, nhưng bên dưới các miệng thủy nhiệt đáy đại dương vẫn âm thầm nuôi sống sinh vật.' }
    ];
  } else {
    thumbHighlight = cleanTopic.length <= 24 ? cleanTopic.toUpperCase() : 'BÍ ẨN VŨ TRỤ';
    scenes = [
      { hudLabel: 'GIẢ ĐỊNH KHOA HỌC', hudValue: cleanTopic.slice(0, 26), visualMode: 'earth_moon', narration: `${cleanTopic} Hãy cùng giải mã bằng dữ liệu trực quan ngay sau đây.` },
      { hudLabel: 'CƠ CHẾ VẬT LÝ', hudValue: 'TÁC ĐỘNG TRỰC TIẾP', visualMode: 'black_hole', narration: `Trong vũ trụ, chỉ một thay đổi nhỏ về lực hấp dẫn hoặc quỹ đạo cũng đủ làm đảo lộn toàn bộ hệ hành tinh. ${userNote || ''}`.trim() },
      { hudLabel: 'KẾT LUẬN', hudValue: 'HỆ SINH THÁI TRÁI ĐẤT', visualMode: 'earth_only', narration: 'Sự cân bằng mong manh ngoài không gian chính là điều giữ cho sự sống trên Trái Đất tồn tại đến hôm nay.' }
    ];
  }

  const ytTitle = `${thumbHook1} ${thumbHighlight} ${thumbHook3} 🌌 #Shorts`;
  const ytDescription = `${scenes.map((s) => s.narration).join('\n\n')}\n\n🔔 Đăng ký @VuTruToiGian để khám phá vũ trụ bằng đồ họa trực quan mỗi ngày.\n\n#VuTruToiGian #Shorts #VuTru #KhoaHocVuTru`;
  const ytTags = 'Vũ Trụ Tối Giản, VuTruToiGian, vũ trụ, khoa học vũ trụ, Shorts, YouTube Shorts';

  return {
    success: true,
    topic: cleanTopic,
    thumbHook1,
    thumbHighlight,
    thumbHook3,
    scenes,
    ytTitle,
    ytDescription,
    ytTags
  };
}

export async function renderSpaceShortsStudio(opts = {}) {
  const {
    topic = 'Bí ẩn Vũ Trụ',
    epTag = 'COSMOS',
    thumbHook1 = 'Điều gì xảy ra nếu',
    thumbHighlight = 'VŨ TRỤ BIẾN ĐỔI',
    thumbHook3 = 'ngay đêm nay?!',
    scenes = [],
    ttsVoice = 'Hải Đăng',
    ttsSpeed = 1.05,
    bgmPreset = 'deep_reflection',
    ytTitle = '',
    ytDescription = '',
    ytTags = ''
  } = opts;

  if (!Array.isArray(scenes) || scenes.length === 0) {
    throw new Error('Cần ít nhất 1 phân cảnh để render Vũ Trụ Tối Giản.');
  }

  fs.mkdirSync(uploadsDir, { recursive: true });
  const tsStamp = Date.now();
  const finalFilename = `space_shorts_${tsStamp}.mp4`;
  const finalThumbFilename = `space_shorts_${tsStamp}_thumb.jpg`;
  const finalVideoPath = path.join(uploadsDir, finalFilename);
  const finalThumbPath = path.join(uploadsDir, finalThumbFilename);

  const bgmFile = path.join(bgmDir, `${bgmPreset}.mp3`);
  const resolvedBgm = fs.existsSync(bgmFile) ? bgmFile : path.join(bgmDir, 'deep_reflection.mp3');

  const cfgPath = path.join(os.tmpdir(), `space_cfg_${tsStamp}.json`);
  fs.writeFileSync(
    cfgPath,
    JSON.stringify({
      topic,
      epTag,
      thumbHook1,
      thumbHighlight,
      thumbHook3,
      scenes,
      ttsVoice,
      ttsSpeed: Number(ttsSpeed) || 1.05,
      bgmPath: fs.existsSync(resolvedBgm) ? resolvedBgm : '',
      ffmpegPath,
      outputPath: finalVideoPath,
      thumbPath: finalThumbPath
    }),
    'utf-8'
  );

  let pyResult = {};
  try {
    const { stdout } = await execFileAsync('python', [spaceHelperScript, '--config', cfgPath], {
      windowsHide: true,
      timeout: 300000
    });
    try {
      const lines = stdout.trim().split(/\r?\n/);
      pyResult = JSON.parse(lines[lines.length - 1]);
    } catch {}
  } finally {
    try { fs.unlinkSync(cfgPath); } catch {}
  }

  // Archive into SocialHub/vutrutoigian/<YYYY-MM-DD_HH-MM>/
  const folderName = formatTimestampFolder();
  const outDir = path.join(spaceRoot, folderName);
  fs.mkdirSync(outDir, { recursive: true });
  const slug = slugify(thumbHighlight || topic);
  const archiveMp4 = path.join(outDir, `vu_tru_toi_gian_${slug}.mp4`);
  const archiveThumb = path.join(outDir, `vu_tru_toi_gian_${slug}_thumb.jpg`);
  fs.copyFileSync(finalVideoPath, archiveMp4);
  fs.copyFileSync(finalThumbPath, archiveThumb);

  const mdContent = [
    `# Thông Tin Đăng Bài — Vũ Trụ Tối Giản (${folderName})`,
    '',
    `- **File video:** \`${path.basename(archiveMp4)}\``,
    `- **File thumbnail:** \`${path.basename(archiveThumb)}\``,
    '',
    '### Title',
    `\`${ytTitle || `${thumbHook1} ${thumbHighlight} ${thumbHook3} #Shorts`}\``,
    '',
    '### Description',
    '```text',
    ytDescription || `${scenes.map((s) => s.narration).join('\n\n')}\n\n#VuTruToiGian #Shorts`,
    '```',
    '',
    '### Tags',
    '```text',
    ytTags || 'Vũ Trụ Tối Giản, Shorts, YouTube Shorts, vũ trụ',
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
    duration: pyResult.duration || 0,
    size: fs.statSync(finalVideoPath).size
  };
}
