import React, { useState } from 'react';
import axios from 'axios';
import {
  Gamepad2,
  Radar,
  Sparkles,
  Film,
  Upload,
  Copy,
  Check,
  Loader2,
  FolderOpen,
  Image as ImageIcon,
  Volume2,
  Music,
  AlertCircle
} from 'lucide-react';

const PRESET_GAMES = ['GTA', 'Brickadia', 'Teardown', 'Minecraft', 'BeamNG'];

const VOICE_OPTIONS = [
  'Hải Đăng',
  'Đoan Ngọc',
  'Thanh Phong',
  'Thùy Dương',
  'Bích Trâm',
  'Hữu Thiện',
  'Minh Quân',
  'Ngọc Huyền'
];

const BGM_OPTIONS = [
  { value: 'upbeat_shorts', label: 'Sôi động / Tấu hài (Upbeat Shorts)' },
  { value: 'emotional_crescendo', label: 'Kịch tính / Cao trào (Crescendo)' },
  { value: 'warm_acoustic', label: 'Nhẹ nhàng (Warm Acoustic)' }
];

function inferGameFromClip(clip) {
  const text = `${clip?.subreddit || ''} ${clip?.title || ''}`.toLowerCase();
  if (text.includes('gta')) return 'GTA';
  if (text.includes('brickadia')) return 'Brickadia';
  if (text.includes('teardown')) return 'Teardown';
  if (text.includes('minecraft')) return 'Minecraft';
  if (text.includes('beamng')) return 'BeamNG';
  return clip?.subreddit && clip.subreddit !== 'GamePhysics' ? clip.subreddit : 'Game Vật Lý';
}

