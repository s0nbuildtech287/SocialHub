import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  StickyNote,
  Plus,
  Search,
  Pin,
  ExternalLink,
  Edit3,
  Trash2,
  Copy,
  Check,
  Calendar,
  Tag,
  Link as LinkIcon,
  Filter,
  Sparkles,
  Download,
  Upload,
  Share2,
  Facebook,
  Youtube,
  BookOpen,
  CheckCircle2,
  Clock,
  Lightbulb,
  FileText,
  X,
  ChevronDown
} from 'lucide-react';

const STATUS_CONFIG = {
  published: {
    label: 'Đã đăng bài',
    badge: 'bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border-emerald-500/30',
    icon: CheckCircle2
  },
  idea: {
    label: 'Ý tưởng mới',
    badge: 'bg-amber-500/10 text-amber-500 dark:text-amber-400 border-amber-500/30',
    icon: Lightbulb
  },
  draft: {
    label: 'Bản nháp / Kịch bản',
    badge: 'bg-blue-500/10 text-blue-500 dark:text-blue-400 border-blue-500/30',
    icon: FileText
  },
  todo: {
    label: 'Cần làm',
    badge: 'bg-purple-500/10 text-purple-500 dark:text-purple-400 border-purple-500/30',
    icon: Clock
  }
};

const SUGGESTED_TAGS = [
  'Đã Đăng',
  'Shorts',
  'Reels',
  'Bài Viết',
  'Nghị Lực',
  'Triết Lý',
  'Affiliate',
  'Kịch Bản',
  'Ý Tưởng Mới',
  'Theo Dõi Chỉ Số'
];

