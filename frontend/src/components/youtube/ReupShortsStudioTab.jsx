import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import {
  Clapperboard,
  Upload,
  Sparkles,
  Mic,
  Square,
  Volume2,
  Sliders,
  Download,
  Youtube,
  CheckCircle2,
  AlertCircle,
  Trash2,
  FlipHorizontal2,
  Type,
  Music2,
  Radar,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  ClipboardPaste,
  Plus,
  X
} from 'lucide-react';
import ShortsRadarTab from './ShortsRadarTab';
import { buildReupWebChatPrompt, parseWebChatScriptOutput } from '../../utils/reupPromptHelper';

const AI_VOICES = [
  { id: 'vi-VN-NamMinhNeural', label: '🇻🇳 Nam Minh (Nam Trẻ · Sắc nét)' },
  { id: 'vi-VN-HoaiMyNeural', label: '🇻🇳 Hoài My (Nữ Trẻ · Truyền cảm)' },
  { id: 'en-US-GuyNeural', label: '🇺🇸 Guy (English Male · Story)' },
  { id: 'en-US-ChristopherNeural', label: '🇺🇸 Christopher (English Deep)' },
  { id: 'en-GB-RyanNeural', label: '🇬🇧 Ryan (UK Male · Calm)' }
];

const BGM_OPTIONS = [
  { id: 'upbeat_shorts', label: '🔥 Upbeat Shorts (126 BPM · Nhịp nhanh cuốn ★)' },
  { id: 'none', label: 'Không nhạc nền (Chỉ giọng đọc)' },
  { id: 'warm_acoustic', label: 'Warm Acoustic (Ấm áp)' },
  { id: 'nostalgic_piano', label: 'Nostalgic Piano (Cảm xúc)' },
  { id: 'deep_reflection', label: 'Deep Reflection (Trầm lắng)' },
  { id: 'emotional_crescendo', label: 'Emotional Crescendo (Cao trào)' }
];

const CAPTION_STYLES = [
  { id: 'white_bold', label: 'Trắng Nét Hùng Tích Cực ★' },
  { id: 'yellow_bold', label: 'Vàng Rực Viền Đậm' },
  { id: 'boxed_dark', label: 'Nền Hộp Tối Hiện Đại' }
];

const COLOR_MASKS = [
  { id: 'amber_channel', label: '🌟 Vàng Ấm Kênh ★' },
  { id: 'teal_cinematic', label: '🎬 Xanh Teal Hiện Đại' },
  { id: 'dark_film', label: '🎞️ Tối Điện Ảnh' },
  { id: 'none', label: 'Màu gốc clip' }
];

const VOICE_RATES = [
  { id: '+0%', label: 'Chuẩn (1.0x)' },
  { id: '+5%', label: 'Nhịp vừa (+5%)' },
  { id: '+10%', label: 'Nhanh cuốn (+10% ★)' },
  { id: '+14%', label: 'Cực nhanh (+14%)' },
  { id: '-4%', label: 'Chậm sâu (-4%)' }
];

function autoSplitCues(text, maxWords = 6) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const clauses = clean.split(/(?<=[.,!?;:…])\s+/).filter(Boolean);
  const out = [];
  for (const clause of clauses) {
    const words = clause.split(' ');
    if (words.length <= maxWords) {
      out.push(clause);
    } else {
      for (let i = 0; i < words.length; i += maxWords) {
        out.push(words.slice(i, i + maxWords).join(' '));
      }
    }
  }
  return out;
}

