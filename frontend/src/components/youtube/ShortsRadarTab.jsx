import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  Radar,
  RefreshCw,
  Flame,
  Sparkles,
  Play,
  ExternalLink,
  Download,
  Clock,
  MessageCircle,
  ThumbsUp,
  Eye,
  Plus,
  X,
  Copy,
  Check,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Youtube,
  TrendingUp,
  Music2,
  FileText,
  Upload,
  Link2,
  Film
} from 'lucide-react';
import { buildReupWebChatPrompt } from '../../utils/reupPromptHelper';

const REDDIT_TABS = [
  { id: 'positive', label: 'Tích cực & Chữa lành', emoji: '🌟', sub: 'MadeMeSmile · HumansBeingBros' },
  { id: 'curious', label: 'Kiến thức & Góc nhìn lạ', emoji: '🤯', sub: 'Damnthatsinteresting · NextFuckingLevel' },
  { id: 'science', label: 'Khoa học & Công nghệ', emoji: '🔬', sub: 'EducationalGifs · EngineeringPorn · BlackMagicFuckery · SpecializedTools' },
  { id: 'unexpected', label: 'Bất ngờ & Cái kết', emoji: '⚡', sub: 'Unexpected' },
  { id: 'pets', label: 'Thú cưng triệu view', emoji: '🐶', sub: 'aww · AnimalsBeingDerps' }
];

const SCRIPT_TONES = [
  { id: 'positive_story', label: '🌟 Tích cực kiểu Hùng Tích Cực' },
  { id: 'curious_fact', label: '🤯 Tò mò / Kiến thức lạ' },
  { id: 'funny_twist', label: '😂 Duyên dáng / Cú twist' }
];