export default function GameShortsStudioTab() {
  // Radar discovery state
  const [clips, setClips] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [selectedClip, setSelectedClip] = useState(null);

  // Source video state
  const [videoUrl, setVideoUrl] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [clipTitle, setClipTitle] = useState('');
  const [durationSec, setDurationSec] = useState(30);

  // Creative & branding state
  const [gameName, setGameName] = useState('GTA');
  const [brandName, setBrandName] = useState('ONIS BANKAI');
  const [userNote, setUserNote] = useState('');
  const [hookLine1, setHookLine1] = useState('Khi nhân vật trong GTA');
  const [hookLine2Red, setHookLine2Red] = useState('GẶP PHA KHÓ ĐỠ');
  const [hookLine3, setHookLine3] = useState('ngay trên màn hình?');
  const [scriptText, setScriptText] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [ytDescription, setYtDescription] = useState('');
  const [ytTags, setYtTags] = useState('Onis Bankai, Shorts, YouTube Shorts, GTA, gaming shorts');

  // Audio & subtitle state
  const [ttsVoice, setTtsVoice] = useState('Hải Đăng');
  const [ttsSpeed, setTtsSpeed] = useState(1.0);
  const [bgmPreset, setBgmPreset] = useState('upbeat_shorts');
  const [bgmVolume, setBgmVolume] = useState(0.15);
  const [originalAudioVol, setOriginalAudioVol] = useState(0.25);

  // Execution & output state
  const [generatingScript, setGeneratingScript] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [renderResult, setRenderResult] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  const handleCopy = async (key, text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(''), 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleScanGamingClips = async () => {
    setScanning(true);
    setErrorMsg('');
    try {
      const { data } = await axios.get('/api/shorts-radar/reddit', {
        params: { category: 'gaming', limit: 12 }
      });
      const list = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      setClips(list);
      if (list.length === 0) {
        setErrorMsg('Chưa tìm thấy clip game phù hợp lúc này, bạn có thể dán URL hoặc tải file MP4 trực tiếp.');
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Không quét được Radar clip game.');
    } finally {
      setScanning(false);
    }
  };

  const handlePickClip = (clip) => {
    setSelectedClip(clip);
    setVideoFile(null);
    setVideoUrl(clip.videoUrl || clip.mediaUrl || clip.url || '');
    setClipTitle(clip.title || '');
    if (clip.duration) {
      setDurationSec(Math.round(Number(clip.duration)));
    }
    const guessedGame = inferGameFromClip(clip);
    setGameName(guessedGame);
    setHookLine1(`Khi nhân vật trong ${guessedGame}`);
  };

  const handleGenerateScript = async () => {
    setGeneratingScript(true);
    setErrorMsg('');
    try {
      const { data } = await axios.post('/api/youtube/game-script', {
        title: clipTitle || `${gameName} viral moment`,
        gameName,
        durationSec: Number(durationSec) || 30,
        userNote
      });
      if (data?.hookLine1) setHookLine1(data.hookLine1);
      if (data?.hookLine2Red) setHookLine2Red(data.hookLine2Red);
      if (data?.hookLine3) setHookLine3(data.hookLine3);
      if (data?.fullScript) setScriptText(data.fullScript);
      if (data?.ytTitle) setYtTitle(data.ytTitle);
      if (data?.ytDescription) setYtDescription(data.ytDescription);
      if (data?.ytTags) setYtTags(data.ytTags);
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Lỗi tạo kịch bản Game Shorts.');
    } finally {
      setGeneratingScript(false);
    }
  };

  const handleRenderGameShorts = async () => {
    if (!videoFile && !videoUrl.trim()) {
      setErrorMsg('Vui lòng chọn clip từ Radar, dán URL video hoặc tải lên 1 file MP4 gốc.');
      return;
    }
    if (!scriptText.trim()) {
      setErrorMsg('Vui lòng nhập hoặc bấm "Tự sinh Hook + Lời thoại" trước khi render.');
      return;
    }

    setRendering(true);
    setErrorMsg('');
    setRenderResult(null);

    try {
      const formData = new FormData();
      if (videoFile) {
        formData.append('video', videoFile);
      } else {
        formData.append('videoUrl', videoUrl.trim());
      }
      formData.append('scriptText', scriptText);
      formData.append('gameName', gameName.trim() || 'Game');
      formData.append('brandName', brandName.trim() || 'ONIS BANKAI');
      formData.append('hookLine1', hookLine1);
      formData.append('hookLine2Red', hookLine2Red);
      formData.append('hookLine3', hookLine3);
      formData.append('hookDurationSec', '1.0');
      formData.append('ttsVoice', ttsVoice);
      formData.append('ttsSpeed', String(ttsSpeed));
      formData.append('bgmPreset', bgmPreset);
      formData.append('bgmVolume', String(bgmVolume));
      formData.append('originalAudioVol', String(originalAudioVol));
      formData.append('ytTitle', ytTitle);
      formData.append('ytDescription', ytDescription);
      formData.append('ytTags', ytTags);

      const { data } = await axios.post('/api/youtube/render-game-shorts', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 600000
      });
      setRenderResult(data);
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Render Game Shorts thất bại.');
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
            <Gamepad2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">Xưởng Game Shorts</h1>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                ONIS BANKAI
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              1 clip gốc duy nhất • Hook Card 1s phía dưới (không che gameplay) • Thumbnail 1080×1920 + file .md vào{' '}
              <code className="text-slate-300">SocialHub/onisbankai/</code>
            </p>
          </div>
        </div>

        <button
          onClick={handleScanGamingClips}
          disabled={scanning}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-sm font-semibold transition cursor-pointer"
        >
          {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Radar className="w-4 h-4" />}
          {scanning ? 'Đang quét Radar Game...' : 'Quét Clip Game (Reddit Radar)'}
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-950/60 border border-rose-700/60 text-rose-200 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Radar clip picker strip */}
      {clips.length > 0 && (
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">
              Clip game từ Radar ({clips.length}) — bấm chọn 1 clip gốc
            </h2>
            <span className="text-xs text-slate-400">Không ghép chắp vá nhiều clip</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-64 overflow-y-auto pr-1">
            {clips.map((c, idx) => {
              const isSelected = selectedClip?.id === c.id && selectedClip?.title === c.title;
              return (
                <button
                  key={`${c.id || idx}`}
                  type="button"
                  onClick={() => handlePickClip(c)}
                  className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'bg-rose-500/15 border-rose-500 text-white'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-600 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                    <span className="font-semibold text-indigo-300">r/{c.subreddit || 'GamePhysics'}</span>
                    <span>{c.duration ? `${Math.round(c.duration)}s` : 'Clip'}</span>
                  </div>
                  <p className="text-xs font-medium line-clamp-2">{c.title}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main 2-column studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column: Source + Hook + Audio */}
        <div className="lg:col-span-5 space-y-5">
          {/* Source card */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold flex items-center gap-2 text-slate-200">
              <Upload className="w-4 h-4 text-rose-400" />
              1. Nguồn Video Game Gốc
            </h2>

            <div>
              <label className="block text-xs text-slate-400 mb-1">URL Video (MP4 / Reddit fallback)</label>
              <input
                type="text"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://v.redd.it/.../DASH_720.mp4"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Hoặc tải file MP4 từ máy</label>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setVideoFile(f);
                  if (f && !clipTitle) setClipTitle(f.name.replace(/\.[^.]+$/, ''));
                }}
                className="w-full text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Mô tả ngắn nội dung clip</label>
              <input
                type="text"
                value={clipTitle}
                onChange={(e) => setClipTitle(e.target.value)}
                placeholder="VD: NPC tập xà đơn bay thẳng lên trời trong GTA"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Tên Game (bắt buộc nêu rõ)</label>
                <input
                  type="text"
                  value={gameName}
                  onChange={(e) => setGameName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Badge Kênh</label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_GAMES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGameName(g)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer transition ${
                    gameName === g
                      ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Hook Card 3-line editor */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-200">2. Hook Card 1s (Dưới video 16:9)</h2>
              <button
                type="button"
                onClick={handleGenerateScript}
                disabled={generatingScript}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {generatingScript ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Tự sinh Hook &amp; Thoại
              </button>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Dòng 1 (Trắng)</label>
              <input
                type="text"
                value={hookLine1}
                onChange={(e) => setHookLine1(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] text-rose-400 font-medium mb-1">Dòng 2 (Đỏ nổi bật — nhấn tâm)</label>
              <input
                type="text"
                value={hookLine2Red}
                onChange={(e) => setHookLine2Red(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-rose-800/60 text-rose-300 font-bold text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Dòng 3 (Trắng)</label>
              <input
                type="text"
                value={hookLine3}
                onChange={(e) => setHookLine3(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Gợi ý thêm cho AI (tuỳ chọn)</label>
              <input
                type="text"
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                placeholder="VD: nhấn mạnh đoạn cuối nhân vật bay ra khỏi bản đồ"
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs"
              />
            </div>
          </div>

          {/* Audio controls */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-semibold flex items-center gap-2 text-slate-200">
              <Volume2 className="w-4 h-4 text-emerald-400" />
              3. Giọng đọc VieNeu &amp; Nhạc nền
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Giọng đọc</label>
                <select
                  value={ttsVoice}
                  onChange={(e) => setTtsVoice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Tốc độ đọc ({ttsSpeed}x)</label>
                <input
                  type="range"
                  min="0.85"
                  max="1.25"
                  step="0.05"
                  value={ttsSpeed}
                  onChange={(e) => setTtsSpeed(Number(e.target.value))}
                  className="w-full mt-2 accent-rose-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1">
                <Music className="w-3.5 h-3.5" /> Nhạc nền BGM
              </label>
              <select
                value={bgmPreset}
                onChange={(e) => setBgmPreset(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm"
              >
                {BGM_OPTIONS.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs text-slate-400">
              <div>
                Âm lượng BGM: <span className="text-slate-200">{Math.round(bgmVolume * 100)}%</span>
                <input
                  type="range"
                  min="0"
                  max="0.5"
                  step="0.05"
                  value={bgmVolume}
                  onChange={(e) => setBgmVolume(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
              <div>
                Âm thanh game gốc: <span className="text-slate-200">{Math.round(originalAudioVol * 100)}%</span>
                <input
                  type="range"
                  min="0"
                  max="0.8"
                  step="0.05"
                  value={originalAudioVol}
                  onChange={(e) => setOriginalAudioVol(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Script + Metadata + Render & Preview */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-200">
                4. Lời thoại thuyết minh &amp; Thông tin đăng YouTube
              </h2>
              <button
                type="button"
                onClick={handleRenderGameShorts}
                disabled={rendering}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-sm font-bold shadow-lg shadow-rose-950/40 cursor-pointer transition"
              >
                {rendering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4" />}
                {rendering ? 'Đang dựng Video + Thumb...' : 'Render Game Shorts + Thumb + MD'}
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Kịch bản thuyết minh (mỗi dòng 1 câu, nhớ nêu rõ tên game để người xem không nhầm đời thực)
              </label>
              <textarea
                rows={5}
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                placeholder="Bấm 'Tự sinh Hook & Thoại' hoặc tự viết lời bình luận tấu hài cho clip..."
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm leading-relaxed focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="space-y-3 pt-1 border-t border-slate-800/80">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-400">Tiêu đề YouTube Shorts</label>
                  <button
                    type="button"
                    onClick={() => handleCopy('title', ytTitle)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    {copiedField === 'title' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <input
                  type="text"
                  value={ytTitle}
                  onChange={(e) => setYtTitle(e.target.value)}
                  placeholder="Tiêu đề có tên game + #Shorts"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-400">Mô tả (Description)</label>
                  <button
                    type="button"
                    onClick={() => handleCopy('desc', ytDescription)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    {copiedField === 'desc' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={ytDescription}
                  onChange={(e) => setYtDescription(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs leading-relaxed"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-400">Thẻ Tags</label>
                  <button
                    type="button"
                    onClick={() => handleCopy('tags', ytTags)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    {copiedField === 'tags' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <input
                  type="text"
                  value={ytTags}
                  onChange={(e) => setYtTags(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Output preview */}
          {renderResult && (
            <div className="bg-slate-900/90 border border-emerald-700/50 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                  <Check className="w-4 h-4" />
                  Xuất xưởng thành công ({renderResult.duration?.toFixed?.(1) || renderResult.duration}s)
                </div>
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                  <span>{renderResult.archiveDir}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-rose-400" /> Video Shorts 1080×1920
                  </div>
                  <video
                    src={renderResult.videoUrl}
                    controls
                    className="w-full max-w-[260px] rounded-xl border border-slate-700 bg-black"
                  />
                </div>

                {renderResult.thumbnailUrl && (
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-amber-400" /> Thumbnail 1080×1920
                    </div>
                    <img
                      src={renderResult.thumbnailUrl}
                      alt="Game Shorts Thumbnail"
                      className="w-full max-w-[260px] rounded-xl border border-slate-700"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
