import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cron from 'node-cron';
import dotenv from 'dotenv';

dotenv.config();

import { db } from './db.js';
import { getPageInfo, fetchUserPages, getRecentPosts, publishFacebookPost, publishFacebookReel } from './services/facebookService.js';
import { generateContentIdeas, generateComicStoryScript, scanComicImage } from './services/geminiService.js';
import { NEWS_SOURCES, fetchNewsFeed, scrapeArticleFromUrl, rewriteNewsToSocialPost } from './services/newsService.js';
import { scrapePagePosts } from './services/facebookSpyService.js';
import { renderComicToShortsVideo } from './services/videoGeneratorService.js';
import { renderReupShortsVideo, VIENEU_PRESET_VOICES, previewVieneuVoice } from './services/reupVideoService.js';
import { generateGameShortsPackage, renderGameShortsStudio } from './services/gameShortsService.js';
import { generateSpaceShortsPackage, renderSpaceShortsStudio } from './services/spaceShortsService.js';
import { getYoutubeAuthUrl, handleYoutubeCallback, uploadYoutubeShorts, getYoutubeChannelData } from './services/youtubeService.js';
import { getDriveAuthUrl, handleDriveCallback, getDriveStatus, syncChannelsToDrive } from './services/driveService.js';
import {
  REDDIT_CATEGORIES,
  getYoutubeWatchlist,
  addToYoutubeWatchlist,
  removeFromYoutubeWatchlist,
  fetchRedditViralShorts,
  fetchYoutubeOutlierRadar,
  generateShortsCommentaryScript,
  resolveCustomClipUrl,
  analyzeUploadedVideoAndGenerateScript
} from './services/shortsRadarService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '../uploads');
const assetsDir = path.join(__dirname, '../assets');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(assetsDir)) {
  fs.mkdirSync(assetsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  }
});
const upload = multer({ storage });

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(uploadsDir));
app.use('/assets', express.static(assetsDir));

// Danh sách nhạc nền BGM êm dịu có sẵn cho Shorts
app.get('/api/youtube/bgm-presets', (req, res) => {
  const bgmList = [
    { id: 'upbeat_shorts', name: 'Upbeat Shorts Beat (126 BPM · Nhịp nhanh cuốn)', audioUrl: '/assets/bgm/upbeat_shorts.mp3', tag: 'Hot Trend' },
    { id: 'warm_acoustic', name: 'Warm Cozy Acoustic (Ấm cúng & Thư giãn)', audioUrl: '/assets/bgm/warm_acoustic.mp3', tag: 'Mộc Mạc' },
    { id: 'nostalgic_piano', name: 'Nostalgic Piano (Hoài niệm & Sâu lắng)', audioUrl: '/assets/bgm/nostalgic_piano.mp3', tag: 'Cảm Xúc' },
    { id: 'emotional_crescendo', name: 'Emotional Crescendo (Bừng sáng & Cao trào)', audioUrl: '/assets/bgm/emotional_crescendo.mp3', tag: 'Truyền Lửa' },
    { id: 'deep_reflection', name: 'Deep Night Reflection (Trầm lắng về đêm)', audioUrl: '/assets/bgm/deep_reflection.mp3', tag: 'Triết Lý' }
  ];
  res.json({ success: true, bgmList });
});

// 1. Quản lý Đa kênh (Multi-Channel Management)
app.get('/api/channels', (req, res) => {
  res.json({
    channels: db.getChannels(),
    activeChannel: db.getActiveChannel()
  });
});

app.post('/api/channels/active', (req, res) => {
  const { channelId } = req.body;
  const active = db.setActiveChannel(channelId);
  res.json({ success: true, activeChannel: active });
});

app.post('/api/channels', (req, res) => {
  const channel = req.body;
  const list = db.addOrUpdateChannel(channel);
  res.json({ success: true, channels: list });
});

app.delete('/api/channels/:id', (req, res) => {
  const list = db.deleteChannel(req.params.id);
  res.json({ success: true, channels: list });
});

// Tự động quét và nhập tất cả các Fanpage mà nick Facebook đang quản lý
app.post('/api/channels/sync-facebook', async (req, res) => {
  try {
    const { userToken } = req.body;
    if (!userToken) {
      return res.status(400).json({ error: 'Vui lòng cung cấp User Access Token' });
    }

    const pages = await fetchUserPages(userToken);
    pages.forEach((p) => {
      db.addOrUpdateChannel({
        id: `fb_${p.id}`,
        platform: 'facebook',
        name: p.name,
        pageId: p.id,
        accessToken: p.access_token,
        avatar: p.picture?.data?.url || '',
        category: p.category || 'Facebook Page',
        defaultTone: 'office_meme'
      });
    });

    res.json({
      success: true,
      discoveredCount: pages.length,
      channels: db.getChannels(),
      activeChannel: db.getActiveChannel()
    });
  } catch (err) {
    console.error('Lỗi sync Facebook Pages:', err.response?.data || err.message);
    res.status(500).json({ error: err.response?.data?.error?.message || err.message });
  }
});

// 2. Trạng thái kênh hiện tại & hệ thống
app.get('/api/status', async (req, res) => {
  const active = db.getActiveChannel();
  const settings = db.getSettings();
  let channelData = null;
  let isConnected = false;
  let error = null;

  if (active && active.platform === 'facebook') {
    try {
      channelData = await getPageInfo(active.pageId, active.accessToken);
      isConnected = true;
      // Cập nhật lại avatar nếu có
      if (channelData?.picture?.data?.url && channelData.picture.data.url !== active.avatar) {
        db.addOrUpdateChannel({ ...active, avatar: channelData.picture.data.url });
      }
    } catch (err) {
      error = err.message;
    }
  }

  const allChannels = db.getChannels();
  const ytChannels = allChannels.filter(c => c.platform === 'youtube');
  const activeYt = ytChannels.find(c => c.isActive) || ytChannels[0] || null;

  res.json({
    activeChannel: active,
    channelData,
    isConnected,
    error,
    gemini: {
      hasKey: Boolean(settings.geminiApiKey)
    },
    channels: allChannels,
    youtubeChannels: ytChannels,
    activeYoutubeChannel: activeYt
  });
});