function formatCompact(n) {
  const num = Number(n || 0);
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

function formatTimeAgo(iso) {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  if (diffMs < 0) return 'Vừa đăng';
  const hours = Math.floor(diffMs / 3600000);
  if (hours < 1) return 'Vừa xong';
  if (hours < 24) return `${hours}h trước`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ngày trước`;
  return new Date(iso).toLocaleDateString('vi-VN');
}

export default function ShortsRadarTab({ onNavigate, onSendToReupStudio }) {
  const [sourceTab, setSourceTab] = useState('reddit'); // 'reddit' | 'youtube' | 'custom'

  // Custom Link / MP4 Upload Tab state
  const [customMode, setCustomMode] = useState('mp4'); // 'mp4' | 'link'
  const [customUrl, setCustomUrl] = useState('');
  const [customResolving, setCustomResolving] = useState(false);
  const [customResolvedInfo, setCustomResolvedInfo] = useState(null);
  const [customTitle, setCustomTitle] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [customDuration, setCustomDuration] = useState(25);
  const [customTone, setCustomTone] = useState('positive_story');
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [customLoading, setCustomLoading] = useState(false);
  const [customError, setCustomError] = useState('');
  const [customResult, setCustomResult] = useState(null);
  const [customSavedNote, setCustomSavedNote] = useState(false);

  // Reddit state
  const [redditCat, setRedditCat] = useState('positive');
  const [redditItems, setRedditItems] = useState([]);
  const [redditLoading, setRedditLoading] = useState(false);
  const [redditError, setRedditError] = useState('');
  const [goldenOnly, setGoldenOnly] = useState(false); // 15-35s golden duration
  const [playingId, setPlayingId] = useState(null);

  // YouTube Outlier state
  const [watchlist, setWatchlist] = useState([]);
  const [selectedHandle, setSelectedHandle] = useState('all');
  const [ytVideos, setYtVideos] = useState([]);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState('');
  const [ytSort, setYtSort] = useState('outlier'); // 'outlier' | 'views' | 'newest'
  const [newHandle, setNewHandle] = useState('');
  const [newRegion, setNewRegion] = useState('US');
  const [addingHandle, setAddingHandle] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 9;

  // Script modal state
  const [activeClip, setActiveClip] = useState(null);
  const [scriptTone, setScriptTone] = useState('positive_story');
  const [scriptLoading, setScriptLoading] = useState(false);
  const [scriptResult, setScriptResult] = useState(null);
  const [scriptError, setScriptError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [savedToNote, setSavedToNote] = useState(false);

  const loadReddit = async (cat = redditCat, refresh = false) => {
    setRedditLoading(true);
    setRedditError('');
    setPlayingId(null);
    try {
      const res = await axios.get('/api/shorts-radar/reddit', {
        params: { category: cat, refresh }
      });
      setRedditItems(res.data?.items || []);
    } catch (err) {
      setRedditError(err.response?.data?.error || 'Không thể tải danh sách clip Reddit.');
    } finally {
      setRedditLoading(false);
    }
  };

  const loadYoutube = async (handle = selectedHandle, refresh = false) => {
    setYtLoading(true);
    setYtError('');
    try {
      const res = await axios.get('/api/shorts-radar/youtube', {
        params: { handle, refresh }
      });
      setWatchlist(res.data?.watchlist || []);
      setYtVideos(res.data?.videos || []);
    } catch (err) {
      setYtError(err.response?.data?.error || 'Không thể quét kênh YouTube.');
    } finally {
      setYtLoading(false);
    }
  };

  useEffect(() => {
    loadReddit(redditCat, false);
  }, [redditCat]);

  useEffect(() => {
    if (sourceTab === 'youtube' && ytVideos.length === 0 && !ytLoading) {
      loadYoutube(selectedHandle, false);
    }
  }, [sourceTab]);

  useEffect(() => {
    if (sourceTab === 'youtube') {
      loadYoutube(selectedHandle, false);
    }
  }, [selectedHandle]);

  useEffect(() => {
    setPage(1);
  }, [sourceTab, redditCat, goldenOnly, selectedHandle, ytSort]);

  const filteredReddit = useMemo(() => {
    if (!goldenOnly) return redditItems;
    return redditItems.filter((item) => item.durationSec >= 15 && item.durationSec <= 38);
  }, [redditItems, goldenOnly]);

  const sortedYoutube = useMemo(() => {
    const list = [...ytVideos];
    if (ytSort === 'views') {
      return list.sort((a, b) => b.views - a.views);
    }
    if (ytSort === 'newest') {
      return list.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
    }
    return list.sort((a, b) => (b.viralMultiplier - a.viralMultiplier) || (b.views - a.views));
  }, [ytVideos, ytSort]);

  const activeList = sourceTab === 'reddit' ? filteredReddit : sortedYoutube;
  const totalPages = Math.max(1, Math.ceil(activeList.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedList = activeList.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleAddChannel = async (e) => {
    e.preventDefault();
    if (!newHandle.trim()) return;
    setAddingHandle(true);
    try {
      const res = await axios.post('/api/shorts-radar/watchlist', {
        handle: newHandle.trim(),
        region: newRegion
      });
      setWatchlist(res.data?.watchlist || []);
      setNewHandle('');
      await loadYoutube('all', true);
      setSelectedHandle('all');
    } catch (err) {
      setYtError(err.response?.data?.error || 'Không thêm được kênh');
    } finally {
      setAddingHandle(false);
    }
  };

  const handleRemoveChannel = async (handle) => {
    try {
      const res = await axios.delete(`/api/shorts-radar/watchlist/${encodeURIComponent(handle)}`);
      setWatchlist(res.data?.watchlist || []);
      if (selectedHandle.toLowerCase() === handle.toLowerCase()) {
        setSelectedHandle('all');
      } else {
        loadYoutube(selectedHandle, true);
      }
    } catch (err) {
      setYtError(err.response?.data?.error || 'Lỗi xóa kênh');
    }
  };

  const openScriptGenerator = async (clip, toneOverride = scriptTone) => {
    setActiveClip(clip);
    setScriptLoading(true);
    setScriptError('');
    setScriptResult(null);
    setSavedToNote(false);
    try {
      const res = await axios.post('/api/shorts-radar/generate-script', {
        title: clip.title,
        source: clip.source,
        subreddit: clip.subreddit || '',
        durationSec: clip.durationSec || 25,
        postId: clip.source === 'reddit' ? clip.id : '',
        description: clip.description || '',
        tone: toneOverride,
        videoUrl: clip.videoUrl || ''
      });
      setScriptResult(res.data);
    } catch (err) {
      setScriptError(err.response?.data?.error || 'Không thể sinh kịch bản AI lúc này.');
    } finally {
      setScriptLoading(false);
    }
  };

  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const handleCopyClipPrompt = (clip, key, tone = scriptTone) => {
    const prompt = buildReupWebChatPrompt({
      title: clip.title || '',
      sourceLabel: clip.source === 'reddit' ? `Reddit r/${clip.subreddit}` : 'YouTube Shorts',
      durationSec: clip.durationSec || 25,
      url: clip.permalink || clip.url || '',
      videoUrl: clip.videoUrl || '',
      note: clip.description || '',
      tone
    });
    handleCopy(prompt, key);
  };

  const handleSaveToNotes = async () => {
    if (!activeClip || !scriptResult?.script) return;
    const sc = scriptResult.script;
    const noteBody = [
      `Nguồn: ${activeClip.source === 'reddit' ? `Reddit r/${activeClip.subreddit}` : `YouTube @${activeClip.channelHandle}`} (${activeClip.durationSec}s)`,
      activeClip.videoUrl ? `Link MP4: ${activeClip.videoUrl}` : '',
      `\n--- GỢI Ý TIÊU ĐỀ ---\n${(sc.titles || []).map((t, i) => `${i + 1}. ${t}`).join('\n')}`,
      `\n--- LỜI THUYẾT MINH ---\n${sc.fullScript}`,
      `\n--- PHỤ ĐỀ GIỮA MÀN HÌNH ---\n${(sc.subtitleCues || []).join('\n')}`,
      sc.commentQuestion ? `\n--- CÂU HỎI GHIM BÌNH LUẬN ---\n${sc.commentQuestion}` : ''
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await axios.post('/api/notes', {
        title: sc.titles?.[0] || activeClip.title,
        content: noteBody,
        platform: 'youtube',
        postUrl: activeClip.permalink || activeClip.url || '',
        tags: ['ShortsRadar', activeClip.source === 'reddit' ? `r/${activeClip.subreddit}` : `@${activeClip.channelHandle}`],
        status: 'idea'
      });
      setSavedToNote(true);
    } catch (err) {
      alert('Lỗi lưu Sổ Tay: ' + (err.response?.data?.error || err.message));
    }
  };

  // --- Tab 3: Custom Link / MP4 Handlers ---
  const handleSelectVideoFile = (file) => {
    if (!file) return;
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
    setCustomError('');
    setCustomResult(null);
    setCustomSavedNote(false);
  };

  const handleResolveCustomUrl = async () => {
    if (!customUrl.trim()) return;
    setCustomResolving(true);
    setCustomError('');
    try {
      const res = await axios.post('/api/shorts-radar/resolve-url', { url: customUrl.trim() });
      const info = res.data;
      setCustomResolvedInfo(info);
      if (info.title) setCustomTitle(info.title);
      if (info.description) setCustomNote(info.description);
      if (info.durationSec) setCustomDuration(info.durationSec);
    } catch (err) {
      setCustomError(err.response?.data?.error || 'Không thể đọc tự động link này — anh cứ nhập mô tả ngắn bên dưới nhé.');
    } finally {
      setCustomResolving(false);
    }
  };

  const handleRunCustomScript = async (e) => {
    if (e) e.preventDefault();
    setCustomError('');
    setCustomSavedNote(false);

    if (customMode === 'mp4') {
      if (!videoFile) {
        setCustomError('Vui lòng chọn hoặc kéo thả file video MP4/MOV trước.');
        return;
      }
      setCustomLoading(true);
      setCustomResult(null);
      try {
        const formData = new FormData();
        formData.append('video', videoFile);
        formData.append('title', customTitle.trim());
        formData.append('userNote', customNote.trim());
        formData.append('tone', customTone);

        const res = await axios.post('/api/shorts-radar/analyze-video', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        setCustomResult(res.data);
      } catch (err) {
        setCustomError(err.response?.data?.error || 'AI không thể phân tích video lúc này.');
      } finally {
        setCustomLoading(false);
      }
      return;
    }

    // Link / Text mode
    const effectiveTitle = customTitle.trim() || customNote.trim();
    if (!effectiveTitle) {
      setCustomError('Vui lòng nhập tiêu đề hoặc mô tả ngắn diễn biến clip.');
      return;
    }
    setCustomLoading(true);
    setCustomResult(null);
    try {
      const res = await axios.post('/api/shorts-radar/generate-script', {
        title: effectiveTitle,
        source: customResolvedInfo?.source || 'custom',
        subreddit: customResolvedInfo?.subreddit || '',
        postId: customResolvedInfo?.source === 'reddit' ? customResolvedInfo?.id : '',
        durationSec: Number(customDuration) || 25,
        description: customNote.trim(),
        tone: customTone,
        videoUrl: customResolvedInfo?.videoUrl || ''
      });
      setCustomResult(res.data);
    } catch (err) {
      setCustomError(err.response?.data?.error || 'Không thể sinh kịch bản lúc này.');
    } finally {
      setCustomLoading(false);
    }
  };

  const handleSaveCustomToNotes = async () => {
    if (!customResult?.script) return;
    const sc = customResult.script;
    const noteBody = [
      customUrl ? `Link gốc: ${customUrl}` : videoFile ? `File video: ${videoFile.name} (${customResult.durationSec || customDuration}s)` : '',
      sc.contextSummary ? `Bối cảnh: ${sc.contextSummary}` : '',
      `\n--- GỢI Ý TIÊU ĐỀ ---\n${(sc.titles || []).map((t, i) => `${i + 1}. ${t}`).join('\n')}`,
      `\n--- LỜI THUYẾT MINH ---\n${sc.fullScript}`,
      `\n--- PHỤ ĐỀ GIỮA MÀN HÌNH ---\n${(sc.subtitleCues || []).join('\n')}`,
      sc.commentQuestion ? `\n--- CÂU HỎI GHIM BÌNH LUẬN ---\n${sc.commentQuestion}` : ''
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await axios.post('/api/notes', {
        title: sc.titles?.[0] || customTitle || videoFile?.name || 'Ý tưởng Shorts mới',
        content: noteBody,
        platform: 'youtube',
        postUrl: customUrl || '',
        tags: ['ShortsRadar', customMode === 'mp4' ? 'VideoMP4' : (customResolvedInfo?.platformLabel || 'Custom')],
        status: 'idea'
      });
      setCustomSavedNote(true);
    } catch (err) {
      alert('Lỗi lưu Sổ Tay: ' + (err.response?.data?.error || err.message));
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. HEADER */}
      <div className="app-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-lg shadow-amber-500/25 shrink-0">
            <Radar className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Radar Săn Clip Shorts Viral
              </h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                View Việt Arbitrage
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Tự động lọc clip 15–45s sạch watermark từ Reddit & video đột biến (Outlier) trên YouTube, kèm AI viết sẵn kịch bản thuyết minh 25 giây.
            </p>
          </div>
        </div>

        {/* Source Switcher */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setSourceTab('reddit')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              sourceTab === 'reddit'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Reddit Video</span>
          </button>
          <button
            type="button"
            onClick={() => setSourceTab('youtube')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              sourceTab === 'youtube'
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Youtube className="w-3.5 h-3.5" />
            <span>Kênh Mẫu YouTube</span>
          </button>
          <button
            type="button"
            onClick={() => setSourceTab('custom')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              sourceTab === 'custom'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Tự Nhập / Thả MP4</span>
          </button>
        </div>
      </div>

      {/* 2. FILTER BAR OR CUSTOM STUDIO */}
      {sourceTab === 'custom' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Input Form */}
          <div className="lg:col-span-5 app-card p-5 space-y-4">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setCustomMode('mp4');
                  setCustomError('');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  customMode === 'mp4'
                    ? 'bg-white dark:bg-[#18233d] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Film className="w-3.5 h-3.5 text-amber-500" />
                <span>Thả Video MP4</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomMode('link');
                  setCustomError('');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  customMode === 'link'
                    ? 'bg-white dark:bg-[#18233d] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Link2 className="w-3.5 h-3.5 text-indigo-500" />
                <span>Dán Link / Mô Tả</span>
              </button>
            </div>

            <form onSubmit={handleRunCustomScript} className="space-y-4">
              {customMode === 'mp4' ? (
                <div className="space-y-3">
                  <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const f = e.dataTransfer.files?.[0];
                      if (f) handleSelectVideoFile(f);
                    }}
                    className="block rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-amber-500/70 bg-slate-50 dark:bg-slate-900/60 p-4 text-center cursor-pointer transition"
                  >
                    <input
                      type="file"
                      accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
                      className="hidden"
                      onChange={(e) => handleSelectVideoFile(e.target.files?.[0])}
                    />
                    {videoPreviewUrl ? (
                      <div className="space-y-2">
                        <video
                          src={videoPreviewUrl}
                          controls
                          className="w-full max-h-56 rounded-xl bg-black mx-auto object-contain"
                        />
                        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                          🎬 {videoFile?.name} ({((videoFile?.size || 0) / (1024 * 1024)).toFixed(1)} MB) · Bấm để đổi file
                        </div>
                      </div>
                    ) : (
                      <div className="py-5 space-y-2">
                        <div className="w-11 h-11 mx-auto rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                          <Upload className="w-5 h-5" />
                        </div>
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          Kéo thả video MP4 (Douyin / TikTok / X...) vào đây
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          AI tự cắt 6 khung hình từ đầu tới cuối để xem trực tiếp & viết thuyết minh
                        </div>
                      </div>
                    )}
                  </label>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Ghi chú thêm cho AI (không bắt buộc)
                    </label>
                    <textarea
                      rows={2}
                      value={customNote}
                      onChange={(e) => setCustomNote(e.target.value)}
                      placeholder="VD: Clip quay ở Nhật Bản, người đàn ông đang sửa chiếc đồng hồ cổ..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Đường dẫn video (YouTube / Reddit / Douyin / TikTok / X)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={customUrl}
                        onChange={(e) => setCustomUrl(e.target.value)}
                        placeholder="https://youtube.com/shorts/... hoặc reddit.com/r/..."
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={handleResolveCustomUrl}
                        disabled={customResolving || !customUrl.trim()}
                        className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {customResolving ? 'Đang đọc...' : 'Lấy tin'}
                      </button>
                    </div>
                    {customResolvedInfo && (
                      <div className="mt-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                        {customResolvedInfo.resolved
                          ? `✓ Đã lấy tự động từ ${customResolvedInfo.platformLabel} (${customResolvedInfo.durationSec}s)`
                          : `ℹ Nguồn ${customResolvedInfo.platformLabel}: anh gõ 1–2 câu tóm tắt clip bên dưới hoặc chuyển qua tab Thả Video MP4 nhé.`}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tiêu đề / Chủ đề clip
                    </label>
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="VD: Chú chó giữ cửa chờ chủ giữa trời mưa ở Nhật"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Mô tả nhanh diễn biến (tùy chọn)
                      </label>
                      <textarea
                        rows={2}
                        value={customNote}
                        onChange={(e) => setCustomNote(e.target.value)}
                        placeholder="Diễn biến chính hoặc cú twist ở cuối clip..."
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Thời lượng (giây)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={65}
                        value={customDuration}
                        onChange={(e) => setCustomDuration(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Tone Selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Phong cách thuyết minh
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SCRIPT_TONES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCustomTone(t.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                        customTone === t.id
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {customError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-500">
                  {customError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="submit"
                  disabled={customLoading}
                  className="sm:col-span-2 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-60 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {customLoading ? (
                    <>
                      <span className="w-4 h-4 rounded-full border-2 border-slate-950/30 border-t-slate-950 animate-spin" />
                      <span>
                        {customMode === 'mp4'
                          ? 'AI đang xem từng khung hình video...'
                          : 'AI đang biên kịch thuyết minh...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {customMode === 'mp4'
                          ? 'AI Xem Video MP4 & Viết Kịch Bản'
                          : 'AI Viết Kịch Bản Thuyết Minh 25s'}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const prompt = buildReupWebChatPrompt({
                      title: customTitle.trim() || customResolvedInfo?.title || '',
                      sourceLabel: customResolvedInfo?.platformLabel || (videoFile ? `File MP4: ${videoFile.name}` : 'Clip ngoài'),
                      durationSec: Number(customDuration) || 25,
                      url: customUrl.trim(),
                      videoUrl: customResolvedInfo?.videoUrl || '',
                      note: customNote.trim(),
                      tone: customTone
                    });
                    handleCopy(prompt, 'custom_web_prompt');
                  }}
                  title="Copy Prompt chuẩn Hùng Tích Cực để dán sang ChatGPT / Claude / Gemini Web"
                  className="py-3 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  {copiedKey === 'custom_web_prompt' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-emerald-600 dark:text-emerald-400">Đã Copy!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-amber-500" />
                      <span>Copy Prompt Web</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Right: Live Script Output Panel */}
          <div className="lg:col-span-7 app-card p-5 sm:p-6 flex flex-col justify-between">
            {customResult?.script ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Kịch bản thuyết minh sẵn sàng thu âm
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold">
                    {customResult.framesAnalyzed && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                        👁️ Đã xem {customResult.framesAnalyzed} khung hình · {customResult.durationSec}s
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      {customResult.model}
                    </span>
                  </div>
                </div>

                {customResult.script.contextSummary && (
                  <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs text-slate-700 dark:text-slate-200">
                    <span className="font-bold text-blue-600 dark:text-blue-400">AI nhận diện bối cảnh: </span>
                    {customResult.script.contextSummary}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    3 Gợi ý tiêu đề hút click
                  </div>
                  {(customResult.script.titles || []).map((t, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800"
                    >
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {i + 1}. {t}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(t, `ctitle-${i}`)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 cursor-pointer shrink-0"
                      >
                        {copiedKey === `ctitle-${i}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Lời thuyết minh thu âm
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(customResult.script.fullScript, 'cfull')}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'cfull' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === 'cfull' ? 'Đã copy' : 'Copy lời đọc'}</span>
                    </button>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                    {customResult.script.fullScript}
                  </div>
                </div>

                {Array.isArray(customResult.script.subtitleCues) && customResult.script.subtitleCues.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Phụ đề cắt nhịp giữa màn hình (4–7 từ/dòng)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(customResult.script.subtitleCues.join('\n'), 'csubs')}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'csubs' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === 'csubs' ? 'Đã copy' : 'Copy phụ đề'}</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-slate-950 text-white border border-slate-800">
                      {customResult.script.subtitleCues.map((line, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-semibold">
                          {line}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {customResult.script.bgmMood && `🎵 ${customResult.script.bgmMood}`}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {onSendToReupStudio && (videoFile || customResolvedInfo?.videoUrl) && (
                      <button
                        type="button"
                        onClick={() =>
                          onSendToReupStudio({
                            videoFile: videoFile || null,
                            videoUrl: !videoFile ? customResolvedInfo?.videoUrl || '' : '',
                            sourceLabel: videoFile?.name || customResolvedInfo?.platformLabel || 'Clip nguồn',
                            title: customResult.script.titles?.[0] || customTitle || '',
                            fullScript: customResult.script.fullScript || '',
                            subtitleCues: customResult.script.subtitleCues || [],
                            commentQuestion: customResult.script.commentQuestion || ''
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>Đưa sang Xưởng Dựng</span>
                      </button>
                    )}
                    {customSavedNote ? (
                      <button
                        type="button"
                        onClick={() => onNavigate && onNavigate('youtube-notes')}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Đã lưu · Mở Sổ Tay</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSaveCustomToNotes}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>Lưu vào Sổ Tay YouTube</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Xử lý mọi clip từ Douyin, TikTok, Xiaohongshu, X...
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
                  Chỉ cần kéo thả trực tiếp file MP4 (AI sẽ tự xem 6 khung hình theo trình tự để viết lời thuyết minh khớp cảnh) hoặc dán link lẻ bên trái để nhận ngay 3 tiêu đề, kịch bản 25s và phụ đề cắt nhịp giữa màn hình.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : sourceTab === 'reddit' ? (
        <div className="app-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {REDDIT_TABS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setRedditCat(cat.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                    redditCat === cat.id
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-amber-500/30'
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setGoldenOnly((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                  goldenOnly
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
                title="Chỉ lọc clip thời lượng vàng 15–38 giây dễ ăn đề xuất Shorts"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Chuẩn vàng 15–38s</span>
              </button>

              <button
                type="button"
                onClick={() => loadReddit(redditCat, true)}
                disabled={redditLoading}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${redditLoading ? 'animate-spin' : ''}`} />
                <span>Quét mới</span>
              </button>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>
              Nguồn: <b className="text-slate-700 dark:text-slate-200">{REDDIT_TABS.find((c) => c.id === redditCat)?.sub}</b> · Đã lọc bỏ ảnh tĩnh & NSFW, chỉ giữ video MP4 sạch watermark.
            </span>
            <span>Tìm thấy <b>{filteredReddit.length}</b> clip</span>
          </div>
        </div>
      ) : (
        <div className="app-card p-4 space-y-3.5">
          {/* Watchlist Channel Pills + Add Handle */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedHandle('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  selectedHandle === 'all'
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                Tất cả kênh ({watchlist.length})
              </button>
              {watchlist.map((ch) => (
                <div
                  key={ch.handle}
                  className={`inline-flex items-center rounded-xl border text-xs font-bold overflow-hidden ${
                    selectedHandle.toLowerCase() === ch.handle.toLowerCase()
                      ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/40'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedHandle(ch.handle)}
                    className="px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/5 transition cursor-pointer flex items-center gap-1.5"
                  >
                    <span className="text-[10px] px-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      {ch.region}
                    </span>
                    <span>@{ch.handle}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveChannel(ch.handle)}
                    className="px-1.5 py-1.5 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                    title="Bỏ theo dõi kênh này"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add New Channel Form */}
            <form onSubmit={handleAddChannel} className="flex items-center gap-1.5 shrink-0">
              <input
                type="text"
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                placeholder="Dán @handle hoặc link kênh..."
                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-500 w-48 sm:w-56"
              />
              <select
                value={newRegion}
                onChange={(e) => setNewRegion(e.target.value)}
                className="px-2 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <option value="US">US</option>
                <option value="VN">VN</option>
              </select>
              <button
                type="submit"
                disabled={addingHandle}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            </form>
          </div>

          {/* Sort & Refresh */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Sắp xếp:</span>
              {[
                { id: 'outlier', label: '🔥 Đột biến nhất (Outlier)' },
                { id: 'views', label: '👀 Nhiều view nhất' },
                { id: 'newest', label: '🕒 Mới đăng nhất' }
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setYtSort(s.id)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                    ytSort === s.id
                      ? 'bg-red-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => loadYoutube(selectedHandle, true)}
              disabled={ytLoading}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${ytLoading ? 'animate-spin' : ''}`} />
              <span>Quét lại YouTube</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. ERROR BANNER */}
      {sourceTab !== 'custom' && (sourceTab === 'reddit' ? redditError : ytError) && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-400 font-medium">
          {sourceTab === 'reddit' ? redditError : ytError}
        </div>
      )}

      {/* 4. CARDS GRID */}
      {sourceTab !== 'custom' && ((sourceTab === 'reddit' ? redditLoading : ytLoading) ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="app-card p-4 space-y-3 animate-pulse">
              <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 rounded bg-slate-200 dark:bg-slate-800 w-3/4" />
              <div className="h-3 rounded bg-slate-200 dark:bg-slate-800 w-1/2" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      ) : paginatedList.length === 0 ? (
        <div className="app-card p-12 text-center space-y-2">
          <Radar className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Chưa có clip nào khớp bộ lọc hiện tại
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Thử tắt lọc thời lượng 15–38s hoặc bấm Quét mới để lấy dữ liệu cập nhật.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {paginatedList.map((clip) => {
            const isReddit = clip.source === 'reddit';
            const isPlaying = playingId === clip.id;

            return (
              <div
                key={`${clip.source}-${clip.id}`}
                className="app-card overflow-hidden flex flex-col justify-between group"
              >
                {/* Media Preview */}
                <div>
                  <div className="relative h-48 bg-slate-950 overflow-hidden">
                    {isReddit && isPlaying ? (
                      <video
                        src={clip.videoUrl}
                        controls
                        autoPlay
                        loop
                        playsInline
                        className="w-full h-full object-contain bg-black"
                      />
                    ) : (
                      <>
                        {clip.thumbnail ? (
                          <img
                            src={clip.thumbnail}
                            alt={clip.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-500 text-xs">
                            Video {clip.durationSec}s
                          </div>
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                        {isReddit ? (
                          <button
                            type="button"
                            onClick={() => setPlayingId(clip.id)}
                            className="absolute inset-0 flex items-center justify-center cursor-pointer"
                            title="Xem thử video ngay tại đây"
                          >
                            <span className="w-12 h-12 rounded-full bg-amber-500/95 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-xl transition transform group-hover:scale-110">
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            </span>
                          </button>
                        ) : (
                          <a
                            href={clip.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="absolute inset-0 flex items-center justify-center"
                            title="Mở xem trên YouTube Shorts"
                          >
                            <span className="w-12 h-12 rounded-full bg-red-600/90 hover:bg-red-500 text-white flex items-center justify-center shadow-xl transition transform group-hover:scale-110">
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            </span>
                          </a>
                        )}
                      </>
                    )}

                    {/* Top Left Badge */}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 pointer-events-none">
                      {isReddit ? (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-black/70 text-amber-300 backdrop-blur-sm border border-white/10">
                          r/{clip.subreddit}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-black/70 text-white backdrop-blur-sm border border-white/10">
                          @{clip.channelHandle} · {clip.channelRegion}
                        </span>
                      )}

                      {!isReddit && clip.isOutlier && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-md flex items-center gap-0.5">
                          <TrendingUp className="w-3 h-3" />
                          x{clip.viralMultiplier}
                        </span>
                      )}
                    </div>

                    {/* Duration Pill */}
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-lg text-[10px] font-black bg-black/75 text-white backdrop-blur-sm pointer-events-none">
                      {clip.durationSec}s
                    </span>

                    {/* Bottom Quick Stats */}
                    {!isPlaying && (
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-bold text-white pointer-events-none">
                        {isReddit ? (
                          <span className="flex items-center gap-1 text-amber-300">
                            <ThumbsUp className="w-3.5 h-3.5" />
                            {formatCompact(clip.score)} upvote
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-emerald-300">
                            <Eye className="w-3.5 h-3.5" />
                            {formatCompact(clip.views)} views
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-slate-200">
                          <MessageCircle className="w-3.5 h-3.5" />
                          {formatCompact(clip.commentsCount)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Title & Meta */}
                  <div className="p-4 pb-3 space-y-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug min-h-[40px]">
                      {clip.title}
                    </h3>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{formatTimeAgo(clip.createdAt || clip.publishedAt)}</span>
                      {!isReddit && (
                        <span>
                          Trung vị kênh: <b>{formatCompact(clip.medianViews)}</b>
                        </span>
                      )}
                      {isReddit && clip.isVertical && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          Khung dọc 9:16
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="px-4 pb-4 pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openScriptGenerator(clip)}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Viết Kịch Bản 25s</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyClipPrompt(clip, `card-prompt-${clip.id}`)}
                    className="py-2.5 px-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold text-xs flex items-center gap-1 transition cursor-pointer shrink-0"
                    title="Copy Prompt sang ChatGPT / Claude / Gemini Web khi cần tự hỏi hoặc model bận"
                  >
                    {copiedKey === `card-prompt-${clip.id}` ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-emerald-600 dark:text-emerald-400">Đã Copy</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Prompt</span>
                      </>
                    )}
                  </button>

                  {isReddit && clip.videoUrl && (
                    <a
                      href={clip.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
                      title="Mở link MP4 gốc để tải về"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  )}

                  <a
                    href={clip.permalink || clip.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
                    title="Mở bài gốc"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      ))}

      {/* 5. PAGINATION */}
      {sourceTab !== 'custom' && activeList.length > PAGE_SIZE && (
        <div className="app-card px-5 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-500 dark:text-slate-400">
            Trang <b className="text-slate-900 dark:text-white">{safePage}</b> / {totalPages} · Tổng{' '}
            <b>{activeList.length}</b> clip
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Trước</span>
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            >
              <span>Sau</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 6. AI SCRIPT GENERATOR MODAL */}
      {activeClip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setActiveClip(null)}
            className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#0e1526] border border-slate-200 dark:border-white/10 shadow-2xl">
            {/* Modal Header */}
            <div className="sticky top-0 z-10 px-6 py-4 bg-white/95 dark:bg-[#0e1526]/95 backdrop-blur-md border-b border-slate-200 dark:border-white/10 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400">
                  <Sparkles className="w-4 h-4" />
                  <span>Biên Kịch Thuyết Minh Shorts 25s (AI)</span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1 line-clamp-2">
                  {activeClip.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveClip(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Tone Selector */}
              <div className="flex flex-wrap items-center gap-2">
                {SCRIPT_TONES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setScriptTone(t.id);
                      openScriptGenerator(activeClip, t.id);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      scriptTone === t.id
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {scriptLoading ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-8 h-8 mx-auto rounded-full border-2 border-amber-500/30 border-t-amber-500 animate-spin" />
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    AI đang xem khung hình video, đọc bình luận & viết kịch bản ~{activeClip.durationSec || 25} giây...
                  </div>
                </div>
              ) : scriptError ? (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-3">
                  <div className="text-xs text-rose-500 font-semibold">{scriptError}</div>
                  <button
                    type="button"
                    onClick={() => handleCopyClipPrompt(activeClip, 'modal-err-prompt')}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === 'modal-err-prompt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'modal-err-prompt' ? 'Đã Copy Prompt! Dán sang ChatGPT / Claude' : 'Copy Prompt sang Web Chat dùng tạm'}</span>
                  </button>
                </div>
              ) : scriptResult?.script ? (
                <>
                  {/* Context Summary */}
                  {scriptResult.script.contextSummary && (
                    <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs text-slate-700 dark:text-slate-200">
                      <span className="font-bold text-blue-600 dark:text-blue-400">Bối cảnh thật: </span>
                      {scriptResult.script.contextSummary}
                    </div>
                  )}

                  {/* 3 Title Suggestions */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      3 Gợi ý tiêu đề hút click
                    </div>
                    <div className="space-y-1.5">
                      {(scriptResult.script.titles || []).map((t, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800"
                        >
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {i + 1}. {t}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(t, `title-${i}`)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 transition cursor-pointer shrink-0"
                          >
                            {copiedKey === `title-${i}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Full Voiceover Script */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-amber-500" />
                        Lời thuyết minh thu âm (~{activeClip.durationSec || 25}s)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(scriptResult.script.fullScript, 'fullScript')}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'fullScript' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === 'fullScript' ? 'Đã copy' : 'Copy lời đọc'}</span>
                      </button>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                      {scriptResult.script.fullScript}
                    </div>
                  </div>

                  {/* Center-screen Subtitle Cues */}
                  {Array.isArray(scriptResult.script.subtitleCues) && scriptResult.script.subtitleCues.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Phụ đề cắt nhịp giữa màn hình (4–7 từ/dòng)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(scriptResult.script.subtitleCues.join('\n'), 'subs')}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === 'subs' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedKey === 'subs' ? 'Đã copy' : 'Copy phụ đề'}</span>
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 p-3.5 rounded-2xl bg-slate-950 text-white border border-slate-800">
                        {scriptResult.script.subtitleCues.map((line, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-semibold border border-white/10"
                          >
                            {line}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Extra tips */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {scriptResult.script.commentQuestion && (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                        <div className="font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                          💬 Ghim bình luận kéo tương tác
                        </div>
                        <div className="text-slate-700 dark:text-slate-200">
                          {scriptResult.script.commentQuestion}
                        </div>
                      </div>
                    )}
                    {scriptResult.script.bgmMood && (
                      <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20">
                        <div className="font-bold text-purple-600 dark:text-purple-400 mb-1 flex items-center gap-1">
                          <Music2 className="w-3.5 h-3.5" /> Gợi ý nhạc nền
                        </div>
                        <div className="text-slate-700 dark:text-slate-200">
                          {scriptResult.script.bgmMood}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Footer Actions */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {activeClip.videoUrl && (
                        <a
                          href={activeClip.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Tải MP4 gốc</span>
                        </a>
                      )}
                      <a
                        href={activeClip.permalink || activeClip.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Mở nguồn</span>
                      </a>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyClipPrompt(activeClip, 'modal-footer-prompt')}
                        className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        title="Copy Prompt sang ChatGPT / Claude / Gemini Web để viết phương án khác"
                      >
                        {copiedKey === 'modal-footer-prompt' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'modal-footer-prompt' ? 'Đã copy Prompt!' : 'Copy Prompt Web'}</span>
                      </button>

                      {onSendToReupStudio && activeClip.videoUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            const sc = scriptResult.script;
                            setActiveClip(null);
                            onSendToReupStudio({
                              videoUrl: activeClip.videoUrl,
                              sourceLabel: `Reddit r/${activeClip.subreddit}`,
                              title: sc.titles?.[0] || activeClip.title,
                              fullScript: sc.fullScript || '',
                              subtitleCues: sc.subtitleCues || [],
                              commentQuestion: sc.commentQuestion || ''
                            });
                          }}
                          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <Film className="w-3.5 h-3.5" />
                          <span>Đưa sang Xưởng Dựng</span>
                        </button>
                      )}
                      {savedToNote ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveClip(null);
                            if (onNavigate) onNavigate('youtube-notes');
                          }}
                          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Đã lưu · Mở Sổ Tay</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleSaveToNotes}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          <span>Lưu vào Sổ Tay YouTube</span>
                        </button>
                      )}
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