export default function SocialNotepadTab({ platform = 'youtube', onNavigate }) {
  const isFb = platform === 'facebook';
  const platformName = isFb ? 'Facebook Fanpage' : 'YouTube Channel';
  const brandColor = isFb ? 'blue' : 'red';
  const brandBg = isFb ? 'bg-blue-600' : 'bg-red-600';
  const brandBorder = isFb ? 'border-blue-500' : 'border-red-500';
  const brandText = isFb ? 'text-blue-500' : 'text-red-500';

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterPlatform, setFilterPlatform] = useState(platform); // 'facebook' | 'youtube' | 'all'
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('');

  // Modal / Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [copiedNoteId, setCopiedNoteId] = useState(null);

  // Form inputs
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formPostUrl, setFormPostUrl] = useState('');
  const [formStatus, setFormStatus] = useState('published');
  const [formPlatform, setFormPlatform] = useState(platform);
  const [formTags, setFormTags] = useState([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [formIsPinned, setFormIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load notes from Backend + LocalStorage fallback
  const fetchNotes = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`/api/notes?platform=all`);
      if (res.data?.success && Array.isArray(res.data.notes)) {
        // Lọc bỏ triệt để các ghi chú demo mock nếu có
        const cleanNotes = res.data.notes.filter(n => !n.id?.startsWith('note_demo_'));
        setNotes(cleanNotes);
        localStorage.setItem('socialhub_notes_backup', JSON.stringify(cleanNotes));
      }
    } catch (err) {
      console.warn('Lỗi tải notes từ backend, dùng local storage:', err.message);
      const local = localStorage.getItem('socialhub_notes_backup');
      if (local) {
        try {
          const cleanNotes = JSON.parse(local).filter(n => !n.id?.startsWith('note_demo_'));
          setNotes(cleanNotes);
        } catch {}
      }
    } finally {
      setLoading(false);
    }
  };

  // Xuất file JSON dự phòng (Backup)
  const handleExportJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(notes, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `SocialNotes_Backup_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Nhập file JSON khôi phục (Restore / Deploy import)
  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const imported = JSON.parse(event.target.result);
        if (Array.isArray(imported)) {
          const res = await axios.post('/api/notes/import', { notes: imported });
          if (res.data?.success && Array.isArray(res.data.notes)) {
            const clean = res.data.notes.filter(n => !n.id?.startsWith('note_demo_'));
            setNotes(clean);
            localStorage.setItem('socialhub_notes_backup', JSON.stringify(clean));
            alert(`🎉 Đã nhập thành công ${imported.length} ghi chú từ file JSON vào hệ thống!`);
          }
        } else {
          alert('File JSON không đúng định dạng danh sách ghi chú!');
        }
      } catch (err) {
        alert('Lỗi đọc file JSON: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  useEffect(() => {
    fetchNotes();
    setFilterPlatform(platform);
  }, [platform]);

  // Format today's date in VN format DD/MM/YYYY
  const getTodayVnDate = () => {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, '0');
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const y = now.getFullYear();
    return `${d}/${m}/${y}`;
  };

  const handleOpenCreateModal = () => {
    setEditingNoteId(null);
    setFormTitle('');
    setFormDate(getTodayVnDate());
    setFormContent('');
    setFormPostUrl('');
    setFormStatus('published');
    setFormPlatform(platform);
    setFormTags([isFb ? 'Reels' : 'Shorts']);
    setFormIsPinned(false);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (note) => {
    setEditingNoteId(note.id);
    setFormTitle(note.title || '');
    setFormDate(note.date || getTodayVnDate());
    setFormContent(note.content || '');
    setFormPostUrl(note.postUrl || '');
    setFormStatus(note.status || 'published');
    setFormPlatform(note.platform || platform);
    setFormTags(Array.isArray(note.tags) ? note.tags : []);
    setFormIsPinned(Boolean(note.isPinned));
    setIsModalOpen(true);
  };

  // Áp dụng các mẫu ghi chú nhanh (Quick templates)
  const applyTemplate = (type) => {
    const today = getTodayVnDate();
    if (type === 'published') {
      setFormTitle(`Đã đăng bài ngày ${today}`);
      setFormStatus('published');
      setFormContent(
`📅 Ngày đăng: ${today}
🏷️ Chủ đề: Nghị lực vươn lên / Bài học cuộc sống
🔗 Link bài: 
📊 Chỉ số ban đầu: Lượt xem, tương tác...
💡 Bài học & ghi chú thêm:`
      );
    } else if (type === 'idea') {
      setFormTitle(`Ý tưởng chủ đề mới (${today})`);
      setFormStatus('idea');
      setFormContent(
`💡 Ý tưởng cốt lõi: 
🎯 Thông điệp truyền tải: 
🎬 Kịch bản tóm tắt (3-5 câu): 
🏷️ Hashtags dự kiến: 
📌 Deadline sản xuất:`
      );
    } else if (type === 'weekly') {
      setFormTitle(`Kế hoạch tuần (${today})`);
      setFormStatus('todo');
      setFormContent(
`🎯 Mục tiêu tuần: Đăng 5 video Shorts / Reels
- [ ] Thứ 2: Video câu chuyện ngụ ngôn 1
- [ ] Thứ 4: Video câu chuyện ngụ ngôn 2
- [ ] Thứ 6: Video review / chia sẻ trải nghiệm
- [ ] Chủ nhật: Tổng kết chỉ số & trả lời comment`
      );
    }
  };

  const handleToggleFormTag = (tag) => {
    if (formTags.includes(tag)) {
      setFormTags(formTags.filter(t => t !== tag));
    } else {
      setFormTags([...formTags, tag]);
    }
  };

  const handleAddCustomTag = (e) => {
    if (e.key === 'Enter' || e.type === 'click') {
      e.preventDefault();
      const val = customTagInput.trim().replace(/^#/, '');
      if (val && !formTags.includes(val)) {
        setFormTags([...formTags, val]);
        setCustomTagInput('');
      }
    }
  };

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if (!formTitle.trim() && !formContent.trim()) {
      alert('Vui lòng nhập tiêu đề hoặc nội dung ghi chú!');
      return;
    }
    setSaving(true);
    const payload = {
      title: formTitle.trim() || 'Ghi chú không tiêu đề',
      date: formDate.trim() || getTodayVnDate(),
      content: formContent.trim(),
      postUrl: formPostUrl.trim(),
      status: formStatus,
      platform: formPlatform,
      tags: formTags,
      isPinned: formIsPinned
    };

    try {
      if (editingNoteId) {
        // Update
        const res = await axios.put(`/api/notes/${editingNoteId}`, payload);
        if (res.data?.success && res.data.note) {
          const updatedList = notes.map(n => n.id === editingNoteId ? res.data.note : n);
          setNotes(updatedList);
          localStorage.setItem('socialhub_notes_backup', JSON.stringify(updatedList));
        }
      } else {
        // Create
        const res = await axios.post(`/api/notes`, payload);
        if (res.data?.success && res.data.note) {
          const updatedList = [res.data.note, ...notes];
          setNotes(updatedList);
          localStorage.setItem('socialhub_notes_backup', JSON.stringify(updatedList));
        }
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Lỗi lưu ghi chú:', err);
      // Fallback lưu local
      const localNote = {
        id: editingNoteId || `note_${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      let updatedList = [];
      if (editingNoteId) {
        updatedList = notes.map(n => n.id === editingNoteId ? localNote : n);
      } else {
        updatedList = [localNote, ...notes];
      }
      setNotes(updatedList);
      localStorage.setItem('socialhub_notes_backup', JSON.stringify(updatedList));
      setIsModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa ghi chú này không?')) return;
    try {
      await axios.delete(`/api/notes/${noteId}`);
    } catch (err) {
      console.warn('Lỗi xóa ghi chú trên server:', err);
    }
    const updatedList = notes.filter(n => n.id !== noteId);
    setNotes(updatedList);
    localStorage.setItem('socialhub_notes_backup', JSON.stringify(updatedList));
  };

  const handleTogglePin = async (noteId) => {
    try {
      await axios.patch(`/api/notes/${noteId}/pin`);
    } catch (err) {
      console.warn('Lỗi ghim ghi chú trên server:', err);
    }
    const updatedList = notes.map(n => {
      if (n.id === noteId) {
        return { ...n, isPinned: !n.isPinned, updatedAt: new Date().toISOString() };
      }
      return n;
    });
    setNotes(updatedList);
    localStorage.setItem('socialhub_notes_backup', JSON.stringify(updatedList));
  };

  const handleCopyNote = (note) => {
    const text = `📌 ${note.title} (${note.date || ''})
${note.postUrl ? `🔗 Link bài đăng: ${note.postUrl}\n` : ''}
${note.content || ''}
${note.tags && note.tags.length > 0 ? `\n🏷️ Tags: ${note.tags.map(t => '#' + t).join(' ')}` : ''}`;

    navigator.clipboard.writeText(text);
    setCopiedNoteId(note.id);
    setTimeout(() => setCopiedNoteId(null), 2000);
  };

  // Xuất toàn bộ ghi chú ra file Markdown (.md)
  const handleExportMarkdown = () => {
    const filteredToExport = filteredNotes;
    let md = `# SỔ TAY GHI CHÚ SOCIALHUB - ${platformName.toUpperCase()}\n`;
    md += `*Xuất ngày: ${new Date().toLocaleString('vi-VN')}*\n\n---\n\n`;

    filteredToExport.forEach((n, idx) => {
      md += `## ${idx + 1}. ${n.title} ${n.isPinned ? '📌 [Đã Ghim]' : ''}\n`;
      md += `- **Ngày ghi:** ${n.date || 'N/A'}\n`;
      md += `- **Nền tảng:** ${n.platform === 'youtube' ? 'YouTube' : n.platform === 'facebook' ? 'Facebook' : 'Tất cả'}\n`;
      md += `- **Trạng thái:** ${STATUS_CONFIG[n.status]?.label || n.status}\n`;
      if (n.postUrl) md += `- **Link bài đăng:** [${n.postUrl}](${n.postUrl})\n`;
      if (n.tags && n.tags.length > 0) md += `- **Tags:** ${n.tags.map(t => '#' + t).join(', ')}\n`;
      md += `\n### Nội dung:\n${n.content}\n\n---\n\n`;
    });

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SocialNotes_${platform}_${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Danh sách ghi chú đã lọc
  const filteredNotes = useMemo(() => {
    let result = [...notes];

    // Lọc theo nền tảng
    if (filterPlatform !== 'all') {
      result = result.filter(n => n.platform === filterPlatform || n.platform === 'all');
    }

    // Lọc theo trạng thái
    if (statusFilter !== 'all') {
      result = result.filter(n => n.status === statusFilter);
    }

    // Lọc theo tag
    if (tagFilter) {
      result = result.filter(n => (n.tags || []).includes(tagFilter));
    }

    // Tìm kiếm theo từ khóa
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(n =>
        (n.title && n.title.toLowerCase().includes(q)) ||
        (n.content && n.content.toLowerCase().includes(q)) ||
        (n.date && n.date.toLowerCase().includes(q)) ||
        (n.postUrl && n.postUrl.toLowerCase().includes(q)) ||
        (n.tags && n.tags.some(t => t.toLowerCase().includes(q)))
      );
    }

    // Sắp xếp: Ghim lên đầu -> sau đó theo thời gian mới nhất
    return result.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
    });
  }, [notes, filterPlatform, statusFilter, tagFilter, searchQuery]);

  // Thống kê nhanh
  const stats = useMemo(() => {
    const currentPlatformNotes = notes.filter(n => filterPlatform === 'all' || n.platform === filterPlatform || n.platform === 'all');
    return {
      total: currentPlatformNotes.length,
      published: currentPlatformNotes.filter(n => n.status === 'published').length,
      ideas: currentPlatformNotes.filter(n => n.status === 'idea').length,
      pinned: currentPlatformNotes.filter(n => n.isPinned).length
    };
  }, [notes, filterPlatform]);

  return (
    <div className="space-y-5 pb-12">
      {/* HEADER BANNER */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className={`p-2 rounded-xl text-white shadow-md ${brandBg}`}>
                <StickyNote className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <span>Sổ Tay Ghi Chú Cá Nhân</span>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                  isFb ? 'bg-blue-500/10 text-blue-500 border border-blue-500/30' : 'bg-red-500/10 text-red-500 border border-red-500/30'
                }`}>
                  {isFb ? 'Facebook' : 'YouTube'}
                </span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Ghi chép tự do (Free-style), lưu lại nhật ký đăng bài (ngày đăng, link bài viết, kết quả), ý tưởng và kế hoạch phát triển kênh.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Nhập file JSON */}
            <label
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              title="Nhập ghi chú từ file JSON (Khi chuyển máy hoặc deploy)"
            >
              <Upload className="w-3.5 h-3.5 text-blue-500" />
              <span>Nhập JSON</span>
              <input
                type="file"
                accept=".json"
                onChange={handleImportJson}
                className="hidden"
              />
            </label>

            {/* Tải file JSON */}
            <button
              onClick={handleExportJson}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
              title="Tải toàn bộ ghi chú về máy dạng file JSON dự phòng"
            >
              <Download className="w-3.5 h-3.5 text-amber-500" />
              <span>Tải JSON</span>
            </button>

            {/* Xuất file Markdown */}
            <button
              onClick={handleExportMarkdown}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
              title="Tải toàn bộ ghi chú về máy dạng file Markdown (.md)"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-500" />
              <span>Xuất (.md)</span>
            </button>

            <button
              onClick={handleOpenCreateModal}
              className={`px-4 py-2 rounded-xl text-white font-bold text-xs sm:text-sm shadow-md transition flex items-center gap-2 ${brandBg} hover:opacity-90`}
            >
              <Plus className="w-4 h-4" />
              <span>+ Viết Ghi Chú</span>
            </button>
          </div>
        </div>

        {/* STATS QUICK CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100 dark:border-slate-800/80">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Tổng Ghi Chép</span>
            <span className="text-xl font-black text-slate-900 dark:text-white mt-0.5 block">{stats.total}</span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-800/40">
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 block">Đã Đăng Bài</span>
            <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 block">{stats.published}</span>
          </div>
          <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-800/40">
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 block">Ý Tưởng Mới</span>
            <span className="text-xl font-black text-amber-600 dark:text-amber-400 mt-0.5 block">{stats.ideas}</span>
          </div>
          <div className="p-3 rounded-xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/50 dark:border-purple-800/40">
            <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 block">Đã Ghim Lên Đầu</span>
            <span className="text-xl font-black text-purple-600 dark:text-purple-400 mt-0.5 block">{stats.pinned}</span>
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo tiêu đề, ngày (vd: 29/11), link bài, nội dung..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Nền tảng toggle */}
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 text-xs">
            <button
              onClick={() => setFilterPlatform(platform)}
              className={`px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1.5 ${
                filterPlatform === platform
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              {isFb ? <Facebook className="w-3.5 h-3.5 text-blue-500" /> : <Youtube className="w-3.5 h-3.5 text-red-500" />}
              <span>{isFb ? 'Facebook' : 'YouTube'}</span>
            </button>
            <button
              onClick={() => setFilterPlatform('all')}
              className={`px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 ${
                filterPlatform === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <span>Tất Cả Sổ</span>
            </button>
          </div>

          {/* Status select */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="published">✅ Đã đăng bài</option>
            <option value="idea">💡 Ý tưởng mới</option>
            <option value="draft">📝 Bản nháp / Kịch bản</option>
            <option value="todo">🎯 Cần làm</option>
          </select>

          {tagFilter && (
            <button
              onClick={() => setTagFilter('')}
              className="px-2.5 py-1.5 rounded-xl bg-red-500/10 text-red-500 border border-red-500/30 text-xs font-bold flex items-center gap-1"
            >
              <span>Tag: #{tagFilter}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* NOTES LIST */}
      {loading ? (
        <div className="py-16 text-center text-slate-500 dark:text-slate-400">
          <StickyNote className="w-8 h-8 mx-auto animate-bounce mb-2 opacity-50" />
          <p className="text-xs">Đang mở sổ tay ghi chép...</p>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-12 text-center bg-slate-50/50 dark:bg-slate-900/30">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mb-3">
            <BookOpen className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
            {searchQuery || statusFilter !== 'all' || tagFilter
              ? 'Không tìm thấy ghi chú nào phù hợp bộ lọc'
              : 'Sổ tay hiện đang trống'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            Hãy bấm nút bên dưới để lưu lại bài bạn vừa đăng hôm nay, link bài viết hoặc những ý tưởng sáng tạo tiếp theo!
          </p>
          <button
            onClick={handleOpenCreateModal}
            className={`mt-4 px-4 py-2 rounded-xl text-white font-bold text-xs shadow-md transition ${brandBg} hover:opacity-90 inline-flex items-center gap-1.5`}
          >
            <Plus className="w-4 h-4" />
            <span>Viết ghi chú đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredNotes.map((note) => {
            const statusInfo = STATUS_CONFIG[note.status] || STATUS_CONFIG.published;
            const StatusIcon = statusInfo.icon;
            const isNoteFb = note.platform === 'facebook';

            return (
              <div
                key={note.id}
                className={`rounded-2xl border transition duration-200 flex flex-col justify-between p-4.5 bg-white dark:bg-slate-900 shadow-xs hover:shadow-md ${
                  note.isPinned
                    ? 'border-amber-400/80 dark:border-amber-500/50 ring-1 ring-amber-400/30 dark:ring-amber-500/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  {/* Top Bar: Date, Platform, Status, Pin */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {/* Platform Icon */}
                      <span className={`p-1 rounded-md text-[10px] font-bold inline-flex items-center gap-1 ${
                        isNoteFb ? 'bg-blue-500/10 text-blue-500' : 'bg-red-500/10 text-red-500'
                      }`}>
                        {isNoteFb ? <Facebook className="w-3 h-3" /> : <Youtube className="w-3 h-3" />}
                        <span>{isNoteFb ? 'FB' : 'YT'}</span>
                      </span>

                      {/* Date Badge */}
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[11px] font-mono font-bold flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        <span>{note.date || 'Hôm nay'}</span>
                      </span>

                      {/* Status Badge */}
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border flex items-center gap-1 ${statusInfo.badge}`}>
                        <StatusIcon className="w-3 h-3" />
                        <span>{statusInfo.label}</span>
                      </span>
                    </div>

                    {/* Pin button */}
                    <button
                      onClick={() => handleTogglePin(note.id)}
                      className={`p-1 rounded-lg transition ${
                        note.isPinned
                          ? 'text-amber-500 bg-amber-500/10'
                          : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                      title={note.isPinned ? 'Bỏ ghim' : 'Ghim lên đầu sổ'}
                    >
                      <Pin className={`w-3.5 h-3.5 ${note.isPinned ? 'fill-current rotate-45' : ''}`} />
                    </button>
                  </div>

                  {/* Title */}
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug mb-2">
                    {note.title}
                  </h4>

                  {/* Post link (if available) */}
                  {note.postUrl && (
                    <div className="mb-2.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500 truncate flex items-center gap-1 max-w-[200px] text-[11px] font-mono">
                        <LinkIcon className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{note.postUrl}</span>
                      </span>
                      <a
                        href={note.postUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-500 hover:text-blue-600 dark:text-blue-400 font-bold text-[11px] shrink-0 inline-flex items-center gap-0.5"
                      >
                        <span>Mở</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  {/* Free-style Content */}
                  <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line mb-3 font-normal line-clamp-6">
                    {note.content}
                  </div>

                  {/* Tags */}
                  {note.tags && note.tags.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap mb-3">
                      {note.tags.map((tag, idx) => (
                        <button
                          key={idx}
                          onClick={() => setTagFilter(tag)}
                          className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-400 text-[10px] font-medium transition"
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Card Actions Bottom */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                  <span className="text-[10px] text-slate-400">
                    {note.updatedAt ? new Date(note.updatedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleCopyNote(note)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      title="Copy nội dung ghi chú"
                    >
                      {copiedNoteId === note.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => handleOpenEditModal(note)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-blue-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      title="Chỉnh sửa ghi chú"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteNote(note.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      title="Xóa ghi chú"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT NOTE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`p-1.5 rounded-lg text-white ${brandBg}`}>
                  <StickyNote className="w-4 h-4" />
                </span>
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                  {editingNoteId ? 'Chỉnh Sửa Ghi Chú' : 'Viết Ghi Chú Cá Nhân Mới'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSaveNote} className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              {/* Quick Template Buttons */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-500 block">Chọn nhanh mẫu ghi chép:</span>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => applyTemplate('published')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 font-bold transition flex items-center gap-1"
                  >
                    <span>✅ Mẫu Nhật Ký Đã Đăng</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTemplate('idea')}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/20 font-bold transition flex items-center gap-1"
                  >
                    <span>💡 Mẫu Lên Ý Tưởng Mới</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTemplate('weekly')}
                    className="px-2.5 py-1 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/30 hover:bg-purple-500/20 font-bold transition flex items-center gap-1"
                  >
                    <span>🎯 Mẫu Checklist Tuần</span>
                  </button>
                </div>
              </div>

              {/* Title & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Tiêu đề ghi chú (*):</label>
                  <input
                    type="text"
                    placeholder="VD: Đã đăng video Shorts về Nghị lực vươn lên..."
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Ngày ghi:</label>
                    <button
                      type="button"
                      onClick={() => setFormDate(getTodayVnDate())}
                      className="text-[10px] text-blue-500 hover:underline font-bold"
                    >
                      Hôm nay
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="29/11/2026"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>
              </div>

              {/* Platform & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Nền tảng:</label>
                  <select
                    value={formPlatform}
                    onChange={(e) => setFormPlatform(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold focus:outline-none"
                  >
                    <option value="youtube">🔴 YouTube (Shorts & Video)</option>
                    <option value="facebook">🔵 Facebook (Reels & Fanpage)</option>
                    <option value="all">🌐 Cả 2 nền tảng / Chung</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Trạng thái:</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold focus:outline-none"
                  >
                    <option value="published">✅ Đã đăng bài thành công</option>
                    <option value="idea">💡 Ý tưởng mới</option>
                    <option value="draft">📝 Bản nháp / Đang chuẩn bị</option>
                    <option value="todo">🎯 Cần thực hiện</option>
                  </select>
                </div>
              </div>

              {/* Post URL Link */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-blue-500" />
                  <span>Link bài viết / Video Shorts đã đăng (nếu có):</span>
                </label>
                <input
                  type="url"
                  placeholder="https://youtube.com/shorts/... hoặc https://facebook.com/..."
                  value={formPostUrl}
                  onChange={(e) => setFormPostUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
              </div>

              {/* Free-style Content Area */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span>Nội dung ghi chép tự do (Free-style):</span>
                  <span className="text-[10px] text-slate-400 font-normal">Hỗ trợ xuống dòng, dán link tự do</span>
                </label>
                <textarea
                  rows={8}
                  placeholder="Nhập thoải mái mọi thông tin: kết quả bài đăng, link aff, kinh nghiệm, kịch bản, lời thoại, chỉ số đạt được..."
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
              </div>

              {/* Tags Selector */}
              <div className="space-y-2">
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-amber-500" />
                  <span>Gắn nhãn (Tags):</span>
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {SUGGESTED_TAGS.map((tag) => {
                    const isSelected = formTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleToggleFormTag(tag)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                          isSelected
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Nhập tag tự chọn khác rồi nhấn Enter..."
                    value={customTagInput}
                    onChange={(e) => setCustomTagInput(e.target.value)}
                    onKeyDown={handleAddCustomTag}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomTag}
                    className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs"
                  >
                    Thêm
                  </button>
                </div>
              </div>

              {/* Pin Checkbox */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="pinNote"
                  checked={formIsPinned}
                  onChange={(e) => setFormIsPinned(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                />
                <label htmlFor="pinNote" className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1 cursor-pointer">
                  <Pin className="w-3.5 h-3.5 text-amber-500 fill-current" />
                  <span>Ghim ghi chú này lên đầu sổ tay</span>
                </label>
              </div>

              {/* Modal Footer Buttons */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-50"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={`px-5 py-2 rounded-xl text-white font-bold text-xs shadow-md transition ${brandBg} hover:opacity-90 disabled:opacity-50`}
                >
                  {saving ? 'Đang Lưu...' : editingNoteId ? 'Lưu Thay Đổi' : 'Lưu Vào Sổ Tay'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
