import React, { useState } from 'react';
import axios from 'axios';
import {
  Orbit,
  Sparkles,
  Film,
  Plus,
  Trash2,
  Copy,
  Check,
  Loader2,
  FolderOpen,
  Image as ImageIcon,
  AlertCircle
} from 'lucide-react';

const PRESET_TOPICS = [
  'Điều gì xảy ra nếu Mặt Trăng biến mất?',
  'Điều gì xảy ra nếu Mặt Trời đột ngột tắt?',
  'Điều gì xảy ra nếu Trái Đất ngừng quay?',
  'Hố đen gần Trái Đất nhất nguy hiểm thế nào?'
];

const VISUAL_MODES = [
  { value: 'earth_moon', label: 'Trái Đất & Mặt Trăng' },
  { value: 'earth_only', label: 'Hành tinh Trái Đất' },
  { value: 'sun', label: 'Mặt Trời rực cháy' },
  { value: 'black_hole', label: 'Hố đen vũ trụ' }
];

const BGM_OPTIONS = [
  { value: 'deep_reflection', label: 'Vũ trụ sâu lắng (Deep Reflection)' },
  { value: 'emotional_crescendo', label: 'Kịch tính cao trào (Crescendo)' },
  { value: 'upbeat_shorts', label: 'Nhịp nhanh (Upbeat Shorts)' }
];

const INPUT_CLS =
  'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500';