// 3. Quản lý Cài đặt chung (Gemini Key...)
app.post('/api/settings', (req, res) => {
  const { geminiApiKey } = req.body;
  const updated = db.saveSettings({
    ...(geminiApiKey !== undefined && { geminiApiKey })
  });
  res.json({ success: true, settings: updated });
});

// 4. Lấy danh sách bài viết theo kênh
app.get('/api/posts', async (req, res) => {
  try {
    const active = db.getActiveChannel();
    let fbPosts = [];
    if (active && active.platform === 'facebook') {
      fbPosts = await getRecentPosts(active.pageId, active.accessToken, 15);
    }
    const localPosts = db.getPosts(active?.id);
    res.json({ fbPosts, localPosts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4.1 Báo cáo thống kê & Biểu đồ tăng trưởng bài viết Facebook
app.get('/api/facebook/analytics', async (req, res) => {
  try {
    const active = db.getActiveChannel();
    if (!active || active.platform !== 'facebook') {
      return res.status(400).json({ error: 'Kênh hiện tại không phải là Facebook Page' });
    }

    const posts = await getRecentPosts(active.pageId, active.accessToken, 20);
    const pageInfo = await getPageInfo(active.pageId, active.accessToken).catch(() => null);

    // Dữ liệu thực tế chuẩn từ Graph API
    const followers = pageInfo?.followers_count ?? pageInfo?.fan_count ?? active.followers ?? 0;
    const likes = pageInfo?.fan_count ?? followers;
    const avatar = pageInfo?.picture?.data?.url || active.avatar;

    // Tính toán mốc ngày thực tế 28 ngày qua (từ hôm nay lùi về trước)
    const now = new Date();
    const d28Ago = new Date();
    d28Ago.setDate(now.getDate() - 28);
    const dateRangeStr = `28 ngày qua: ${d28Ago.toLocaleDateString('vi-VN', { day: '2-digit', month: 'long' })} - ${now.toLocaleDateString('vi-VN', { day: '2-digit', month: 'long' })}`;

    // Tạo các mốc thời gian thực tế 28 ngày qua gắn với các bài đăng thực tế
    const timeline28d = [];
    const intervalDays = [28, 24, 20, 16, 12, 8, 4, 2, 1, 0];
    for (const daysAgo of intervalDays) {
      const d = new Date();
      d.setDate(now.getDate() - daysAgo);
      const dateLabel = d.toLocaleDateString('vi-VN', { day: '2-digit', month: 'long' });
      const dayPosts = posts.filter(p => new Date(p.created_time).toDateString() === d.toDateString());
      const dayEngagement = dayPosts.reduce((sum, p) => sum + (p.engagement || 0), 0);
      const dayViews = dayPosts.reduce((sum, p) => sum + (p.views || 0), 0);

      timeline28d.push({
        date: dateLabel,
        views: dayViews,
        engagement: dayEngagement,
        followers: followers
      });
    }

    const totalEngagement = posts.reduce((sum, p) => sum + (p.engagement || 0), 0);
    const totalViews = posts.reduce((sum, p) => sum + (p.views || 0), 0);
    const metrics = {
      views: totalViews,
      viewsGrowth: posts.length > 0 ? '+100%' : '0%',
      engagement: totalEngagement,
      engagementGrowth: totalEngagement > 0 ? '+100%' : '0%',
      followers: followers,
      followersGrowth: followers > 0 ? '+100%' : '0%',
      weeklyProgress: Math.min(100, Math.round((posts.length / 7) * 100)),
      dateRange: dateRangeStr
    };

    res.json({
      success: true,
      channel: {
        id: active.pageId,
        name: active.name,
        followers: metrics.followers,
        likes: pageInfo?.fan_count || metrics.followers,
        avatar: active.avatar || pageInfo?.picture?.data?.url
      },
      metrics,
      timeline28d,
      posts
    });
  } catch (err) {
    console.error('Lỗi lấy analytics Facebook:', err);
    res.status(500).json({ error: err.message });
  }
});

// 5. Sinh ý tưởng đa nền tảng, đa phong cách
app.post('/api/ai/ideas', async (req, res) => {
  try {
    const { topic, tone, platform } = req.body;
    const ideas = await generateContentIdeas({ topic, tone, platform });
    res.json({ ideas });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Helper chuyển link Google Drive thành direct image link nếu có
function normalizeImageUrl(url) {
  if (!url) return '';
  // Format: https://drive.google.com/file/d/FILE_ID/view...
  const match1 = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (match1 && match1[1]) {
    return `https://lh3.googleusercontent.com/d/${match1[1]}`;
  }
  // Format: https://drive.google.com/open?id=FILE_ID
  const match2 = url.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (match2 && match2[1]) {
    return `https://lh3.googleusercontent.com/d/${match2[1]}`;
  }
  return url;
}

// 5.1 Thư viện Media & Meme
app.get('/api/media', (req, res) => {
  try {
    const { tag } = req.query;
    const mediaList = db.getMedia(tag);
    res.json({ media: mediaList });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/media/upload', upload.single('photo'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Chưa có file ảnh được tải lên' });
    }
    const { title, tag } = req.body;
    const item = db.addMedia({
      title: title || req.file.originalname,
      url: `/uploads/${req.file.filename}`,
      tag: tag || 'Meme Công sở',
      source: 'upload',
      filename: req.file.filename
    });
    res.json({ success: true, item });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/media/link', (req, res) => {
  try {
    const { url, title, tag } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'Vui lòng cung cấp đường dẫn ảnh' });
    }
    const normalizedUrl = normalizeImageUrl(url);
    const item = db.addMedia({
      title: title || 'Ảnh mẫu Web',
      url: normalizedUrl,
      tag: tag || 'Meme Công sở',
      source: 'url'
    });
    res.json({ success: true, item });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/media/:id', (req, res) => {
  try {
    const list = db.deleteMedia(req.params.id);
    res.json({ success: true, media: list });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5.2 Module Tin tức & Cào dữ liệu mạng (News & Trend Radar)
app.get('/api/news/sources', (req, res) => {
  res.json({ sources: NEWS_SOURCES });
});

app.get('/api/news/feed', async (req, res) => {
  try {
    const { source, limit } = req.query;
    const items = await fetchNewsFeed(source, limit ? parseInt(limit) : 15);
    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/news/scrape', async (req, res) => {
  try {
    const { url } = req.body;
    const article = await scrapeArticleFromUrl(url);
    res.json({ success: true, article });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/news/rewrite', async (req, res) => {
  try {
    const { title, description, fullText, tone } = req.body;
    const active = db.getActiveChannel();
    const result = await rewriteNewsToSocialPost({
      title,
      description,
      fullText,
      tone,
      channelName: active?.name || 'Góc Tăng Ca'
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Spy bài viết và tần suất đăng của Fanpage Facebook bất kỳ
app.post('/api/news/spy-facebook', async (req, res) => {
  try {
    const { pageUrl, maxScrolls } = req.body;
    if (!pageUrl) {
      return res.status(400).json({ error: 'Vui lòng cung cấp link Fanpage Facebook' });
    }
    const result = await scrapePagePosts(pageUrl, maxScrolls || 6);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Không thể cào dữ liệu từ Fanpage này' });
  }
});

// 5.3 Kho Tiếp Thị Liên Kết Đa Sàn (Affiliate Hub - Shopee & TikTok Studio)
app.get('/api/affiliate/products', (req, res) => {
  try {
    const { platform } = req.query;
    const products = db.getAffiliateProducts(platform);
    res.json({ success: true, products });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/affiliate/products', (req, res) => {
  try {
    const item = req.body;
    if (!item.name || !item.affiliateUrl) {
      return res.status(400).json({ error: 'Vui lòng cung cấp tên sản phẩm và link affiliate' });
    }
    const created = db.addAffiliateProduct(item);
    res.json({ success: true, item: created });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/affiliate/products/:id', (req, res) => {
  try {
    const list = db.deleteAffiliateProduct(req.params.id);
    res.json({ success: true, products: list });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Smart Redirect Tracking Link (Bảo toàn 100% hoa hồng + Đếm Click thời gian thực)
app.get('/api/affiliate/r/:id', (req, res) => {
  try {
    const { id } = req.params;
    const products = db.getAffiliateProducts();
    const prod = products.find(p => p.id === id);
    if (!prod || !prod.affiliateUrl) {
      return res.status(404).send('Không tìm thấy liên kết tiếp thị liên kết này');
    }
    // Ghi nhận lượt click
    db.incrementProductClicks(id);
    // Chuyển hướng 302 nguyên vẹn đến link affiliate gốc của Shopee / TikTok
    return res.redirect(302, prod.affiliateUrl);
  } catch (err) {
    console.error('Lỗi chuyển hướng affiliate:', err.message);
    res.status(500).send('Lỗi chuyển tiếp liên kết');
  }
});

// Quản lý Báo cáo Đơn hàng & Hoa hồng đối soát (Conversions)
app.get('/api/affiliate/orders', (req, res) => {
  try {
    const { platform } = req.query;
    const orders = db.getAffiliateOrders(platform);
    res.json({ success: true, orders });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/affiliate/orders', (req, res) => {
  try {
    const order = req.body;
    const created = db.addAffiliateOrder(order);
    res.json({ success: true, order: created });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/affiliate/orders/import', (req, res) => {
  try {
    const { orders } = req.body;
    if (!Array.isArray(orders) || orders.length === 0) {
      return res.status(400).json({ error: 'Danh sách đơn hàng không hợp lệ' });
    }
    const updated = db.importAffiliateOrders(orders);
    res.json({ success: true, count: orders.length, orders: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5.4 YouTube Shorts: Xưởng Truyện Tranh Ngụ Ngôn & Triết Lý (Comic Studio)
app.post('/api/youtube/comic-script', async (req, res) => {
  try {
    const { topic, style, language } = req.body;
    const story = await generateComicStoryScript({ topic, style, language });
    res.json({ success: true, story });
  } catch (err) {
    console.error('Lỗi sinh kịch bản truyện tranh:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// 5.5 YouTube Shorts: Tự động render Video cuộn dọc MP4 bằng FFmpeg
app.post('/api/youtube/render-shorts', upload.fields([{ name: 'image', maxCount: 1 }, { name: 'audio', maxCount: 1 }, { name: 'bgmFile', maxCount: 1 }]), async (req, res) => {
  try {
    const duration = parseInt(req.body.duration, 10) || 35;
    const mode = req.body.mode || 'panels';
    const includeIntro = req.body.includeIntro === 'true' || req.body.includeIntro === true;
    const introDuration = parseFloat(req.body.introDuration) || 1.8;
    const audioMode = req.body.audioMode || 'silent'; // 'silent' | 'ai_voice' | 'custom_audio'
    const bgmPreset = req.body.bgmPreset || 'none';
    const bgmVolume = parseFloat(req.body.bgmVolume) || 0.20;

    let voiceCast = null;
    if (req.body.voiceCast) {
      try {
        voiceCast = typeof req.body.voiceCast === 'string' ? JSON.parse(req.body.voiceCast) : req.body.voiceCast;
      } catch {}
    }

    let panelDialogues = [];
    if (req.body.panelDialogues) {
      try {
        panelDialogues = typeof req.body.panelDialogues === 'string' ? JSON.parse(req.body.panelDialogues) : req.body.panelDialogues;
      } catch {}
    }

    let imagePath = req.files?.image ? req.files.image[0].path : null;
    let audioPath = req.files?.audio ? req.files.audio[0].path : null;
    let customBgmPath = req.files?.bgmFile ? req.files.bgmFile[0].path : null;

    if (!imagePath && req.body.photoUrl) {
      if (req.body.photoUrl.startsWith('/uploads/')) {
        imagePath = path.join(uploadsDir, path.basename(req.body.photoUrl));
      }
    }

    if (!imagePath || !fs.existsSync(imagePath)) {
      return res.status(400).json({ error: 'Vui lòng cung cấp file ảnh truyện tranh 9:16' });
    }

    const result = await renderComicToShortsVideo({
      imagePath,
      audioPath,
      duration,
      mode,
      includeIntro,
      introDuration,
      audioMode,
      bgmPreset,
      bgmVolume,
      customBgmPath,
      voiceCast,
      panelDialogues
    });

    res.json({ success: true, ...result });
  } catch (err) {
    console.error('Lỗi render video shorts:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// 5.6 Quét và nhận diện lời thoại trực tiếp từ ảnh truyện tranh bằng AI Vision
app.post('/api/youtube/scan-comic-image', upload.single('image'), async (req, res) => {
  try {
    let imageBuffer = null;
    let mimeType = 'image/png';
    if (req.file) {
      imageBuffer = fs.readFileSync(req.file.path);
      mimeType = req.file.mimetype || 'image/png';
    } else if (req.body.imageUrl) {
      const p = path.join(uploadsDir, path.basename(req.body.imageUrl));
      if (fs.existsSync(p)) {
        imageBuffer = fs.readFileSync(p);
      }
    }
    if (!imageBuffer) {
      return res.status(400).json({ error: 'Chưa có file ảnh để quét lời thoại' });
    }
    const scanned = await scanComicImage(imageBuffer, mimeType);
    res.json({ success: true, story: scanned });
  } catch (err) {
    console.error('Lỗi quét ảnh truyện:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// 5.7 YouTube: Lấy URL đăng nhập OAuth
app.get('/api/auth/youtube/url', (req, res) => {
  try {
    const url = getYoutubeAuthUrl();
    res.json({ authUrl: url });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5.8 YouTube & Google Drive: Callback nhận token từ Google
app.get('/api/auth/youtube/callback', async (req, res) => {
  try {
    const { code, state } = req.query;
    if (!code) {
      return res.status(400).send('Không tìm thấy Authorization Code từ Google');
    }
    if (state === 'drive') {
      await handleDriveCallback(code);
      return res.redirect('http://localhost:3000/?drive_connected=true');
    }
    const channel = await handleYoutubeCallback(code);
    res.redirect('http://localhost:3000/?youtube_connected=true');
  } catch (err) {
    console.error('Lỗi xác thực Google:', err.message);
    res.status(500).send(`Lỗi kết nối Google: ${err.message}`);
  }
});

// 5.8.1 Google Drive: Kiểm tra trạng thái & Lấy URL cấp quyền
app.get('/api/drive/status', (req, res) => {
  try {
    res.json({ success: true, ...getDriveStatus() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/drive/auth-url', (req, res) => {
  try {
    res.json({ authUrl: getDriveAuthUrl() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5.8.2 Google Drive: Đồng bộ tất cả thành phẩm 7 kênh lên Drive
app.post('/api/drive/sync', async (req, res) => {
  try {
    const { rootFolderId, channels } = req.body || {};
    const summary = await syncChannelsToDrive({ rootFolderId, channels });
    res.json({ success: true, ...summary });
  } catch (err) {
    console.error('Lỗi đồng bộ Google Drive:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// 5.9 YouTube: Lấy thông tin kênh và số liệu analytics gần nhất
app.get('/api/youtube/channel', async (req, res) => {
  try {
    const { channelId } = req.query;
    const data = await getYoutubeChannelData(channelId);
    const ytChannels = db.getYoutubeChannels ? db.getYoutubeChannels() : db.getChannels().filter(c => c.platform === 'youtube');
    const activeYt = db.getActiveYoutubeChannel ? db.getActiveYoutubeChannel() : ytChannels.find(c => c.isActive) || ytChannels[0];
    res.json({ 
      success: true, 
      data, 
      channels: ytChannels,
      activeChannel: activeYt
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5.9.1 YouTube: Chuyển đổi kênh YouTube đang kích hoạt
app.post('/api/youtube/channel/active', async (req, res) => {
  try {
    const { channelId } = req.body;
    const updated = db.setActiveYoutubeChannel ? db.setActiveYoutubeChannel(channelId) : db.setActiveChannel(channelId);
    const data = await getYoutubeChannelData(channelId);
    res.json({ 
      success: true, 
      activeChannel: updated,
      data
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5.10 YouTube: Đăng video Shorts 1-Click (hỗ trợ cả video vừa render và file MP4 có sẵn từ máy tính)
app.post('/api/youtube/upload-shorts', upload.single('videoFile'), async (req, res) => {
  try {
    const { videoUrl, videoName, title, description, tags, privacyStatus, channelId, thumbnailUrl } = req.body;
    let filePath = null;
    let thumbnailPath = null;

    if (thumbnailUrl) {
      const candidate = path.join(uploadsDir, path.basename(thumbnailUrl));
      if (fs.existsSync(candidate)) {
        thumbnailPath = candidate;
      }
    }

    if (req.file) {
      filePath = req.file.path;
    } else if (videoName) {
      filePath = path.join(uploadsDir, videoName);
    } else if (videoUrl) {
      filePath = path.join(uploadsDir, path.basename(videoUrl));
    }

    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(400).json({ error: 'Không tìm thấy file video để upload lên YouTube' });
    }

    let parsedTags = tags;
    if (typeof tags === 'string') {
      try {
        parsedTags = JSON.parse(tags);
      } catch {
        parsedTags = tags.split(',').map((t) => t.trim());
      }
    }

    const result = await uploadYoutubeShorts({
      filePath,
      thumbnailPath,
      title,
      description,
      tags: parsedTags,
      privacyStatus,
      channelId
    });

    res.json({ success: true, ...result });
  } catch (err) {
    console.error('Lỗi upload YouTube Shorts:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// 5.10 Radar Săn Clip Shorts Viral (Reddit Video + YouTube Outlier + AI Script 25s)
app.get('/api/shorts-radar/categories', (req, res) => {
  res.json({
    categories: REDDIT_CATEGORIES,
    watchlist: getYoutubeWatchlist()
  });
});

app.get('/api/shorts-radar/reddit', async (req, res) => {
  try {
    const category = req.query.category || 'positive';
    const refresh = req.query.refresh === 'true' || req.query.refresh === '1';
    const data = await fetchRedditViralShorts({ category, refresh });
    res.json({ success: true, ...data });
  } catch (err) {
    console.error('Lỗi quét Reddit Shorts Radar:', err.message);
    res.status(500).json({ error: err.message || 'Không thể tải danh sách video Reddit' });
  }
});

app.get('/api/shorts-radar/youtube', async (req, res) => {
  try {
    const handle = req.query.handle || 'all';
    const refresh = req.query.refresh === 'true' || req.query.refresh === '1';
    const data = await fetchYoutubeOutlierRadar({ handle, refresh });
    res.json({ success: true, ...data });
  } catch (err) {
    console.error('Lỗi quét YouTube Outlier Radar:', err.message);
    res.status(500).json({ error: err.message || 'Không thể quét kênh YouTube' });
  }
});

app.get('/api/shorts-radar/watchlist', (req, res) => {
  res.json({ watchlist: getYoutubeWatchlist() });
});

app.post('/api/shorts-radar/watchlist', (req, res) => {
  try {
    const { handle, label, region, niche } = req.body || {};
    const watchlist = addToYoutubeWatchlist({ handle, label, region, niche });
    res.json({ success: true, watchlist });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/shorts-radar/watchlist/:handle', (req, res) => {
  try {
    const watchlist = removeFromYoutubeWatchlist(req.params.handle);
    res.json({ success: true, watchlist });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/shorts-radar/generate-script', async (req, res) => {
  try {
    const { title, source, subreddit, durationSec, postId, description, tone, videoUrl } = req.body || {};
    if (!title) {
      return res.status(400).json({ error: 'Thiếu tiêu đề clip nguồn' });
    }
    const result = await generateShortsCommentaryScript({
      title,
      source,
      subreddit,
      durationSec,
      postId,
      description,
      tone,
      videoUrl
    });
    res.json(result);
  } catch (err) {
    console.error('Lỗi sinh kịch bản Shorts AI:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/shorts-radar/resolve-url', async (req, res) => {
  try {
    const { url } = req.body || {};
    const info = await resolveCustomClipUrl(url);
    res.json({ success: true, ...info });
  } catch (err) {
    console.error('Lỗi đọc thông tin link video:', err.message);
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/shorts-radar/analyze-video', upload.single('video'), async (req, res) => {
  const uploadedPath = req.file?.path;
  try {
    if (!uploadedPath) {
      return res.status(400).json({ error: 'Vui lòng chọn file video MP4/MOV để AI phân tích.' });
    }
    const { title = '', userNote = '', tone = 'positive_story' } = req.body || {};
    const result = await analyzeUploadedVideoAndGenerateScript({
      filePath: uploadedPath,
      title,
      userNote,
      tone
    });
    res.json(result);
  } catch (err) {
    console.error('Lỗi AI xem video MP4:', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    if (uploadedPath && fs.existsSync(uploadedPath)) {
      try { fs.unlinkSync(uploadedPath); } catch {}
    }
  }
});

// 5.11 Xưởng Reup & Thuyết Minh Shorts (Kiểu Hùng Tích Cực: Phụ đề giữa màn hình + Ghi âm thật / VieNeu / AI Voice)
app.get('/api/youtube/vieneu-voices', (req, res) => {
  res.json({ success: true, voices: VIENEU_PRESET_VOICES });
});

app.post('/api/youtube/vieneu-preview', async (req, res) => {
  try {
    const { voice, text } = req.body || {};
    const result = await previewVieneuVoice({ voice, text });
    res.json(result);
  } catch (err) {
    console.error('Lỗi nghe thử VieNeu:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post(
  '/api/youtube/render-reup-shorts',
  upload.fields([
    { name: 'video', maxCount: 1 },
    { name: 'audio', maxCount: 1 },
    { name: 'refAudio', maxCount: 1 },
    { name: 'bgmFile', maxCount: 1 }
  ]),
  async (req, res) => {
    const uploadedVideoPath = req.files?.video?.[0]?.path || null;
    const uploadedAudioPath = req.files?.audio?.[0]?.path || null;
    const uploadedRefAudioPath = req.files?.refAudio?.[0]?.path || null;
    const uploadedBgmPath = req.files?.bgmFile?.[0]?.path || null;
    try {
      const {
        videoUrl,
        voiceMode = 'vieneu',
        voiceName = 'Hải Đăng',
        voiceRate = '+10%',
        fullScript = '',
        subtitleCues = '[]',
        showSubtitles = 'true',
        subtitlePosition = 'center',
        subtitleFontSize = '62',
        captionStyle = 'white_bold',
        blurTopPct = '0',
        blurBottomPct = '0',
        spotBlurs = '[]',
        maskBarStyle = 'blur',
        colorMask = 'amber_channel',
        brandWatermark = '@NgoQuanhTheGioi',
        videoSpeed = '1.03',
        flipHorizontal = 'false',
        zoomPercent = '104',
        originalAudioVolume = '0',
        bgmPreset = 'upbeat_shorts',
        bgmVolume = '0.22'
      } = req.body || {};

      let parsedCues = [];
      if (Array.isArray(subtitleCues)) {
        parsedCues = subtitleCues;
      } else if (typeof subtitleCues === 'string') {
        try {
          parsedCues = JSON.parse(subtitleCues);
        } catch {
          parsedCues = subtitleCues.split('\n').map((s) => s.trim()).filter(Boolean);
        }
      }

      let parsedSpotBlurs = [];
      if (Array.isArray(spotBlurs)) {
        parsedSpotBlurs = spotBlurs;
      } else if (typeof spotBlurs === 'string') {
        try {
          parsedSpotBlurs = JSON.parse(spotBlurs);
        } catch {}
      }

      const result = await renderReupShortsVideo({
        videoPath: uploadedVideoPath,
        videoUrl: videoUrl || null,
        voiceMode,
        voiceName,
        voiceRate,
        recordedAudioPath: uploadedAudioPath,
        refAudioPath: uploadedRefAudioPath,
        fullScript,
        subtitleCues: parsedCues,
        showSubtitles,
        subtitlePosition,
        subtitleFontSize,
        captionStyle,
        blurTopPct,
        blurBottomPct,
        spotBlurs: parsedSpotBlurs,
        maskBarStyle,
        colorMask,
        brandWatermark,
        videoSpeed,
        flipHorizontal,
        zoomPercent,
        originalAudioVolume,
        bgmPreset,
        customBgmPath: uploadedBgmPath,
        bgmVolume,
        editorialCards: req.body?.editorialCards,
        editorialLocation: req.body?.editorialLocation,
        editorialFactQuote: req.body?.editorialFactQuote,
        editorialHookLine1: req.body?.editorialHookLine1,
        editorialHookHighlight: req.body?.editorialHookHighlight,
        editorialHookLine3: req.body?.editorialHookLine3
      });

      res.json(result);
    } catch (err) {
      console.error('Lỗi render Reup Shorts:', err.message);
      res.status(500).json({ error: err.message });
    } finally {
      if (uploadedVideoPath && fs.existsSync(uploadedVideoPath)) {
        try { fs.unlinkSync(uploadedVideoPath); } catch {}
      }
      if (uploadedAudioPath && fs.existsSync(uploadedAudioPath)) {
        try { fs.unlinkSync(uploadedAudioPath); } catch {}
      }
      if (uploadedRefAudioPath && fs.existsSync(uploadedRefAudioPath)) {
        try { fs.unlinkSync(uploadedRefAudioPath); } catch {}
      }
      if (uploadedBgmPath && fs.existsSync(uploadedBgmPath)) {
        try { fs.unlinkSync(uploadedBgmPath); } catch {}
      }
    }
  }
);

// 5e. Xưởng Vũ Trụ Tối Giản: Sinh kịch bản Telemetry HUD & Render Video + Thumbnail
app.post('/api/youtube/generate-space-shorts-script', async (req, res) => {
  try {
    const result = await generateSpaceShortsPackage(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/youtube/render-space-shorts', upload.any(), async (req, res) => {
  const uploadedFiles = req.files || [];
  try {
    const b = req.body || {};
    let scenes = [];
    try {
      scenes = typeof b.scenes === 'string' ? JSON.parse(b.scenes) : (b.scenes || []);
    } catch {
      scenes = [];
    }
    // Map uploaded scene images (fieldname: scene_image_0, scene_image_1, ...)
    const fileMap = {};
    for (const f of uploadedFiles) {
      fileMap[f.fieldname] = f.path;
    }
    scenes = scenes.map((sc, idx) => ({
      ...sc,
      imagePath: fileMap[`scene_image_${idx}`] || sc.imagePath || ''
    }));

    const result = await renderSpaceShortsStudio({
      topic: b.topic,
      epTag: b.epTag,
      thumbHook1: b.thumbHook1,
      thumbHighlight: b.thumbHighlight,
      thumbHook3: b.thumbHook3,
      scenes,
      ttsVoice: b.ttsVoice,
      ttsSpeed: b.ttsSpeed !== undefined ? Number(b.ttsSpeed) : 1.05,
      bgmPreset: b.bgmPreset,
      ytTitle: b.ytTitle,
      ytDescription: b.ytDescription,
      ytTags: b.ytTags
    });
    res.json(result);
  } catch (err) {
    console.error('Lỗi render Space Shorts Studio:', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    for (const f of uploadedFiles) {
      if (f?.path && fs.existsSync(f.path)) {
        try { fs.unlinkSync(f.path); } catch {}
      }
    }
  }
});

// 5c. Xưởng Game Shorts (ONIS BANKAI): Sinh Hook Card + Kịch bản + Metadata chuẩn game
app.post('/api/youtube/game-script', async (req, res) => {
  try {
    const result = await generateGameShortsPackage(req.body || {});
    res.json(result);
  } catch (err) {
    console.error('Lỗi tạo kịch bản Game Shorts:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// 5d. Xưởng Game Shorts (ONIS BANKAI): Render Video + Hook Card 1s + Thumbnail 1080x1920 + Archive .md
app.post(
  '/api/youtube/render-game-shorts',
  upload.fields([
    { name: 'video', maxCount: 1 },
    { name: 'audio', maxCount: 1 },
    { name: 'bgm', maxCount: 1 }
  ]),
  async (req, res) => {
    let uploadedVideoPath = req.files?.video?.[0]?.path || null;
    let uploadedAudioPath = req.files?.audio?.[0]?.path || null;
    let uploadedBgmPath = req.files?.bgm?.[0]?.path || null;

    try {
      const b = req.body || {};
      const result = await renderGameShortsStudio({
        videoPath: uploadedVideoPath,
        videoUrl: b.videoUrl,
        scriptText: b.scriptText,
        audioPath: uploadedAudioPath,
        ttsVoice: b.ttsVoice,
        ttsSpeed: b.ttsSpeed,
        bgmPreset: b.bgmPreset,
        bgmPath: uploadedBgmPath,
        bgmVolume: b.bgmVolume !== undefined ? Number(b.bgmVolume) : undefined,
        originalAudioVol: b.originalAudioVol !== undefined ? Number(b.originalAudioVol) : undefined,
        subtitleStyle: b.subtitleStyle,
        brandWatermark: b.brandWatermark,
        channelPreset: b.channelPreset,
        gameName: b.gameName,
        brandName: b.brandName,
        hookLine1: b.hookLine1,
        hookLine2Red: b.hookLine2Red,
        hookLine3: b.hookLine3,
        hudTitle: b.hudTitle,
        hookDurationSec: b.hookDurationSec !== undefined ? Number(b.hookDurationSec) : 1.0,
        thumbTimeSec: b.thumbTimeSec !== undefined && b.thumbTimeSec !== '' ? Number(b.thumbTimeSec) : null,
        ytTitle: b.ytTitle,
        ytDescription: b.ytDescription,
        ytTags: b.ytTags
      });
      res.json(result);
    } catch (err) {
      console.error('Lỗi render Game Shorts Studio:', err.message);
      res.status(500).json({ error: err.message });
    } finally {
      if (uploadedVideoPath && fs.existsSync(uploadedVideoPath)) {
        try { fs.unlinkSync(uploadedVideoPath); } catch {}
      }
      if (uploadedAudioPath && fs.existsSync(uploadedAudioPath)) {
        try { fs.unlinkSync(uploadedAudioPath); } catch {}
      }
      if (uploadedBgmPath && fs.existsSync(uploadedBgmPath)) {
        try { fs.unlinkSync(uploadedBgmPath); } catch {}
      }
    }
  }
);

// 5e. Xưởng Vũ Trụ Tối Giản: Sinh kịch bản Telemetry HUD & Render Video + Thumbnail
app.post('/api/youtube/generate-space-shorts-script', async (req, res) => {
  try {
    const result = await generateSpaceShortsPackage(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/youtube/render-space-shorts', upload.any(), async (req, res) => {
  const uploadedFiles = req.files || [];
  try {
    const b = req.body || {};
    let scenes = [];
    try {
      scenes = typeof b.scenes === 'string' ? JSON.parse(b.scenes) : (b.scenes || []);
    } catch {
      scenes = [];
    }
    // Map uploaded scene images (fieldname: scene_image_0, scene_image_1, ...)
    const fileMap = {};
    for (const f of uploadedFiles) {
      fileMap[f.fieldname] = f.path;
    }
    scenes = scenes.map((sc, idx) => ({
      ...sc,
      imagePath: fileMap[`scene_image_${idx}`] || sc.imagePath || ''
    }));

    const result = await renderSpaceShortsStudio({
      topic: b.topic,
      epTag: b.epTag,
      thumbHook1: b.thumbHook1,
      thumbHighlight: b.thumbHighlight,
      thumbHook3: b.thumbHook3,
      scenes,
      ttsVoice: b.ttsVoice,
      ttsSpeed: b.ttsSpeed !== undefined ? Number(b.ttsSpeed) : 1.05,
      bgmPreset: b.bgmPreset,
      ytTitle: b.ytTitle,
      ytDescription: b.ytDescription,
      ytTags: b.ytTags
    });
    res.json(result);
  } catch (err) {
    console.error('Lỗi render Space Shorts Studio:', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    for (const f of uploadedFiles) {
      if (f?.path && fs.existsSync(f.path)) {
        try { fs.unlinkSync(f.path); } catch {}
      }
    }
  }
});

// 6. Đăng bài lên kênh đang chọn (hoặc kênh chỉ định) - Tự động nhận diện Post thường hoặc Reel
app.post('/api/posts/publish', upload.any(), async (req, res) => {
  try {
    const { message, photoUrl, videoUrl, shopeeLink, shopeeCommentText, channelId, postType } = req.body;
    const uploadedFile = req.files?.[0] || req.file || null;
    const filePath = uploadedFile ? uploadedFile.path : null;

    const isVideo = uploadedFile 
      ? (uploadedFile.mimetype?.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(uploadedFile.originalname))
      : Boolean(videoUrl);

    const isReel = postType === 'reel' || isVideo;

    const channels = db.getChannels();
    const targetChannel = channelId 
      ? channels.find((c) => c.id === channelId) 
      : db.getActiveChannel();

    if (!targetChannel) {
      return res.status(400).json({ error: 'Không tìm thấy kênh để đăng bài' });
    }

    let result = null;

    if (targetChannel.platform === 'facebook') {
      if (isReel) {
        result = await publishFacebookReel({
          pageId: targetChannel.pageId,
          pageToken: targetChannel.accessToken,
          videoPath: filePath,
          videoUrl,
          description: message,
          shopeeLink,
          shopeeCommentText
        });
      } else {
        result = await publishFacebookPost({
          pageId: targetChannel.pageId,
          pageToken: targetChannel.accessToken,
          message,
          photoPath: filePath,
          photoUrl,
          shopeeLink,
          shopeeCommentText
        });
      }
    } else {
      return res.status(400).json({ error: `Nền tảng ${targetChannel.platform} đang trong lộ trình tích hợp!` });
    }

    const saved = db.addPost({
      channelId: targetChannel.id,
      channelName: targetChannel.name,
      platform: targetChannel.platform,
      type: isReel ? 'reel' : 'post',
      typeLabel: isReel ? 'Thước phim Reel' : 'Bài viết',
      message,
      photoUrl: !isReel && uploadedFile ? `/uploads/${uploadedFile.filename}` : photoUrl || null,
      videoUrl: isReel && uploadedFile ? `/uploads/${uploadedFile.filename}` : videoUrl || null,
      permalink_url: result.permalink || null,
      shopeeLink: shopeeLink || null,
      fbPostId: result.postId || result.videoId,
      hasShopeeComment: Boolean(result.shopeeComment)
    });

    res.json({ success: true, post: saved, result });
  } catch (err) {
    console.error('Lỗi publish:', err.response?.data || err.message);
    res.status(500).json({ error: err.response?.data?.error?.message || err.message });
  }
});

// 6.1. Endpoint chuyên biệt: Đăng Thước phim Facebook Reels (Hỗ trợ gọi trực tiếp từ Xưởng Video / Comic Studio)
app.post('/api/facebook/publish-reel', upload.any(), async (req, res) => {
  try {
    const { message, description, videoUrl, shopeeLink, shopeeCommentText, channelId } = req.body;
    const uploadedFile = req.files?.[0] || req.file || null;
    const videoPath = uploadedFile ? uploadedFile.path : null;

    const channels = db.getChannels();
    const targetChannel = channelId
      ? channels.find((c) => c.id === channelId)
      : db.getActiveChannel();

    if (!targetChannel || targetChannel.platform !== 'facebook') {
      return res.status(400).json({ error: 'Không tìm thấy Fanpage Facebook hợp lệ để đăng Reel' });
    }

    const reelDesc = description || message || '';
    const result = await publishFacebookReel({
      pageId: targetChannel.pageId,
      pageToken: targetChannel.accessToken,
      videoPath,
      videoUrl,
      description: reelDesc,
      shopeeLink,
      shopeeCommentText
    });

    const saved = db.addPost({
      channelId: targetChannel.id,
      channelName: targetChannel.name,
      platform: 'facebook',
      type: 'reel',
      typeLabel: 'Thước phim Reel',
      message: reelDesc,
      videoUrl: uploadedFile ? `/uploads/${uploadedFile.filename}` : videoUrl || null,
      permalink_url: result.permalink || null,
      shopeeLink: shopeeLink || null,
      fbPostId: result.videoId,
      hasShopeeComment: Boolean(result.shopeeComment)
    });

    res.json({ success: true, post: saved, result });
  } catch (err) {
    console.error('Lỗi publish Facebook Reel:', err.response?.data || err.message);
    res.status(500).json({ error: err.response?.data?.error?.message || err.message });
  }
});

// 7. Lên lịch hẹn giờ
app.post('/api/posts/schedule', upload.any(), (req, res) => {
  try {
    const { message, photoUrl, videoUrl, shopeeLink, shopeeCommentText, scheduledTime, channelId, postType } = req.body;
    const uploadedFile = req.files?.[0] || req.file || null;
    const filePath = uploadedFile ? uploadedFile.path : null;
    const targetChannel = channelId ? db.getChannels().find((c) => c.id === channelId) : db.getActiveChannel();

    const isVideo = uploadedFile 
      ? (uploadedFile.mimetype?.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(uploadedFile.originalname))
      : Boolean(videoUrl);

    const isReel = postType === 'reel' || isVideo;

    const item = db.addScheduled({
      channelId: targetChannel?.id,
      channelName: targetChannel?.name,
      platform: targetChannel?.platform,
      postType: isReel ? 'reel' : 'post',
      message,
      photoPath: !isReel ? filePath : null,
      videoPath: isReel ? filePath : null,
      photoUrl: !isReel ? (uploadedFile ? `/uploads/${uploadedFile.filename}` : photoUrl) : null,
      videoUrl: isReel ? (uploadedFile ? `/uploads/${uploadedFile.filename}` : videoUrl) : null,
      shopeeLink,
      shopeeCommentText,
      scheduledTime
    });

    res.json({ success: true, scheduled: item });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/posts/scheduled', (req, res) => {
  const active = db.getActiveChannel();
  res.json({ scheduled: db.getScheduled(active?.id) });
});

// Cronjob đăng bài tự động
cron.schedule('* * * * *', async () => {
  const list = db.getScheduled();
  const channels = db.getChannels();
  const now = new Date();

  for (const item of list) {
    if (item.status === 'pending' && new Date(item.scheduledTime) <= now) {
      try {
        const targetChannel = channels.find((c) => c.id === item.channelId) || channels[0];
        if (targetChannel && targetChannel.platform === 'facebook') {
          let result = null;
          if (item.postType === 'reel') {
            result = await publishFacebookReel({
              pageId: targetChannel.pageId,
              pageToken: targetChannel.accessToken,
              videoPath: item.videoPath,
              videoUrl: item.videoUrl,
              description: item.message,
              shopeeLink: item.shopeeLink,
              shopeeCommentText: item.shopeeCommentText
            });
          } else {
            result = await publishFacebookPost({
              pageId: targetChannel.pageId,
              pageToken: targetChannel.accessToken,
              message: item.message,
              photoPath: item.photoPath,
              photoUrl: item.photoUrl,
              shopeeLink: item.shopeeLink,
              shopeeCommentText: item.shopeeCommentText
            });
          }

          db.updateScheduledStatus(item.id, 'published');
          db.addPost({
            channelId: targetChannel.id,
            channelName: targetChannel.name,
            platform: targetChannel.platform,
            type: item.postType || 'post',
            typeLabel: item.postType === 'reel' ? 'Thước phim Reel' : 'Bài viết',
            message: item.message,
            photoUrl: item.photoUrl,
            videoUrl: item.videoUrl,
            permalink_url: result.permalink || null,
            shopeeLink: item.shopeeLink,
            fbPostId: result.postId || result.videoId,
            hasShopeeComment: Boolean(result.shopeeComment),
            isScheduled: true
          });
        }
      } catch (err) {
        console.error(`Lỗi cronjob bài ${item.id}:`, err.message);
        db.updateScheduledStatus(item.id, 'failed', err.message);
      }
    }
  }
});

// 6. SỔ TAY GHI CHÚ TỰ DO & NHẬT KÝ ĐĂNG BÀI (Personal Freestyle Notes)
app.get('/api/notes', (req, res) => {
  try {
    const { platform } = req.query;
    const notes = db.getNotes(platform);
    res.json({ success: true, notes });
  } catch (err) {
    console.error('Lỗi lấy danh sách ghi chú:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notes', (req, res) => {
  try {
    const { title, content, platform, date, postUrl, tags, status, isPinned } = req.body;
    if (!title && !content) {
      return res.status(400).json({ error: 'Vui lòng nhập tiêu đề hoặc nội dung ghi chú' });
    }
    const note = db.addNote({
      title,
      content,
      platform,
      date,
      postUrl,
      tags,
      status,
      isPinned
    });
    res.json({ success: true, note });
  } catch (err) {
    console.error('Lỗi tạo ghi chú mới:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/notes/:id', (req, res) => {
  try {
    const updated = db.updateNote(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Không tìm thấy ghi chú' });
    }
    res.json({ success: true, note: updated });
  } catch (err) {
    console.error('Lỗi cập nhật ghi chú:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/notes/:id', (req, res) => {
  try {
    const remaining = db.deleteNote(req.params.id);
    res.json({ success: true, remaining });
  } catch (err) {
    console.error('Lỗi xóa ghi chú:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/notes/:id/pin', (req, res) => {
  try {
    const note = db.togglePinNote(req.params.id);
    if (!note) {
      return res.status(404).json({ error: 'Không tìm thấy ghi chú' });
    }
    res.json({ success: true, note });
  } catch (err) {
    console.error('Lỗi ghim ghi chú:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notes/import', (req, res) => {
  try {
    const { notes } = req.body;
    if (!Array.isArray(notes)) {
      return res.status(400).json({ error: 'Dữ liệu không hợp lệ, cần mảng ghi chú' });
    }
    const updated = db.importNotes(notes);
    res.json({ success: true, notes: updated });
  } catch (err) {
    console.error('Lỗi nhập ghi chú từ file:', err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`SocialHub Multi-Channel Server running on http://localhost:${PORT}`);
});
