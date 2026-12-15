import axios from 'axios';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import { google } from 'googleapis';
import { db } from '../db.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ffmpegBinary = path.join(__dirname, '../../bin/ffmpeg.exe');
const ffmpegExe = fs.existsSync(ffmpegBinary) ? ffmpegBinary : 'ffmpeg';
const dataDir = path.join(__dirname, '../../data');
const watchlistFile = path.join(dataDir, 'radar_watchlist.json');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const REDDIT_CATEGORIES = [
  {
    id: 'positive',
    label: 'Tích cực & Chữa lành',
    emoji: '🌟',
    subreddits: ['MadeMeSmile', 'HumansBeingBros'],
    desc: 'Chuyện ấm lòng, tử tế, dễ giữ chân khán giả Việt'
  },
  {
    id: 'curious',
    label: 'Kiến thức & Góc nhìn lạ',
    emoji: '🤯',
    subreddits: ['Damnthatsinteresting', 'interestingasfuck', 'nextfuckinglevel'],
    desc: 'Góc nhìn hiếm, máy móc, khoa học đời sống'
  },
  {
    id: 'unexpected',
    label: 'Bất ngờ & Cái kết',
    emoji: '⚡',
    subreddits: ['Unexpected'],
    desc: 'Tình huống twist khó đỡ, cực dễ kéo bình luận'
  },
  {
    id: 'science',
    label: 'Khoa học & Công nghệ',
    emoji: '🔬',
    subreddits: ['EducationalGifs', 'EngineeringPorn', 'blackmagicfuckery', 'SpecializedTools'],
    desc: 'Thí nghiệm vật lý, cơ chế máy móc, phát minh thông minh cực dễ triệu view'
  },
  {
    id: 'pets',
    label: 'Thú cưng triệu view',
    emoji: '🐶',
    subreddits: ['aww', 'AnimalsBeingDerps'],
    desc: 'Chó mèo hài hước, đáng yêu, viral mọi lứa tuổi'
  },
  {
    id: 'gaming',
    label: 'Game Viral & Vật lý',
    emoji: '🎮',
    subreddits: ['GamePhysics', 'Teardown', 'BeamNG', 'Minecraft', 'hitboxporn'],
    desc: 'Lỗi vật lý hài hước, phá hủy thành phố, pha xử lý đỉnh cao cho Onis Bankai'
  }
];

const DEFAULT_YT_WATCHLIST = [
  { handle: 'HungTichCuc95', label: 'Hùng Tích Cực', region: 'VN', niche: 'Tích cực & Đời sống' },
  { handle: 'DailyDoseOfInternet', label: 'Daily Dose Of Internet', region: 'US', niche: 'Clip lạ & Kiến thức' },
  { handle: 'ZackDFilms', label: 'Zack D. Films', region: 'US', niche: '3D Facts & Tò mò' },
  { handle: 'Dylan_Anderson', label: 'Dylan Anderson', region: 'US', niche: 'Kể chuyện 25s' }
];

// In-memory TTL cache to keep refreshes fast & save API quota
const redditCache = new Map(); // key -> { ts, items }
const youtubeCache = new Map(); // key -> { ts, data }
const REDDIT_TTL_MS = 15 * 60 * 1000;
const YOUTUBE_TTL_MS = 30 * 60 * 1000;