export default function ReupShortsStudioTab({ prefill, onNavigate, status }) {
  // Active sub-tab inside Xưởng Reup Video Thuyết Minh: 'studio' | 'radar'
  const [activeView, setActiveView] = useState('studio');
  const [internalPrefill, setInternalPrefill] = useState(null);

  // Video source state
  const [videoFile, setVideoFile] = useState(null);
  const [remoteVideoUrl, setRemoteVideoUrl] = useState('');
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');

  // Script & Subtitles
  const [videoTitle, setVideoTitle] = useState('');
  const [fullScript, setFullScript] = useState('');
  const [subtitleText, setSubtitleText] = useState('');
  const [aiTone, setAiTone] = useState('positive_story');
  const [analyzing, setAnalyzing] = useState(false);
  const [copiedWebPrompt, setCopiedWebPrompt] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedWebText, setPastedWebText] = useState('');

  // Voice Mode & Built-in Mic Recorder
  const [voiceMode, setVoiceMode] = useState('vieneu'); // 'vieneu' | 'vieneu_clone' | 'recorded_audio' | 'ai_voice'
  const [vieneuVoices, setVieneuVoices] = useState([
    { id: 'Thiện Minh', label: '⭐ Thiện Minh — Nam · Bắc · Kể chuyện' },
    { id: 'Adam bựa', label: '⭐ Adam bựa — Nam · Bắc · Tự nhiên giải trí' },
    { id: 'Hải Đăng', label: '⭐ Hải Đăng — Nam · Bắc · Tự nhiên' },
    { id: 'Thiền Tâm Đức', label: '⭐ Thiền Tâm Đức — Nam · Bắc · Trầm ấm kể chuyện' },
    { id: 'Trúc Ly', label: '⭐ Trúc Ly — Nữ · Bắc · Tự nhiên' },
    { id: 'Thùy Dung', label: '⭐ Thùy Dung — Nữ · Nam · Tin tức' }
  ]);
  const [vieneuVoiceName, setVieneuVoiceName] = useState('Hải Đăng');
  const [previewingVieneu, setPreviewingVieneu] = useState(false);
  const [vieneuPreviewUrl, setVieneuPreviewUrl] = useState('');
  const [refAudioBlob, setRefAudioBlob] = useState(null);
  const [refAudioUrl, setRefAudioUrl] = useState('');
  const [voiceName, setVoiceName] = useState('vi-VN-NamMinhNeural');
  const [voiceRate, setVoiceRate] = useState('+10%');
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordTarget, setRecordTarget] = useState('full'); // 'full' | 'clone_sample'
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const previewAudioRef = useRef(null);

  // Visual & Audio Polish (Hung Tich Cuc / Ngo Quanh The Gioi signature controls)
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [subtitlePosition, setSubtitlePosition] = useState('center'); // 'center' | 'bottom'
  const [subtitleFontSize, setSubtitleFontSize] = useState(62);
  const [captionStyle, setCaptionStyle] = useState('white_bold');
  const [blurTopPct, setBlurTopPct] = useState(0);
  const [blurBottomPct, setBlurBottomPct] = useState(0);
  const [spotBlurs, setSpotBlurs] = useState([]); // [{ id, xPct, yPct, wPct, hPct, startSec, endSec }]
  const [activeBlurId, setActiveBlurId] = useState('');
  const previewBoxRef = useRef(null);
  const blurDragRef = useRef(null);
  const [maskBarStyle, setMaskBarStyle] = useState('blur'); // 'blur' | 'dark_bar'
  const [colorMask, setColorMask] = useState('amber_channel');
  const [brandWatermark, setBrandWatermark] = useState('@NgoQuanhTheGioi');
  const [videoSpeed, setVideoSpeed] = useState(1.03);
  const [flipHorizontal, setFlipHorizontal] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(104);
  const [originalAudioVolume, setOriginalAudioVolume] = useState(0);
  const [bgmPreset, setBgmPreset] = useState('upbeat_shorts');
  const [customBgmFile, setCustomBgmFile] = useState(null);
  const [bgmVolume, setBgmVolume] = useState(0.22);

  // Render & Upload state
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState('');
  const [renderResult, setRenderResult] = useState(null);

  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadPrivacy, setUploadPrivacy] = useState('public');
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [uploadError, setUploadError] = useState('');

  // Consume prefill coming from Radar (external or internal sub-tab)
  const effectivePrefill = internalPrefill || prefill;
  useEffect(() => {
    if (!effectivePrefill) return;
    if (effectivePrefill.videoUrl) {
      setRemoteVideoUrl(effectivePrefill.videoUrl);
      setVideoPreviewUrl(effectivePrefill.videoUrl);
      setVideoFile(null);
    }
    if (effectivePrefill.videoFile) {
      const localUrl = URL.createObjectURL(effectivePrefill.videoFile);
      setVideoFile(effectivePrefill.videoFile);
      setVideoPreviewUrl(localUrl);
      setRemoteVideoUrl('');
    }
    if (effectivePrefill.sourceLabel) setSourceLabel(effectivePrefill.sourceLabel);
    if (effectivePrefill.title) setVideoTitle(effectivePrefill.title);
    if (effectivePrefill.fullScript) setFullScript(effectivePrefill.fullScript);
    if (Array.isArray(effectivePrefill.subtitleCues) && effectivePrefill.subtitleCues.length > 0) {
      setSubtitleText(effectivePrefill.subtitleCues.join('\n'));
    } else if (effectivePrefill.fullScript) {
      setSubtitleText(autoSplitCues(effectivePrefill.fullScript).join('\n'));
    }
    if (effectivePrefill.commentQuestion) {
      setUploadDescription(effectivePrefill.commentQuestion);
    }
    setRenderResult(null);
    setUploadResult(null);
  }, [effectivePrefill]);

  useEffect(() => {
    axios
      .get('/api/youtube/vieneu-voices')
      .then((res) => {
        if (Array.isArray(res.data?.voices) && res.data.voices.length > 0) {
          setVieneuVoices(res.data.voices);
        }
      })
      .catch(() => {});

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    const onPointerMove = (e) => {
      const drag = blurDragRef.current;
      const container = previewBoxRef.current;
      if (!drag || !container) return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;
      const o = drag.orig;

      let { xPct, yPct, wPct, hPct } = o;
      const minW = 10;
      const minH = 4;

      if (drag.mode === 'move') {
        xPct = Math.max(0, Math.min(100 - wPct, o.xPct + dxPct));
        yPct = Math.max(0, Math.min(100 - hPct, o.yPct + dyPct));
      } else {
        if (drag.mode.includes('e')) {
          wPct = Math.max(minW, Math.min(100 - o.xPct, o.wPct + dxPct));
        }
        if (drag.mode.includes('s')) {
          hPct = Math.max(minH, Math.min(60, Math.min(100 - o.yPct, o.hPct + dyPct)));
        }
        if (drag.mode.includes('w')) {
          const maxLeft = o.xPct + o.wPct - minW;
          const nextX = Math.max(0, Math.min(maxLeft, o.xPct + dxPct));
          wPct = o.xPct + o.wPct - nextX;
          xPct = nextX;
        }
        if (drag.mode.includes('n')) {
          const maxTop = o.yPct + o.hPct - minH;
          const nextY = Math.max(0, Math.min(maxTop, o.yPct + dyPct));
          const nextH = o.yPct + o.hPct - nextY;
          if (nextH <= 60) {
            hPct = nextH;
            yPct = nextY;
          }
        }
      }

      const round1 = (v) => Math.round(v * 10) / 10;
      setSpotBlurs((prev) =>
        prev.map((b) =>
          b.id === drag.boxId
            ? { ...b, xPct: round1(xPct), yPct: round1(yPct), wPct: round1(wPct), hPct: round1(hPct) }
            : b
        )
      );
    };

    const onPointerUp = () => {
      blurDragRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const addSpotBlurBox = () => {
    const id = `blur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    // Smartly place box 1 near lower watermark area, box 2 near upper text area
    const yPct = spotBlurs.length === 0 ? 68 : spotBlurs.length === 1 ? 17 : 42;
    const newBox = { id, xPct: 8, yPct, wPct: 84, hPct: 12, startSec: '', endSec: '' };
    setSpotBlurs((prev) => [...prev, newBox]);
    setActiveBlurId(id);
  };

  const removeSpotBlurBox = (id) => {
    setSpotBlurs((prev) => prev.filter((b) => b.id !== id));
    if (activeBlurId === id) setActiveBlurId('');
  };

  const updateSpotBlurField = (id, field, value) => {
    setSpotBlurs((prev) => prev.map((b) => (b.id === id ? { ...b, [field]: value } : b)));
  };

  const startBlurInteraction = (e, box, mode) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveBlurId(box.id);
    blurDragRef.current = {
      boxId: box.id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      orig: { xPct: box.xPct, yPct: box.yPct, wPct: box.wPct, hPct: box.hPct }
    };
  };

  const handlePreviewVieneu = async () => {
    setPreviewingVieneu(true);
    setRenderError('');
    try {
      const res = await axios.post('/api/youtube/vieneu-preview', {
        voice: vieneuVoiceName
      });
      const url = res.data?.audioUrl;
      if (url) {
        setVieneuPreviewUrl(url);
        if (previewAudioRef.current) {
          previewAudioRef.current.pause();
        }
        const a = new Audio(url);
        previewAudioRef.current = a;
        a.play().catch(() => {});
      }
    } catch (err) {
      setRenderError(err.response?.data?.error || 'Không thể nghe thử giọng VieNeu lúc này.');
    } finally {
      setPreviewingVieneu(false);
    }
  };

  const handleSelectVideoFile = (file) => {
    if (!file) return;
    if (videoPreviewUrl && videoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(videoPreviewUrl);
    }
    setVideoFile(file);
    setRemoteVideoUrl('');
    setVideoPreviewUrl(URL.createObjectURL(file));
    setSourceLabel(file.name);
    setRenderResult(null);
    setRenderError('');
  };

  const handleAiAnalyzeVideo = async () => {
    if (!videoFile) {
      setRenderError('Tính năng AI tự xem video dùng cho file MP4 tải lên từ máy.');
      return;
    }
    setAnalyzing(true);
    setRenderError('');
    try {
      const fd = new FormData();
      fd.append('video', videoFile);
      fd.append('title', videoTitle.trim());
      fd.append('tone', aiTone);
      const res = await axios.post('/api/shorts-radar/analyze-video', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const sc = res.data?.script;
      if (sc) {
        if (sc.titles?.[0]) setVideoTitle(sc.titles[0]);
        if (sc.fullScript) setFullScript(sc.fullScript);
        if (Array.isArray(sc.subtitleCues) && sc.subtitleCues.length > 0) {
          setSubtitleText(sc.subtitleCues.join('\n'));
        }
        if (sc.commentQuestion) setUploadDescription(sc.commentQuestion);
      }
    } catch (err) {
      setRenderError(err.response?.data?.error || 'Không thể phân tích video bằng AI.');
    } finally {
      setAnalyzing(false);
    }
  };

  // Built-in browser mic recorder (for full voiceover OR 5s clone sample)
  const startRecording = async (target = 'full') => {
    setRenderError('');
    setRecordTarget(target);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        if (target === 'clone_sample') {
          if (refAudioUrl) URL.revokeObjectURL(refAudioUrl);
          setRefAudioBlob(blob);
          setRefAudioUrl(url);
        } else {
          if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
          setRecordedBlob(blob);
          setRecordedAudioUrl(url);
        }
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setRenderError('Không mở được micro trình duyệt. Anh kiểm tra quyền Microphone hoặc tải file MP3/WAV lên nhé.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
  };

  const handleSelectAudioFile = (file) => {
    if (!file) return;
    if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
    setRecordedBlob(file);
    setRecordedAudioUrl(URL.createObjectURL(file));
    setVoiceMode('recorded_audio');
  };

  const handleSelectRefAudioFile = (file) => {
    if (!file) return;
    if (refAudioUrl) URL.revokeObjectURL(refAudioUrl);
    setRefAudioBlob(file);
    setRefAudioUrl(URL.createObjectURL(file));
    setVoiceMode('vieneu_clone');
  };

  const handleRenderVideo = async () => {
    setRenderError('');
    setUploadResult(null);
    setUploadError('');

    if (!videoFile && !remoteVideoUrl) {
      setRenderError('Vui lòng tải lên file video MP4 hoặc chọn 1 clip từ Radar Săn Clip Shorts.');
      return;
    }
    if ((voiceMode === 'ai_voice' || voiceMode === 'vieneu' || voiceMode === 'vieneu_clone') && !fullScript.trim()) {
      setRenderError('Vui lòng nhập lời thuyết minh trước khi dựng video.');
      return;
    }
    if (voiceMode === 'recorded_audio' && !recordedBlob) {
      setRenderError('Vui lòng bấm Ghi âm hoặc tải lên file giọng đọc MP3/WAV.');
      return;
    }
    if (voiceMode === 'vieneu_clone' && !refAudioBlob) {
      setRenderError('Vui lòng tải lên hoặc ghi âm 3–10 giây giọng mẫu để VieNeu clone.');
      return;
    }

    setRendering(true);
    try {
      const fd = new FormData();
      if (videoFile) fd.append('video', videoFile);
      if (remoteVideoUrl) fd.append('videoUrl', remoteVideoUrl);
      if (voiceMode === 'recorded_audio' && recordedBlob) {
        const ext = recordedBlob.name ? recordedBlob.name : 'recorded_voice.webm';
        fd.append('audio', recordedBlob, ext);
      }
      if (voiceMode === 'vieneu_clone' && refAudioBlob) {
        const ext = refAudioBlob.name ? refAudioBlob.name : 'clone_sample.webm';
        fd.append('refAudio', refAudioBlob, ext);
      }

      const cues = subtitleText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      fd.append('voiceMode', voiceMode);
      fd.append('voiceName', voiceMode === 'vieneu' ? `vieneu:${vieneuVoiceName}` : voiceName);
      fd.append('voiceRate', voiceRate);
      fd.append('fullScript', fullScript.trim());
      fd.append('subtitleCues', JSON.stringify(cues));
      fd.append('showSubtitles', String(showSubtitles));
      fd.append('subtitlePosition', subtitlePosition);
      fd.append('subtitleFontSize', String(subtitleFontSize));
      fd.append('captionStyle', captionStyle);
      fd.append('blurTopPct', String(blurTopPct));
      fd.append('blurBottomPct', String(blurBottomPct));
      fd.append('spotBlurs', JSON.stringify(spotBlurs));
      fd.append('maskBarStyle', maskBarStyle);
      fd.append('colorMask', colorMask);
      fd.append('brandWatermark', brandWatermark.trim());
      fd.append('videoSpeed', String(videoSpeed));
      fd.append('flipHorizontal', String(flipHorizontal));
      fd.append('zoomPercent', String(zoomPercent));
      fd.append('originalAudioVolume', String(originalAudioVolume));
      fd.append('bgmPreset', bgmPreset);
      if (customBgmFile) fd.append('bgmFile', customBgmFile);
      fd.append('bgmVolume', String(bgmVolume));

      const res = await axios.post('/api/youtube/render-reup-shorts', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180000
      });
      setRenderResult(res.data);
    } catch (err) {
      setRenderError(err.response?.data?.error || 'Lỗi dựng video Reup Shorts.');
    } finally {
      setRendering(false);
    }
  };

  const handleUploadYoutube = async () => {
    if (!renderResult?.videoUrl) return;
    setUploading(true);
    setUploadError('');
    try {
      const res = await axios.post('/api/youtube/upload-shorts', {
        videoUrl: renderResult.videoUrl,
        thumbnailUrl: renderResult.thumbnailUrl || null,
        title: videoTitle.trim() || 'Câu chuyện thú vị mỗi ngày #Shorts',
        description: uploadDescription.trim(),
        tags: ['Shorts', 'YouTubeShorts', 'TichCuc', 'CauChuyenHay', 'KhamPha'],
        privacyStatus: uploadPrivacy
      });
      setUploadResult(res.data);
    } catch (err) {
      setUploadError(err.response?.data?.error || 'Không thể đăng video lên YouTube.');
    } finally {
      setUploading(false);
    }
  };

  const wordCount = fullScript.trim() ? fullScript.trim().split(/\s+/).length : 0;
  const estSeconds = Math.round(wordCount / 2.7);
  const firstCuePreview = subtitleText.split('\n').map((s) => s.trim()).find(Boolean) || 'Phụ đề giữa màn hình sẽ hiện tại đây';
  const activeYtChannel = status?.activeYoutubeChannel;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="app-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/20 shrink-0">
            <Clapperboard className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Xưởng Reup Video Thuyết Minh
              </h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                Style Hùng Tích Cực
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Săn clip viral trong Radar hoặc tải MP4 Douyin/TikTok → Giọng VieNeu 48kHz / ghi âm thật → Tự đốt phụ đề giữa màn hình 1080×1920 & đẩy YouTube.
            </p>
          </div>
        </div>

        {/* Sub-tab Switcher: Dựng Video vs Radar Săn Clip Shorts */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start lg:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveView('studio')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              activeView === 'studio'
                ? 'bg-gradient-to-r from-rose-600 to-orange-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5" />
            <span>Dựng Video</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('radar')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              activeView === 'radar'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            <span>Radar Săn Clip Shorts</span>
          </button>
        </div>
      </div>

      {activeView === 'radar' ? (
        <ShortsRadarTab
          onNavigate={onNavigate}
          onSendToReupStudio={(data) => {
            setInternalPrefill(data);
            setActiveView('studio');
          }}
        />
      ) : (
      /* Main 2-Column Workspace */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (5 cols): Video Source + Live 9:16 Preview + Output */}
        <div className="lg:col-span-5 space-y-5">
          {/* Source Upload / Preview Card */}
          <div className="app-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-amber-500" />
                <span>1. Video Nguồn (MP4 / Radar)</span>
              </h2>
              {sourceLabel && (
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 truncate max-w-[180px]">
                  ✓ {sourceLabel}
                </span>
              )}
            </div>

            {/* 9:16 Live Preview Frame */}
            {videoPreviewUrl ? (
              <div className="space-y-3">
                <div
                  ref={previewBoxRef}
                  className="relative mx-auto w-full max-w-[270px] aspect-[9/16] rounded-2xl overflow-hidden bg-black border-2 border-slate-800 shadow-xl select-none"
                >
                  <video
                    src={videoPreviewUrl}
                    controls
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                    style={{
                      transform: `${flipHorizontal ? 'scaleX(-1) ' : ''}scale(${zoomPercent / 100})`
                    }}
                  />

                  {/* Subtle Watermark Preview Top-Right */}
                  {brandWatermark && (
                    <div className="absolute top-3 right-3 pointer-events-none">
                      <span className="text-[9px] font-bold text-white/60 drop-shadow tracking-wide">
                        {brandWatermark}
                      </span>
                    </div>
                  )}

                  {/* Visual preview of Top Mask */}
                  {blurTopPct > 0 && (
                    <div
                      className={`absolute top-0 left-0 right-0 pointer-events-none flex items-center justify-center ${
                        maskBarStyle === 'dark_bar'
                          ? 'bg-[#0D1117]/90 border-b border-white/10'
                          : 'backdrop-blur-md bg-white/5 border-b border-white/15'
                      }`}
                      style={{ height: `${blurTopPct}%` }}
                    >
                      <span className="text-[9px] font-bold text-white/60 uppercase tracking-wider">
                        {maskBarStyle === 'dark_bar' ? 'Thanh tối trên' : 'Kính mờ trên'} ({blurTopPct}%)
                      </span>
                    </div>
                  )}

                  {/* Visual preview of Bottom Mask */}
                  {blurBottomPct > 0 && (
                    <div
                      className={`absolute bottom-0 left-0 right-0 pointer-events-none flex items-center justify-center ${
                        maskBarStyle === 'dark_bar'
                          ? 'bg-[#0D1117]/90 border-t border-white/10'
                          : 'backdrop-blur-md bg-white/5 border-t border-white/15'
                      }`}
                      style={{ height: `${blurBottomPct}%` }}
                    >
                      <span className="text-[9px] font-bold text-white/45 uppercase tracking-wider">
                        {maskBarStyle === 'dark_bar' ? 'Thanh tối dưới' : 'Kính mờ dưới'} ({blurBottomPct}%)
                      </span>
                    </div>
                  )}

                  {/* Interactive Drag & Resize Blur Boxes (CapCut-style free placement) */}
                  {spotBlurs.map((box, bIdx) => {
                    const isActive = box.id === activeBlurId;
                    const timeTag =
                      box.startSec !== '' || box.endSec !== ''
                        ? ` · ${box.startSec || 0}–${box.endSec || '∞'}s`
                        : '';
                    return (
                      <div
                        key={box.id}
                        onPointerDown={(e) => startBlurInteraction(e, box, 'move')}
                        className={`absolute z-20 touch-none cursor-move flex items-center justify-center transition-colors ${
                          maskBarStyle === 'dark_bar'
                            ? 'bg-[#0D1117]/90'
                            : 'backdrop-blur-md bg-white/10'
                        } ${
                          isActive
                            ? 'border-2 border-amber-400 shadow-[0_0_0_1px_rgba(0,0,0,0.6)]'
                            : 'border border-dashed border-white/75 hover:border-amber-300'
                        }`}
                        style={{
                          left: `${box.xPct}%`,
                          top: `${box.yPct}%`,
                          width: `${box.wPct}%`,
                          height: `${box.hPct}%`
                        }}
                        title="Kéo để di chuyển ô che, nắm viền/góc để giãn to nhỏ"
                      >
                        <span className="px-1.5 py-0.5 rounded bg-black/60 text-[9px] font-bold text-white pointer-events-none whitespace-nowrap">
                          #{bIdx + 1}{timeTag}
                        </span>

                        {/* Delete box button */}
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            removeSpotBlurBox(box.id);
                          }}
                          className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow cursor-pointer"
                          title="Xóa ô che này"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>

                        {/* 4 Edge & Corner Resize Handles */}
                        <div
                          onPointerDown={(e) => startBlurInteraction(e, box, 'n')}
                          className="absolute -top-1 left-2 right-2 h-2 cursor-ns-resize"
                        />
                        <div
                          onPointerDown={(e) => startBlurInteraction(e, box, 's')}
                          className="absolute -bottom-1 left-2 right-2 h-2 cursor-ns-resize"
                        />
                        <div
                          onPointerDown={(e) => startBlurInteraction(e, box, 'w')}
                          className="absolute top-2 bottom-2 -left-1 w-2 cursor-ew-resize"
                        />
                        <div
                          onPointerDown={(e) => startBlurInteraction(e, box, 'e')}
                          className="absolute top-2 bottom-2 -right-1 w-2 cursor-ew-resize"
                        />
                        <div
                          onPointerDown={(e) => startBlurInteraction(e, box, 'se')}
                          className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-slate-950 cursor-nwse-resize shadow"
                        />
                        <div
                          onPointerDown={(e) => startBlurInteraction(e, box, 'nw')}
                          className="absolute -top-1.5 -left-1.5 w-3 h-3 rounded-full bg-white border border-slate-900 cursor-nwse-resize"
                        />
                      </div>
                    );
                  })}

                  {/* Visual preview of Center/Bottom Subtitle */}
                  {showSubtitles && (
                    <div
                      className={`absolute left-3 right-3 pointer-events-none text-center ${
                        subtitlePosition === 'center'
                          ? 'top-[64%] -translate-y-1/2'
                          : 'top-[76%] -translate-y-1/2'
                      }`}
                    >
                      <span
                        className={`inline-block font-extrabold leading-snug ${
                          captionStyle === 'boxed_dark'
                            ? 'bg-black/75 text-white px-2.5 py-0.5 rounded-lg shadow-lg'
                            : captionStyle === 'white_bold'
                              ? 'text-white px-1'
                              : 'text-[#FFD918] px-1'
                        }`}
                        style={{
                          fontSize: `${Math.max(13, Math.round(subtitleFontSize * 0.24))}px`,
                          textShadow:
                            captionStyle === 'boxed_dark'
                              ? 'none'
                              : '-2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000, 0 3px 6px rgba(0,0,0,0.95)'
                        }}
                      >
                        {firstCuePreview}
                      </span>
                    </div>
                  )}
                </div>

                {/* Quick Toolbar for Interactive Blur Mask Boxes */}
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      Ô che chữ tự do ({spotBlurs.length})
                    </span>
                    <button
                      type="button"
                      onClick={addSpotBlurBox}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Thêm ô che chữ</span>
                    </button>
                  </div>

                  {spotBlurs.length > 0 ? (
                    <div className="space-y-1.5">
                      {spotBlurs.map((box, bIdx) => (
                        <div
                          key={box.id}
                          onClick={() => setActiveBlurId(box.id)}
                          className={`flex flex-wrap items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border text-[11px] cursor-pointer ${
                            box.id === activeBlurId
                              ? 'bg-amber-500/10 border-amber-500/40 text-slate-900 dark:text-white'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span className="font-bold">
                            #{bIdx + 1} ({Math.round(box.wPct)}×{Math.round(box.hPct)}%)
                          </span>
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={box.startSec}
                              onChange={(e) => updateSpotBlurField(box.id, 'startSec', e.target.value)}
                              placeholder="Từ s"
                              title="Bỏ trống = từ đầu video (0s)"
                              className="w-12 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[10px] text-center"
                            />
                            <span className="text-slate-400">–</span>
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={box.endSec}
                              onChange={(e) => updateSpotBlurField(box.id, 'endSec', e.target.value)}
                              placeholder="Hết"
                              title="Bỏ trống = che hết clip (VD: 2.5 để chỉ che 2.5s đầu)"
                              className="w-12 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[10px] text-center"
                            />
                            <button
                              type="button"
                              onClick={() => removeSpotBlurBox(box.id)}
                              className="p-0.5 text-rose-500 hover:text-rose-400 cursor-pointer"
                              title="Xóa ô che"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Kéo giữa ô để đặt vị trí, nắm chấm vàng để giãn kích thước. Để trống Từ/Hết = che cả video.
                      </p>
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      Clip sạch chữ thì khỏi cần ô che; clip có chữ/logo chỗ nào thì bấm <b>+ Thêm ô che chữ</b> rồi kéo phủ lên đúng chỗ đó.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex-1 py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 text-center cursor-pointer transition">
                    <input
                      type="file"
                      accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
                      className="hidden"
                      onChange={(e) => handleSelectVideoFile(e.target.files?.[0])}
                    />
                    Đổi video khác
                  </label>

                  {videoFile && (
                    <button
                      type="button"
                      onClick={handleAiAnalyzeVideo}
                      disabled={analyzing}
                      className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${analyzing ? 'animate-spin' : ''}`} />
                      <span>{analyzing ? 'AI đang xem...' : 'AI Tự Viết Kịch Bản'}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleSelectVideoFile(f);
                }}
                className="block rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-amber-500 bg-slate-50 dark:bg-slate-900/60 p-8 text-center cursor-pointer transition"
              >
                <input
                  type="file"
                  accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
                  className="hidden"
                  onChange={(e) => handleSelectVideoFile(e.target.files?.[0])}
                />
                <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Kéo thả file MP4 (Douyin / TikTok / Reddit)
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Hoặc mở <b>Radar Săn Clip Shorts</b> rồi bấm &quot;Đưa sang Xưởng Dựng&quot;
                </p>
              </label>
            )}
          </div>

          {/* Rendered Final Output & YouTube Push */}
          {renderResult && (
            <div className="app-card p-5 space-y-4 border-emerald-500/40">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Video Shorts 1080×1920 đã sẵn sàng!</span>
                </div>
                <span className="text-[11px] font-bold text-slate-500">
                  {renderResult.duration}s · {(renderResult.size / (1024 * 1024)).toFixed(2)} MB
                </span>
              </div>

              <video
                src={renderResult.videoUrl}
                controls
                className="w-full max-w-[270px] mx-auto rounded-2xl bg-black border border-slate-800 shadow-lg"
              />

              <a
                href={renderResult.videoUrl}
                download={renderResult.filename}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-bold text-xs flex items-center justify-center gap-2 hover:opacity-90 transition"
              >
                <Download className="w-4 h-4" />
                <span>Tải Video Shorts (.MP4)</span>
              </a>

              {/* Direct YouTube Upload Box */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Youtube className="w-4 h-4 text-red-500" />
                    Đẩy thẳng lên YouTube Shorts
                  </span>
                  {activeYtChannel && (
                    <span className="text-[10px] text-slate-500 font-semibold">
                      Kênh: {activeYtChannel.name}
                    </span>
                  )}
                </div>

                <input
                  type="text"
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  placeholder="Tiêu đề Shorts (VD: Lý do mọi người nên...)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white"
                />

                <div className="flex items-center gap-2">
                  <select
                    value={uploadPrivacy}
                    onChange={(e) => setUploadPrivacy(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    <option value="public">Công khai (Public)</option>
                    <option value="unlisted">Không công khai (Unlisted)</option>
                    <option value="private">Riêng tư (Private)</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleUploadYoutube}
                    disabled={uploading}
                    className="flex-1 py-2 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <Youtube className="w-4 h-4" />
                    <span>{uploading ? 'Đang đẩy lên...' : 'Đăng lên YouTube'}</span>
                  </button>
                </div>

                {uploadError && (
                  <div className="text-xs text-rose-500 font-medium">{uploadError}</div>
                )}
                {uploadResult?.videoUrl && (
                  <a
                    href={uploadResult.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-between"
                  >
                    <span>✓ Đã đăng thành công lên YouTube!</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (7 cols): Script + Mic/AI Voice + Visual Controls */}
        <div className="lg:col-span-7 space-y-5">
          {/* Step 2: Script & Subtitles */}
          <div className="app-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Type className="w-4 h-4 text-amber-500" />
                <span>2. Lời Thuyết Minh & Phụ Đề Giữa Màn Hình</span>
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const prompt = buildReupWebChatPrompt({
                      title: videoTitle.trim(),
                      sourceLabel: sourceLabel || (videoFile ? `File MP4: ${videoFile.name}` : 'Clip Shorts'),
                      durationSec: 25,
                      url: remoteVideoUrl || '',
                      videoUrl: remoteVideoUrl || '',
                      tone: aiTone
                    });
                    navigator.clipboard.writeText(prompt);
                    setCopiedWebPrompt(true);
                    setTimeout(() => setCopiedWebPrompt(false), 1800);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                  title="Copy Prompt chuẩn Hùng Tích Cực sang ChatGPT / Claude / Gemini Web"
                >
                  {copiedWebPrompt ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedWebPrompt ? 'Đã copy Prompt!' : 'Copy Prompt Web Chat'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPasteBox((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                  title="Dán JSON hoặc đoạn kịch bản lấy từ ChatGPT / Claude / Gemini Web"
                >
                  <ClipboardPaste className="w-3 h-3 text-indigo-500" />
                  <span>Dán KQ Web Chat</span>
                </button>

                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {wordCount} từ · ước tính ~{estSeconds}s đọc
                </span>
              </div>
            </div>

            {showPasteBox && (
              <div className="p-3.5 rounded-xl bg-indigo-500/5 border border-indigo-500/25 space-y-2.5">
                <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  Dán kết quả JSON (hoặc đoạn lời thoại) từ ChatGPT / Claude / Gemini Web:
                </div>
                <textarea
                  rows={4}
                  value={pastedWebText}
                  onChange={(e) => setPastedWebText(e.target.value)}
                  placeholder='Dán nguyên khối JSON chatbot trả về (hoặc dán thẳng đoạn văn thuyết minh)...'
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPasteBox(false);
                      setPastedWebText('');
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const parsed = parseWebChatScriptOutput(pastedWebText, (txt) => autoSplitCues(txt, 6));
                      if (!parsed) return;
                      if (parsed.title) setVideoTitle(parsed.title);
                      if (parsed.fullScript) setFullScript(parsed.fullScript);
                      if (parsed.subtitleCues?.length) setSubtitleText(parsed.subtitleCues.join('\n'));
                      if (parsed.commentQuestion) setUploadDescription(parsed.commentQuestion);
                      setShowPasteBox(false);
                      setPastedWebText('');
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Áp dụng vào Xưởng
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tiêu đề dự kiến
              </label>
              <input
                type="text"
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                placeholder="VD: Góc nhìn phi công khi máy bay hạ cánh..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Lời thuyết minh đầy đủ (để AI đọc hoặc anh nhìn đọc thu âm)
              </label>
              <textarea
                rows={4}
                value={fullScript}
                onChange={(e) => setFullScript(e.target.value)}
                placeholder="Dán lời thuyết minh 20–35 giây vào đây..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white leading-relaxed focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Phụ đề từng nhịp (mỗi dòng 4–6 từ, đốt vào video)
                </label>
                <button
                  type="button"
                  onClick={() => setSubtitleText(autoSplitCues(fullScript, 6).join('\n'))}
                  className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Tự tách dòng từ lời đọc</span>
                </button>
              </div>
              <textarea
                rows={4}
                value={subtitleText}
                onChange={(e) => setSubtitleText(e.target.value)}
                placeholder={'Mỗi dòng là một nhịp phụ đề ngắn...\nVD:\nKhoan lướt qua nhé\nbạn sẽ bất ngờ với cảnh này'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 text-amber-100 border border-slate-800 text-xs font-mono leading-relaxed focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Step 3: Voice Source (VieNeu 25 voices / VieNeu Clone / Mic Recorder / Edge-TTS) */}
          <div className="app-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Mic className="w-4 h-4 text-rose-500" />
                <span>3. Nguồn Giọng Thuyết Minh</span>
              </h2>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setVoiceMode('vieneu')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    voiceMode === 'vieneu'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ✨ VieNeu 48kHz ({vieneuVoices.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceMode('vieneu_clone')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    voiceMode === 'vieneu_clone'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  🧬 Clone mẫu 5s
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceMode('recorded_audio')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    voiceMode === 'recorded_audio'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  🎙️ Tự thu
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceMode('ai_voice')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    voiceMode === 'ai_voice'
                      ? 'bg-slate-800 dark:bg-slate-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  🤖 Edge-TTS
                </button>
              </div>
            </div>

            {voiceMode === 'vieneu' ? (
              <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Chọn 1 trong {vieneuVoices.length} giọng VieNeu-TTS 48kHz (Miễn phí · Offline)
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        value={vieneuVoiceName}
                        onChange={(e) => setVieneuVoiceName(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                      >
                        {vieneuVoices.map((v) => (
                          <option key={v.id} value={v.id}>{v.label}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handlePreviewVieneu}
                        disabled={previewingVieneu}
                        className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 shrink-0"
                        title="Nghe thử giọng VieNeu này"
                      >
                        <Volume2 className={`w-3.5 h-3.5 ${previewingVieneu ? 'animate-pulse' : ''}`} />
                        <span>{previewingVieneu ? 'Đang tạo...' : 'Nghe thử'}</span>
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tốc độ đọc
                    </label>
                    <select
                      value={voiceRate}
                      onChange={(e) => setVoiceRate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                    >
                      {VOICE_RATES.map((r) => (
                        <option key={r.id} value={r.id}>{r.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                {vieneuPreviewUrl && (
                  <audio src={vieneuPreviewUrl} controls className="w-full h-8" />
                )}
              </div>
            ) : voiceMode === 'vieneu_clone' ? (
              <div className="p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/20 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  {isRecording && recordTarget === 'clone_sample' ? (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-2 animate-pulse cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Dừng lấy mẫu ({recordSeconds}s)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startRecording('clone_sample')}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Thu nhanh 5s giọng anh làm mẫu</span>
                    </button>
                  )}

                  <label className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-500 cursor-pointer transition">
                    <input
                      type="file"
                      accept="audio/*,.mp3,.wav,.m4a,.webm"
                      className="hidden"
                      onChange={(e) => handleSelectRefAudioFile(e.target.files?.[0])}
                    />
                    Hoặc tải file giọng mẫu (3–10s)
                  </label>

                  {refAudioUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setRefAudioBlob(null);
                        setRefAudioUrl('');
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {refAudioUrl ? (
                  <audio src={refAudioUrl} controls className="w-full h-9" />
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Đưa vào 1 đoạn ghi âm giọng sạch dài 3–10 giây (nên dùng giọng của chính anh hoặc giọng được cấp phép) → VieNeu-TTS tự nhân bản chất giọng đó để đọc toàn bộ kịch bản 48kHz!
                  </p>
                )}
              </div>
            ) : voiceMode === 'recorded_audio' ? (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  {isRecording && recordTarget === 'full' ? (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2 animate-pulse cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Dừng ghi âm ({recordSeconds}s)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startRecording('full')}
                      className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
                    >
                      <Mic className="w-4 h-4" />
                      <span>Bấm Ghi Âm Trực Tiếp</span>
                    </button>
                  )}

                  <label className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-amber-500 cursor-pointer transition">
                    <input
                      type="file"
                      accept="audio/*,.mp3,.wav,.m4a,.webm"
                      className="hidden"
                      onChange={(e) => handleSelectAudioFile(e.target.files?.[0])}
                    />
                    Hoặc tải file MP3 / WAV
                  </label>

                  {recordedAudioUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setRecordedBlob(null);
                        setRecordedAudioUrl('');
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500 transition cursor-pointer"
                      title="Xóa bản ghi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {recordedAudioUrl ? (
                  <audio src={recordedAudioUrl} controls className="w-full h-9" />
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Mẹo: Nhìn lời thuyết minh ở ô trên rồi bấm Ghi âm đọc trong ~20–30 giây — hệ thống tự lọc tạp âm, cân bằng âm lượng và khớp phụ đề.
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Chọn diễn viên AI
                  </label>
                  <select
                    value={voiceName}
                    onChange={(e) => setVoiceName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {AI_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>{v.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tốc độ đọc
                  </label>
                  <select
                    value={voiceRate}
                    onChange={(e) => setVoiceRate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {VOICE_RATES.map((r) => (
                      <option key={r.id} value={r.id}>{r.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Step 4: Visual & Audio Polish */}
          <div className="app-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-500" />
              <span>4. Style Caption, Mask Màu Kênh, Che Chữ Gốc & Nhạc Nền</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {/* Subtitle Toggle, Style & Position */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <label className="flex items-center justify-between font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                  <span>Hiển thị Caption phụ đề</span>
                  <input
                    type="checkbox"
                    checked={showSubtitles}
                    onChange={(e) => setShowSubtitles(e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>

                {showSubtitles && (
                  <>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Kiểu Caption</label>
                      <select
                        value={captionStyle}
                        onChange={(e) => setCaptionStyle(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-100"
                      >
                        {CAPTION_STYLES.map((c) => (
                          <option key={c.id} value={c.id}>{c.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSubtitlePosition('center')}
                        className={`py-1.5 rounded-lg font-bold border cursor-pointer ${
                          subtitlePosition === 'center'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
                        }`}
                      >
                        Giữa màn hình ★
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubtitlePosition('bottom')}
                        className={`py-1.5 rounded-lg font-bold border cursor-pointer ${
                          subtitlePosition === 'bottom'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
                        }`}
                      >
                        Phía dưới
                      </button>
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                        <span>Cỡ chữ Caption</span>
                        <b>{subtitleFontSize}px</b>
                      </div>
                      <input
                        type="range"
                        min={52}
                        max={92}
                        value={subtitleFontSize}
                        onChange={(e) => setSubtitleFontSize(Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Channel Color Mask + Anti-Text Mask Bars + Watermark */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Mask màu kênh</label>
                    <select
                      value={colorMask}
                      onChange={(e) => setColorMask(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-100 text-[11px]"
                    >
                      {COLOR_MASKS.map((m) => (
                        <option key={m.id} value={m.id}>{m.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Kiểu che chữ gốc</label>
                    <select
                      value={maskBarStyle}
                      onChange={(e) => setMaskBarStyle(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-100 text-[11px]"
                    >
                      <option value="blur">Kính mờ trong suốt ★</option>
                      <option value="dark_bar">Thanh tối (khi cần che đậm)</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-0.5">
                      <span>Mờ mép trên</span>
                      <b>{blurTopPct}%</b>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={blurTopPct}
                      onChange={(e) => setBlurTopPct(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-0.5">
                      <span>Mờ mép dưới</span>
                      <b>{blurBottomPct}%</b>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={blurBottomPct}
                      onChange={(e) => setBlurBottomPct(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px]">
                  <span className="text-slate-600 dark:text-slate-300">
                    Ô che kéo tự do trên video: <b>{spotBlurs.length} ô</b>
                  </span>
                  <button
                    type="button"
                    onClick={addSpotBlurBox}
                    className="text-amber-600 dark:text-amber-400 font-bold hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Thêm ô che
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 items-center pt-0.5">
                  <input
                    type="text"
                    value={brandWatermark}
                    onChange={(e) => setBrandWatermark(e.target.value)}
                    placeholder="@NgoQuanhTheGioi"
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                    title="Chữ nhận diện kênh trên đầu video"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <label className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={flipHorizontal}
                        onChange={(e) => setFlipHorizontal(e.target.checked)}
                        className="accent-amber-500"
                      />
                      <FlipHorizontal2 className="w-3 h-3" />
                      <span>Lật</span>
                    </label>
                    <span className="text-[11px] text-slate-500">
                      Zoom <b>{zoomPercent}%</b>
                    </span>
                  </div>
                </div>
              </div>

              {/* Audio Mix + Custom BGM Upload */}
              <div className="sm:col-span-2 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                      <span className="flex items-center gap-1">
                        <Volume2 className="w-3.5 h-3.5" /> Âm thanh gốc clip
                      </span>
                      <b>{Math.round(originalAudioVolume * 100)}%</b>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.5}
                      step={0.05}
                      value={originalAudioVolume}
                      onChange={(e) => setOriginalAudioVolume(Number(e.target.value))}
                      className="w-full accent-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                      <Music2 className="w-3.5 h-3.5 text-amber-500" /> Nhạc nền sạch (BGM)
                    </label>
                    <select
                      value={bgmPreset}
                      onChange={(e) => setBgmPreset(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {BGM_OPTIONS.map((b) => (
                        <option key={b.id} value={b.id}>{b.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                      <span>Âm lượng nhạc nền</span>
                      <b>{Math.round(bgmVolume * 100)}%</b>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={0.40}
                      step={0.02}
                      value={bgmVolume}
                      disabled={bgmPreset === 'none' && !customBgmFile}
                      onChange={(e) => setBgmVolume(Number(e.target.value))}
                      className="w-full accent-amber-500 disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400">
                    {customBgmFile
                      ? `Đang dùng beat riêng: ${customBgmFile.name}`
                      : 'Hoặc dùng beat MP3 riêng từ máy (ưu tiên nhạc sạch bản quyền):'}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200 hover:border-amber-500 cursor-pointer">
                      <input
                        type="file"
                        accept="audio/*,.mp3,.wav,.m4a"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setCustomBgmFile(f);
                        }}
                      />
                      {customBgmFile ? 'Đổi nhạc riêng' : '+ Tải MP3 nhạc riêng'}
                    </label>
                    {customBgmFile && (
                      <button
                        type="button"
                        onClick={() => setCustomBgmFile(null)}
                        className="text-rose-500 font-bold cursor-pointer"
                      >
                        Bỏ
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {renderError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-400 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{renderError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleRenderVideo}
              disabled={rendering}
              className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 hover:opacity-95 disabled:opacity-60 text-white font-extrabold text-sm shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {rendering ? (
                <>
                  <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  <span>Đang ghép giọng, đốt phụ đề & xuất MP4 1080×1920...</span>
                </>
              ) : (
                <>
                  <Clapperboard className="w-5 h-5" />
                  <span>Dựng Video Shorts Hoàn Chỉnh (1080×1920 MP4)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