export default function SpaceShortsStudioTab() {
  const [topic, setTopic] = useState(PRESET_TOPICS[0]);
  const [epTag, setEpTag] = useState('COSMOS');
  const [userNote, setUserNote] = useState('');

  const [thumbHook1, setThumbHook1] = useState('Điều gì xảy ra nếu');
  const [thumbHighlight, setThumbHighlight] = useState('MẶT TRĂNG BIẾN MẤT');
  const [thumbHook3, setThumbHook3] = useState('đột ngột ngay đêm nay?!');

  const [scenes, setScenes] = useState([
    {
      hudLabel: 'KHOẢNG CÁCH HIỆN TẠI',
      hudValue: '384.400 KM',
      visualMode: 'earth_moon',
      narration: 'Điều gì xảy ra nếu Mặt Trăng đột ngột biến mất ngay đêm nay?',
      imageFile: null
    },
    {
      hudLabel: 'THỦY TRIỀU ĐẠI DƯƠNG',
      hudValue: 'GIẢM 75% LẬP TỨC',
      visualMode: 'earth_only',
      narration: 'Ngay lập tức, thủy triều trên toàn bộ đại dương sẽ sụp đổ tới 75%, làm đảo lộn hệ sinh thái biển.',
      imageFile: null
    },
    {
      hudLabel: 'TỐC ĐỘ TỰ QUAY',
      hudValue: '1 NGÀY = 6-8 TIẾNG',
      visualMode: 'earth_only',
      narration: 'Không còn lực hãm của Mặt Trăng, Trái Đất quay nhanh hơn khiến một ngày rút ngắn chỉ còn 6 đến 8 tiếng kèm siêu bão.',
      imageFile: null
    }
  ]);

  const [ttsVoice, setTtsVoice] = useState('Hải Đăng');
  const [ttsSpeed, setTtsSpeed] = useState(1.05);
  const [bgmPreset, setBgmPreset] = useState('deep_reflection');

  const [ytTitle, setYtTitle] = useState('Điều gì xảy ra nếu MẶT TRĂNG BIẾN MẤT đột ngột ngay đêm nay?! 🌑 #Shorts');
  const [ytDescription, setYtDescription] = useState('');
  const [ytTags, setYtTags] = useState('Vũ Trụ Tối Giản, VuTruToiGian, vũ trụ, mặt trăng biến mất, Shorts');

  const [generating, setGenerating] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [renderResult, setRenderResult] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  const handleCopy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text || '');
      setCopiedField(key);
      setTimeout(() => setCopiedField(''), 1800);
    } catch {}
  };

  const handleGenerateScript = async () => {
    setGenerating(true);
    setErrorMsg('');
    try {
      const { data } = await axios.post('/api/youtube/generate-space-shorts-script', { topic, userNote });
      if (data?.thumbHook1) setThumbHook1(data.thumbHook1);
      if (data?.thumbHighlight) setThumbHighlight(data.thumbHighlight);
      if (data?.thumbHook3) setThumbHook3(data.thumbHook3);
      if (Array.isArray(data?.scenes)) {
        setScenes(data.scenes.map((s) => ({ ...s, imageFile: null })));
      }
      if (data?.ytTitle) setYtTitle(data.ytTitle);
      if (data?.ytDescription) setYtDescription(data.ytDescription);
      if (data?.ytTags) setYtTags(data.ytTags);
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Lỗi tạo kịch bản Vũ Trụ.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRender = async () => {
    if (!scenes.length) {
      setErrorMsg('Cần ít nhất 1 phân cảnh.');
      return;
    }
    setRendering(true);
    setErrorMsg('');
    setRenderResult(null);
    try {
      const formData = new FormData();
      formData.append('topic', topic);
      formData.append('epTag', epTag);
      formData.append('thumbHook1', thumbHook1);
      formData.append('thumbHighlight', thumbHighlight);
      formData.append('thumbHook3', thumbHook3);
      formData.append('ttsVoice', ttsVoice);
      formData.append('ttsSpeed', String(ttsSpeed));
      formData.append('bgmPreset', bgmPreset);
      formData.append('ytTitle', ytTitle);
      formData.append('ytDescription', ytDescription);
      formData.append('ytTags', ytTags);

      const cleanScenes = scenes.map((sc, idx) => {
        if (sc.imageFile) {
          formData.append(`scene_image_${idx}`, sc.imageFile);
        }
        return {
          hudLabel: sc.hudLabel,
          hudValue: sc.hudValue,
          visualMode: sc.visualMode,
          narration: sc.narration
        };
      });
      formData.append('scenes', JSON.stringify(cleanScenes));

      const { data } = await axios.post('/api/youtube/render-space-shorts', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 600000
      });
      setRenderResult(data);
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Render Vũ Trụ Tối Giản thất bại.');
    } finally {
      setRendering(false);
    }
  };

  const updateScene = (idx, patch) => {
    setScenes((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="app-card p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-sky-500/20 shrink-0">
            <Orbit className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Xưởng Vũ Trụ Tối Giản
              </h1>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300 border border-sky-500/30">
                @VuTruToiGian
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Telemetry HUD + Hành tinh 3D / Ảnh minh họa + Giọng Hải Đăng → lưu thẳng vào{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs">
                SocialHub/vutrutoigian/
              </code>
            </p>
          </div>
        </div>

        <button
          onClick={handleGenerateScript}
          disabled={generating}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition cursor-pointer shrink-0"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {generating ? 'Đang tạo kịch bản...' : 'Tự sinh Kịch bản & HUD'}
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700/60 text-rose-700 dark:text-rose-200 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Topic & Scenes */}
        <div className="lg:col-span-7 space-y-5">
          <div className="app-card p-5 space-y-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Chủ đề giả định khoa học
            </label>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className={INPUT_CLS}
              placeholder="Ví dụ: Điều gì xảy ra nếu Mặt Trăng biến mất?"
            />
            <div className="flex flex-wrap gap-2">
              {PRESET_TOPICS.map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setTopic(pt)}
                  className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-sky-500/15 text-slate-700 dark:text-slate-300 transition cursor-pointer"
                >
                  {pt}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Nhãn tập (EP.03 / COSMOS)</label>
                <input value={epTag} onChange={(e) => setEpTag(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Ghi chú thêm cho AI</label>
                <input value={userNote} onChange={(e) => setUserNote(e.target.value)} className={INPUT_CLS} placeholder="Nhấn mạnh số liệu..." />
              </div>
            </div>
          </div>

          <div className="app-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Các phân cảnh Telemetry HUD ({scenes.length})</h2>
              <button
                type="button"
                onClick={() =>
                  setScenes((p) => [
                    ...p,
                    { hudLabel: 'DỮ LIỆU MỚI', hudValue: 'THÔNG SỐ', visualMode: 'earth_only', narration: '', imageFile: null }
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-300 text-xs font-bold hover:bg-sky-500/25 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm cảnh
              </button>
            </div>

            <div className="space-y-4">
              {scenes.map((sc, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-sky-500">CẢNH #{idx + 1}</span>
                    {scenes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setScenes((p) => p.filter((_, i) => i !== idx))}
                        className="text-rose-500 hover:text-rose-400 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      value={sc.hudLabel}
                      onChange={(e) => updateScene(idx, { hudLabel: e.target.value })}
                      className={INPUT_CLS}
                      placeholder="Nhãn HUD (VD: THỦY TRIỀU)"
                    />
                    <input
                      value={sc.hudValue}
                      onChange={(e) => updateScene(idx, { hudValue: e.target.value })}
                      className={INPUT_CLS}
                      placeholder="Thông số (VD: GIẢM 75%)"
                    />
                    <select
                      value={sc.visualMode}
                      onChange={(e) => updateScene(idx, { visualMode: e.target.value })}
                      className={INPUT_CLS}
                    >
                      {VISUAL_MODES.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={sc.narration}
                    onChange={(e) => updateScene(idx, { narration: e.target.value })}
                    className={INPUT_CLS}
                    placeholder="Lời thuyết minh cho cảnh này..."
                  />
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Ảnh minh họa riêng (tùy chọn — bỏ trống sẽ tự vẽ hành tinh):</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => updateScene(idx, { imageFile: e.target.files?.[0] || null })}
                      className="text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Thumbnail Hook, Audio & Render */}
        <div className="lg:col-span-5 space-y-5">
          <div className="app-card p-5 space-y-3">
            <h2 className="text-sm font-bold">Thumbnail 3 dòng (1080×1920)</h2>
            <input value={thumbHook1} onChange={(e) => setThumbHook1(e.target.value)} className={INPUT_CLS} placeholder="Dòng 1 trắng" />
            <input value={thumbHighlight} onChange={(e) => setThumbHighlight(e.target.value)} className={INPUT_CLS} placeholder="Dòng 2 xanh phát sáng" />
            <input value={thumbHook3} onChange={(e) => setThumbHook3(e.target.value)} className={INPUT_CLS} placeholder="Dòng 3 vàng" />
          </div>

          <div className="app-card p-5 space-y-3">
            <h2 className="text-sm font-bold">Giọng đọc &amp; Nhạc nền</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Giọng VieNeu</label>
                <select value={ttsVoice} onChange={(e) => setTtsVoice(e.target.value)} className={INPUT_CLS}>
                  <option value="Hải Đăng">Hải Đăng (Khuyên dùng)</option>
                  <option value="Thiền Tâm Đức">Thiền Tâm Đức</option>
                  <option value="Phạm Tuyên">Phạm Tuyên</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Tốc độ ({ttsSpeed}x)</label>
                <input
                  type="number"
                  step="0.05"
                  min="0.85"
                  max="1.25"
                  value={ttsSpeed}
                  onChange={(e) => setTtsSpeed(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Nhạc nền</label>
              <select value={bgmPreset} onChange={(e) => setBgmPreset(e.target.value)} className={INPUT_CLS}>
                {BGM_OPTIONS.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="app-card p-5 space-y-3">
            <h2 className="text-sm font-bold">Thông tin đăng YouTube</h2>
            <input value={ytTitle} onChange={(e) => setYtTitle(e.target.value)} className={INPUT_CLS} placeholder="Tiêu đề Shorts" />
            <textarea rows={3} value={ytDescription} onChange={(e) => setYtDescription(e.target.value)} className={INPUT_CLS} placeholder="Mô tả..." />
            <input value={ytTags} onChange={(e) => setYtTags(e.target.value)} className={INPUT_CLS} placeholder="Tags..." />
          </div>

          <button
            onClick={handleRender}
            disabled={rendering}
            className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 disabled:opacity-60 text-white font-extrabold text-sm shadow-lg shadow-sky-500/25 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {rendering ? <Loader2 className="w-5 h-5 animate-spin" /> : <Film className="w-5 h-5" />}
            {rendering ? 'Đang render Vũ Trụ Tối Giản...' : 'Xuất Video & Thumbnail Vũ Trụ Tối Giản'}
          </button>

          {renderResult && (
            <div className="app-card p-5 space-y-4 border-emerald-500/40">
              <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <FolderOpen className="w-4 h-4" /> Đã lưu vào: {renderResult.archiveDir}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('dir', renderResult.archiveDir)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {copiedField === 'dir' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy path
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <video src={renderResult.videoUrl} controls className="w-full rounded-xl border border-slate-700 bg-black aspect-[9/16]" />
                <img src={renderResult.thumbnailUrl} alt="Thumbnail" className="w-full rounded-xl border border-slate-700 object-cover aspect-[9/16]" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