function readWatchlist() {
  try {
    if (fs.existsSync(watchlistFile)) {
      const parsed = JSON.parse(fs.readFileSync(watchlistFile, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (err) {
    console.warn('Error reading radar_watchlist.json:', err.message);
  }
  fs.writeFileSync(watchlistFile, JSON.stringify(DEFAULT_YT_WATCHLIST, null, 2), 'utf8');
  return DEFAULT_YT_WATCHLIST;
}

function writeWatchlist(list) {
  fs.writeFileSync(watchlistFile, JSON.stringify(list, null, 2), 'utf8');
}

export function getYoutubeWatchlist() {
  return readWatchlist();
}

export function normalizeHandle(input) {
  if (!input) return '';
  let raw = String(input).trim();
  // Extract @handle from full YouTube URL if provided
  const match = raw.match(/@([a-zA-Z0-9._-]+)/);
  if (match) return match[1];
  raw = raw.replace(/^https?:\/\/(www\.)?youtube\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  return raw.trim();
}

export function addToYoutubeWatchlist({ handle, label = '', region = 'US', niche = 'Shorts Viral' }) {
  const cleanHandle = normalizeHandle(handle);
  if (!cleanHandle) {
    throw new Error('Vui lòng nhập @handle hoặc link kênh YouTube hợp lệ.');
  }
  const list = readWatchlist();
  const exists = list.find((c) => c.handle.toLowerCase() === cleanHandle.toLowerCase());
  if (exists) {
    return list;
  }
  const updated = [
    {
      handle: cleanHandle,
      label: label?.trim() || `@${cleanHandle}`,
      region: region || 'US',
      niche: niche || 'Shorts Viral'
    },
    ...list
  ];
  writeWatchlist(updated);
  youtubeCache.clear();
  return updated;
}

export function removeFromYoutubeWatchlist(handle) {
  const cleanHandle = normalizeHandle(handle).toLowerCase();
  const list = readWatchlist().filter((c) => c.handle.toLowerCase() !== cleanHandle);
  writeWatchlist(list);
  youtubeCache.clear();
  return list;
}

function extractRedditPreview(post) {
  const previewUrl = post?.preview?.images?.[0]?.source?.url;
  if (previewUrl) return previewUrl.replace(/&amp;/g, '&');
  if (post?.thumbnail && /^https?:\/\//i.test(post.thumbnail)) {
    return post.thumbnail.replace(/&amp;/g, '&');
  }
  return null;
}

export async function fetchRedditViralShorts({ category = 'positive', refresh = false } = {}) {
  const cat = REDDIT_CATEGORIES.find((c) => c.id === category) || REDDIT_CATEGORIES[0];
  const cacheKey = cat.id;
  const cached = redditCache.get(cacheKey);
  if (!refresh && cached && Date.now() - cached.ts < REDDIT_TTL_MS) {
    return {
      category: cat,
      cached: true,
      fetchedAt: new Date(cached.ts).toISOString(),
      items: cached.items
    };
  }

  const results = await Promise.allSettled(
    cat.subreddits.map(async (sub) => {
      const res = await axios.get('https://arctic-shift.photon-reddit.com/api/posts/search', {
        params: {
          subreddit: sub,
          limit: 100,
          sort: 'desc'
        },
        timeout: 12000
      });
      return { sub, posts: res.data?.data || [] };
    })
  );

  const seenIds = new Set();
  const collected = [];

  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    const { sub, posts } = r.value;
    for (const p of posts) {
      if (!p || !p.id || seenIds.has(p.id)) continue;
      if (p.over_18 || p.removed_by_category) continue;

      const rv = p.secure_media?.reddit_video || p.media?.reddit_video;
      if (!p.is_video || !rv || !rv.fallback_url) continue;

      const durationSec = Number(rv.duration || 0);
      if (durationSec < 8 || durationSec > 65) continue;

      seenIds.add(p.id);
      const videoUrl = String(rv.fallback_url).replace(/&amp;/g, '&');
      const createdAt = p.created_utc ? new Date(p.created_utc * 1000).toISOString() : new Date().toISOString();

      collected.push({
        id: p.id,
        source: 'reddit',
        subreddit: p.subreddit || sub,
        title: p.title || 'Untitled clip',
        score: Number(p.score || 0),
        commentsCount: Number(p.num_comments || 0),
        durationSec,
        width: Number(rv.width || 0),
        height: Number(rv.height || 0),
        isVertical: Number(rv.height || 0) >= Number(rv.width || 1),
        videoUrl,
        thumbnail: extractRedditPreview(p),
        permalink: p.permalink ? `https://www.reddit.com${p.permalink}` : `https://www.reddit.com/r/${sub}/comments/${p.id}`,
        createdAt,
        author: p.author || ''
      });
    }
  }

  // Sort by highest score first, favoring clips with strong engagement
  collected.sort((a, b) => (b.score - a.score) || (b.commentsCount - a.commentsCount));
  const topItems = collected.slice(0, 36);

  redditCache.set(cacheKey, { ts: Date.now(), items: topItems });

  return {
    category: cat,
    cached: false,
    fetchedAt: new Date().toISOString(),
    items: topItems
  };
}

export async function fetchRedditTopComments(postId, limit = 8) {
  if (!postId) return [];
  const cleanId = String(postId).replace(/^t3_/, '').trim();
  if (!cleanId) return [];

  try {
    const res = await axios.get('https://arctic-shift.photon-reddit.com/api/comments/search', {
      params: {
        link_id: cleanId,
        limit: 40,
        sort: 'desc'
      },
      timeout: 8000
    });
    const list = (res.data?.data || [])
      .filter((c) => c.body && c.body !== '[deleted]' && c.body !== '[removed]' && c.author !== 'AutoModerator')
      .sort((a, b) => (Number(b.score || 0) - Number(a.score || 0)))
      .slice(0, limit)
      .map((c) => ({
        author: c.author,
        score: Number(c.score || 0),
        body: String(c.body).slice(0, 260)
      }));
    if (list.length > 0) return list;
  } catch (err) {
    console.warn('Could not fetch Reddit comments from Arctic Shift:', err.message);
  }

  return [];
}

function parseIsoDurationSec(iso) {
  const m = String(iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return (parseInt(m[1] || '0', 10) * 3600) + (parseInt(m[2] || '0', 10) * 60) + parseInt(m[3] || '0', 10);
}

function getYoutubeClient() {
  const clientId = process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
  const redirectUri = process.env.YOUTUBE_REDIRECT_URI || 'http://localhost:5000/api/auth/youtube/callback';
  const channels = db.getChannels();
  const yt = channels.find((c) => c.platform === 'youtube' && c.tokens);
  if (!clientId || !clientSecret || !yt?.tokens) {
    throw new Error('Cần kết nối 1 kênh YouTube OAuth 2.0 trong SocialHub để dùng Radar YouTube.');
  }
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  oauth2Client.setCredentials(yt.tokens);
  return google.youtube({ version: 'v3', auth: oauth2Client });
}

async function scanSingleYoutubeChannel(youtube, entry) {
  const chRes = await youtube.channels.list({
    part: ['snippet', 'statistics', 'contentDetails'],
    forHandle: entry.handle
  });
  const ch = chRes.data.items?.[0];
  if (!ch) return null;

  const uploadsId = ch.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsId) return null;

  const plRes = await youtube.playlistItems.list({
    part: ['contentDetails'],
    playlistId: uploadsId,
    maxResults: 30
  });
  const videoIds = (plRes.data.items || []).map((i) => i.contentDetails?.videoId).filter(Boolean);
  if (videoIds.length === 0) return null;

  const vRes = await youtube.videos.list({
    part: ['snippet', 'statistics', 'contentDetails'],
    id: videoIds
  });

  const rawVideos = (vRes.data.items || []).map((v) => {
    const durationSec = parseIsoDurationSec(v.contentDetails?.duration);
    const views = parseInt(v.statistics?.viewCount || '0', 10);
    const likes = parseInt(v.statistics?.likeCount || '0', 10);
    const commentsCount = parseInt(v.statistics?.commentCount || '0', 10);
    return {
      id: v.id,
      source: 'youtube',
      channelHandle: entry.handle,
      channelTitle: ch.snippet?.title || entry.label,
      channelRegion: entry.region || ch.snippet?.country || 'US',
      channelAvatar: ch.snippet?.thumbnails?.default?.url || '',
      title: v.snippet?.title || '',
      description: (v.snippet?.description || '').slice(0, 300),
      publishedAt: v.snippet?.publishedAt,
      durationSec,
      views,
      likes,
      commentsCount,
      likeRate: views > 0 ? Number(((likes / views) * 100).toFixed(2)) : 0,
      thumbnail: v.snippet?.thumbnails?.high?.url || v.snippet?.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
      url: `https://www.youtube.com/shorts/${v.id}`
    };
  });

  // Focus on Shorts (<= 65s) or fallback to all if channel mixes formats
  const shorts = rawVideos.filter((v) => v.durationSec > 0 && v.durationSec <= 65);
  const workingList = shorts.length > 0 ? shorts : rawVideos;

  const sortedViews = [...workingList].map((v) => v.views).sort((a, b) => a - b);
  const medianViews = sortedViews[Math.floor(sortedViews.length / 2)] || 1;

  const enriched = workingList.map((v) => {
    const viralMultiplier = Number((v.views / Math.max(1, medianViews)).toFixed(2));
    return {
      ...v,
      medianViews,
      viralMultiplier,
      isOutlier: viralMultiplier >= 2.5
    };
  });

  return {
    channel: {
      handle: entry.handle,
      title: ch.snippet?.title || entry.label,
      region: entry.region || ch.snippet?.country || 'US',
      niche: entry.niche || 'Shorts Viral',
      avatar: ch.snippet?.thumbnails?.default?.url || '',
      subs: parseInt(ch.statistics?.subscriberCount || '0', 10),
      totalViews: parseInt(ch.statistics?.viewCount || '0', 10),
      medianViews
    },
    videos: enriched
  };
}

export async function fetchYoutubeOutlierRadar({ handle = 'all', refresh = false } = {}) {
  const watchlist = readWatchlist();
  const cleanHandle = handle && handle !== 'all' ? normalizeHandle(handle) : 'all';
  const cacheKey = cleanHandle.toLowerCase();

  const cached = youtubeCache.get(cacheKey);
  if (!refresh && cached && Date.now() - cached.ts < YOUTUBE_TTL_MS) {
    return {
      ...cached.data,
      cached: true,
      fetchedAt: new Date(cached.ts).toISOString()
    };
  }

  const youtube = getYoutubeClient();
  const targets = cleanHandle === 'all'
    ? watchlist
    : watchlist.filter((c) => c.handle.toLowerCase() === cleanHandle.toLowerCase());

  const settled = await Promise.allSettled(
    targets.map((entry) => scanSingleYoutubeChannel(youtube, entry))
  );

  const channels = [];
  let videos = [];
  for (const s of settled) {
    if (s.status === 'fulfilled' && s.value) {
      channels.push(s.value.channel);
      videos = videos.concat(s.value.videos);
    }
  }

  // Default sort: highest viral outlier multiplier first
  videos.sort((a, b) => (b.viralMultiplier - a.viralMultiplier) || (b.views - a.views));

  const payload = {
    watchlist,
    channels,
    videos: videos.slice(0, 60)
  };

  youtubeCache.set(cacheKey, { ts: Date.now(), data: payload });

  return {
    ...payload,
    cached: false,
    fetchedAt: new Date().toISOString()
  };
}

function parseJsonSafe(raw) {
  if (!raw) return null;
  const cleaned = String(raw).replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        return JSON.parse(m[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

function splitVerbatimToSubtitleCues(scriptText, maxWords = 6) {
  const clean = String(scriptText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const clauses = clean.split(/(?<=[.,!?;:…])\s+/).filter(Boolean);
  const cues = [];
  for (const clause of clauses) {
    const words = clause.split(' ').filter(Boolean);
    if (words.length <= maxWords) {
      cues.push(clause);
    } else {
      let idx = 0;
      while (idx < words.length) {
        const rem = words.length - idx;
        if (rem <= maxWords) {
          cues.push(words.slice(idx).join(' '));
          break;
        }
        if (rem <= maxWords + 2) {
          const splitAt = Math.ceil(rem / 2);
          cues.push(words.slice(idx, idx + splitAt).join(' '));
          idx += splitAt;
        } else {
          cues.push(words.slice(idx, idx + maxWords).join(' '));
          idx += maxWords;
        }
      }
    }
  }
  return cues.map((c) => c.trim()).filter(Boolean);
}

function resolveSubtitleCues(fullScript, rawCues) {
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const fullNorm = norm(fullScript);
  if (!fullNorm) return [];

  if (Array.isArray(rawCues) && rawCues.length > 0) {
    const cleanedCues = rawCues.map((c) => norm(c)).filter(Boolean);
    const rejoined = cleanedCues.join(' ');
    // Keep Gemini's natural Vietnamese phrase breaks when they match fullScript verbatim
    if (rejoined.toLowerCase() === fullNorm.toLowerCase() && cleanedCues.every((c) => c.split(' ').length <= 8)) {
      return cleanedCues;
    }
  }
  return splitVerbatimToSubtitleCues(fullNorm, 6);
}

const GEMINI_SCRIPT_MODELS = [
  'gemini-3.5-flash',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite'
];

const TONE_GUIDE_MAP = {
  positive_story: 'Giọng kể tích cực, ấm áp, lành mạnh, không nói tục, kết thúc truyền năng lượng tích cực như kênh Hùng Tích Cực.',
  curious_fact: 'Giọng kể tò mò, sắc bén, giải thích góc nhìn lạ/kiến thức thú vị khiến người xem muốn xem tới giây cuối.',
  funny_twist: 'Giọng kể duyên dáng, hài hước đời thường, dẫn dắt tới cú twist bất ngờ để kích thích người xem bình luận.'
};

function getToneGuide(tone) {
  return TONE_GUIDE_MAP[tone] || 'Giọng kể tích cực, tự nhiên, cuốn hút khán giả Việt Nam.';
}

async function extractKeyframesFromFile(filePath, durationSecHint = 0, numFrames = 6) {
  if (!filePath || !fs.existsSync(filePath)) return { durationSec: durationSecHint || 25, frames: [] };
  const durationSec = durationSecHint > 0 ? durationSecHint : await probeVideoDurationSec(filePath);
  const tempFramesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sh_frames_'));
  const frames = [];

  try {
    for (let i = 0; i < numFrames; i++) {
      const ts = Math.max(0.2, ((i + 0.5) / numFrames) * Math.max(1, durationSec - 0.4));
      const outFrame = path.join(tempFramesDir, `frame_${i}.jpg`);
      await execFileAsync(
        ffmpegExe,
        [
          '-y',
          '-ss', ts.toFixed(2),
          '-i', filePath,
          '-frames:v', '1',
          '-vf', 'scale=640:-2',
          '-q:v', '4',
          outFrame
        ],
        { timeout: 15000 }
      ).catch(() => {});

      if (fs.existsSync(outFrame) && fs.statSync(outFrame).size > 500) {
        frames.push(fs.readFileSync(outFrame).toString('base64'));
      }
    }
    return { durationSec, frames };
  } finally {
    try {
      fs.rmSync(tempFramesDir, { recursive: true, force: true });
    } catch {}
  }
}

async function extractKeyframesFromUrl(videoUrl, durationSecHint = 0, numFrames = 6) {
  if (!videoUrl) return { durationSec: durationSecHint || 25, frames: [] };
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sh_dl_'));
  const tempMp4 = path.join(tempDir, 'clip.mp4');

  try {
    const res = await axios.get(videoUrl, {
      responseType: 'arraybuffer',
      timeout: 15000,
      maxContentLength: 35 * 1024 * 1024,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
      }
    });
    fs.writeFileSync(tempMp4, Buffer.from(res.data));
    return await extractKeyframesFromFile(tempMp4, durationSecHint, numFrames);
  } catch (err) {
    console.warn('Could not download video for frame analysis:', err.message);
    return { durationSec: durationSecHint || 25, frames: [] };
  } finally {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  }
}

async function callGeminiScriptModels({ apiKey, parts, temperature = 0.72, timeoutMs = 30000 }) {
  let lastErr = null;
  for (const model of GEMINI_SCRIPT_MODELS) {
    try {
      const res = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          contents: [{ parts }],
          generationConfig: {
            temperature,
            responseMimeType: 'application/json'
          }
        },
        { timeout: timeoutMs }
      );
      const text = res.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = parseJsonSafe(text);
      if (parsed && parsed.fullScript) {
        parsed.subtitleCues = resolveSubtitleCues(parsed.fullScript, parsed.subtitleCues);
        return { model, script: parsed };
      }
    } catch (err) {
      lastErr = err;
      console.warn(`Shorts script Gemini (${model}) failed:`, err.response?.data?.error?.message || err.message);
    }
  }
  throw new Error(lastErr?.response?.data?.error?.message || lastErr?.message || 'Gemini API hiện đang bận, thử lại sau vài giây.');
}

function buildViralStorytellingPrompt({
  title = '',
  sourceLabel = 'Clip gốc',
  durationSec = 25,
  description = '',
  commentsText = '',
  frameCount = 0,
  tone = 'positive_story'
}) {
  const effectiveDuration = Number(durationSec) || 25;
  const toneGuide = getToneGuide(tone);
  const targetWords = Math.max(45, Math.min(88, Math.round(effectiveDuration * 2.7)));

  return `Bạn là biên kịch YouTube Shorts triệu view thị trường Việt Nam chuyên phong cách kể chuyện cuốn hút như **Hùng Tích Cực / Ngó Quanh Thế Giới**.

Thông tin clip nguồn:
${title ? `- Tiêu đề/từ khóa gốc: "${title}"` : ''}
- Nguồn: ${sourceLabel}
- Thời lượng gốc: ${effectiveDuration} giây
${description ? `- Ghi chú/mô tả: ${description}` : ''}
${commentsText ? `- Top bình luận cộng đồng giải thích bối cảnh:\n${commentsText}` : ''}
${frameCount > 0 ? `- ĐÍNH KÈM ${frameCount} KHUNG HÌNH TRÍCH XUẤT TỪ ĐẦU ĐẾN CUỐI VIDEO.` : ''}

MẪU CHUẨN GIỌNG VĂN CẦN ĐẠT (Học đúng nhịp và cái hồn, KHÔNG copy chữ):
"Tại sao giữa thời đại máy móc, họ vẫn làm việc này bằng tay? Trong khi in ấn công nghiệp rẻ và nhanh hơn rất nhiều, những nghệ nhân này vẫn tỉ mỉ vẽ từng đường nét siêu nhỏ lên gốm sứ. Đây không chỉ là sản phẩm, đây là nghệ thuật thực thụ. Bạn có sẵn sàng trả tiền gấp nhiều lần để mua đồ vẽ tay không?"

CÔNG THỨC 4 NHỊP BẮT BUỘC (KHÔNG ĐƯỢC VIẾT THÔ):
1. **Nhịp 1 — Hook nghịch lý / câu hỏi đánh trúng tò mò (3s đầu):** ĐẶT CÂU HỎI GỢI NGHỊCH LÝ hoặc NÊU ĐIỀU BẤT NGỜ ĐẰNG SAU CẢNH QUAY (VD: "Tại sao...", "Ít ai ngờ...", "Nhìn thoáng qua tưởng kỹ xảo, nhưng...").
   - CẤM tả thô kiểu đọc lại hình ảnh ("Ông A mở sách, tay ông múa, rồi ông đóng sách").
   - CẤM mở bài sáo rỗng ("Khoan lướt qua...", "Trong đoạn clip đang gây sốt...").
2. **Nhịp 2 — Đối lập & Chiều sâu cảm xúc (Thân bài):** So sánh sự tương phản ("Trong khi...", "Người ta thường nghĩ..., ít ai thấy...") để làm nổi bật tâm huyết, tay nghề, sự tử tế, sự kỳ công hoặc nguyên lý thú vị bên trong hình ảnh.
3. **Nhịp 3 — Câu chốt đắt giá (Punchline):** 1 câu ngắn, chắc nhịp, giàu cảm xúc hoặc triết lý nhẹ ("Đây không chỉ là..., đây là...", "Đỉnh cao nằm ở chính khoảnh khắc này.").
4. **Nhịp 4 — Câu hỏi mở tự nhiên (CTA):** Hỏi quan điểm người xem bằng văn nói đời thường để kéo bình luận.

QUY TẮC CÂU CHỮ & PHỤ ĐỀ:
- Phong cách: ${toneGuide}
- ${frameCount > 0 ? `QUAN SÁT KỸ toàn bộ ${frameCount} khung hình theo thứ tự thời gian + bình luận để hiểu ĐÚNG bối cảnh thật, tuyệt đối không bịa chi tiết trái ngược hình ảnh.` : 'Bám sát bối cảnh thật từ tiêu đề và bình luận.'}
- Văn nói tiếng Việt mượt mà, tự nhiên, giàu cảm xúc như đang tâm sự/kể chuyện cho bạn bè nghe (~${targetWords} từ, đọc khít ~${effectiveDuration} giây).
- Trong "subtitleCues": Cắt chính xác 100% từng từ của "fullScript" thành các cụm ngắn có nghĩa (mỗi cụm 3–6 từ, TUYỆT ĐỐI KHÔNG cắt đứt đôi từ ghép như "bốc / lửa" hay "múa / tay"). Ghép các dòng subtitleCues lại phải khớp y hệt fullScript.

Trả về DUY NHẤT JSON chuẩn (không bọc markdown ngoài JSON):
{
  "titles": [
    "Tiêu đề tò mò tự nhiên 1 (kiểu đời thường dễ click)",
    "Tiêu đề gợi tranh luận nhẹ 2",
    "Tiêu đề ngắn gọn punchy 3"
  ],
  "contextSummary": "Tóm tắt chính xác 1-2 câu tiếng Việt chuyện gì thực sự xảy ra trong video",
  "hook3s": "Câu mở đầu 3 giây đầu tiên đúng nhịp hook nghịch lý/tò mò",
  "fullScript": "Toàn bộ đoạn lời thuyết minh tiếng Việt liền mạch 4 nhịp để đọc thu âm",
  "subtitleCues": [
    "cụm phụ đề trọn nghĩa 1",
    "cụm phụ đề trọn nghĩa 2"
  ],
  "commentQuestion": "1 câu hỏi ghim bình luận để kéo tương tác",
  "bgmMood": "Gợi ý vibe nhạc nền (VD: Acoustic ấm áp / Piano nhẹ sâu lắng)"
}`;
}

export async function generateShortsCommentaryScript({
  title,
  source = 'reddit',
  subreddit = '',
  durationSec = 25,
  postId = '',
  description = '',
  tone = 'positive_story', // 'positive_story' | 'curious_fact' | 'funny_twist'
  videoUrl = ''
}) {
  const settings = db.getSettings();
  const apiKey = settings.geminiApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Chưa cấu hình Gemini API Key trong Cài đặt để AI viết kịch bản.');
  }

  const [topComments, visionData] = await Promise.all([
    source === 'reddit' && postId ? fetchRedditTopComments(postId, 6) : Promise.resolve([]),
    videoUrl ? extractKeyframesFromUrl(videoUrl, durationSec || 0, 6) : Promise.resolve({ durationSec: durationSec || 25, frames: [] })
  ]);

  const effectiveDuration = Number(durationSec) || visionData.durationSec || 25;
  const frameBase64List = visionData.frames || [];
  const commentsText = topComments.length > 0
    ? topComments.map((c, i) => `${i + 1}. (${c.score} ups): ${c.body}`).join('\n')
    : '(Không có bình luận đính kèm)';

  const prompt = buildViralStorytellingPrompt({
    title,
    sourceLabel: source === 'reddit' ? `Reddit r/${subreddit}` : 'YouTube Shorts',
    durationSec: effectiveDuration,
    description,
    commentsText,
    frameCount: frameBase64List.length,
    tone
  });

  const parts = [
    { text: prompt },
    ...frameBase64List.map((b64) => ({
      inline_data: { mime_type: 'image/jpeg', data: b64 }
    }))
  ];

  const { model, script } = await callGeminiScriptModels({ apiKey, parts, temperature: 0.78, timeoutMs: 32000 });
  return {
    success: true,
    model,
    framesAnalyzed: frameBase64List.length,
    topComments,
    script
  };
}

export async function resolveCustomClipUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) {
    throw new Error('Vui lòng dán đường dẫn video.');
  }

  // 1. YouTube video / Shorts URL
  const ytMatch = url.match(/(?:youtube\.com\/(?:shorts\/|watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  if (ytMatch) {
    const videoId = ytMatch[1];
    const youtube = getYoutubeClient();
    const res = await youtube.videos.list({
      part: ['snippet', 'statistics', 'contentDetails'],
      id: [videoId]
    });
    const v = res.data.items?.[0];
    if (!v) {
      throw new Error('Không tìm thấy video YouTube từ đường dẫn này.');
    }
    return {
      source: 'youtube',
      platformLabel: 'YouTube',
      id: v.id,
      title: v.snippet?.title || '',
      description: (v.snippet?.description || '').slice(0, 500),
      durationSec: parseIsoDurationSec(v.contentDetails?.duration) || 25,
      views: parseInt(v.statistics?.viewCount || '0', 10),
      thumbnail: v.snippet?.thumbnails?.high?.url || v.snippet?.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
      url,
      resolved: true
    };
  }

  // 2. Reddit post URL
  const rdMatch = url.match(/reddit\.com\/r\/([^/]+)\/comments\/([a-z0-9]+)/i);
  if (rdMatch) {
    const subreddit = rdMatch[1];
    const postId = rdMatch[2];
    try {
      const res = await axios.get('https://arctic-shift.photon-reddit.com/api/posts/ids', {
        params: { ids: postId },
        timeout: 10000
      });
      const p = res.data?.data?.[0];
      if (p) {
        const rv = p.secure_media?.reddit_video || p.media?.reddit_video;
        return {
          source: 'reddit',
          platformLabel: `Reddit r/${p.subreddit || subreddit}`,
          id: p.id,
          subreddit: p.subreddit || subreddit,
          title: p.title || '',
          description: (p.selftext || '').slice(0, 400),
          durationSec: Number(rv?.duration || 25),
          videoUrl: rv?.fallback_url ? String(rv.fallback_url).replace(/&amp;/g, '&') : null,
          thumbnail: extractRedditPreview(p),
          url,
          resolved: true
        };
      }
    } catch (err) {
      console.warn('Arctic Shift lookup by ID failed:', err.message);
    }
    return {
      source: 'reddit',
      platformLabel: `Reddit r/${subreddit}`,
      id: postId,
      subreddit,
      title: '',
      description: '',
      durationSec: 25,
      url,
      resolved: false
    };
  }

  // 3. Other platforms (Douyin, TikTok, Xiaohongshu/RedNote, X, Facebook...)
  let platformLabel = 'Nguồn ngoài';
  if (/douyin\.com/i.test(url)) platformLabel = 'Douyin';
  else if (/xiaohongshu\.com|xhslink\.com/i.test(url)) platformLabel = 'Xiaohongshu / RedNote';
  else if (/tiktok\.com/i.test(url)) platformLabel = 'TikTok';
  else if (/x\.com|twitter\.com/i.test(url)) platformLabel = 'X (Twitter)';
  else if (/facebook\.com|fb\.watch/i.test(url)) platformLabel = 'Facebook';

  return {
    source: 'custom',
    platformLabel,
    id: '',
    title: '',
    description: '',
    durationSec: 25,
    url,
    resolved: false
  };
}

async function probeVideoDurationSec(filePath) {
  try {
    const { stderr } = await execFileAsync(ffmpegExe, ['-i', filePath], { timeout: 10000 }).catch((e) => ({
      stderr: e.stderr || ''
    }));
    const m = String(stderr).match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    if (m) {
      return Math.max(5, Math.round(Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])));
    }
  } catch {}
  return 25;
}

export async function analyzeUploadedVideoAndGenerateScript({
  filePath,
  title = '',
  userNote = '',
  tone = 'positive_story'
}) {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error('Không tìm thấy file video tải lên.');
  }

  const settings = db.getSettings();
  const apiKey = settings.geminiApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Chưa cấu hình Gemini API Key trong Cài đặt để AI xem video.');
  }

  const { durationSec, frames: frameBase64List } = await extractKeyframesFromFile(filePath, 0, 6);
  if (frameBase64List.length === 0) {
    throw new Error('Không thể trích xuất khung hình từ file video này. Hãy kiểm tra định dạng MP4/MOV.');
  }

  const prompt = buildViralStorytellingPrompt({
    title,
    sourceLabel: 'File video MP4/MOV tải lên trực tiếp',
    durationSec,
    description: userNote,
    frameCount: frameBase64List.length,
    tone
  });

  const parts = [
    { text: prompt },
    ...frameBase64List.map((b64) => ({
      inline_data: {
        mime_type: 'image/jpeg',
        data: b64
      }
    }))
  ];

  const { model, script } = await callGeminiScriptModels({ apiKey, parts, temperature: 0.78, timeoutMs: 35000 });
  return {
    success: true,
    model,
    durationSec,
    framesAnalyzed: frameBase64List.length,
    script
  };
}
