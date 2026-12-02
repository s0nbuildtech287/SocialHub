import React, { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  Sun,
  Moon,
  Youtube,
  Facebook,
  Clapperboard,
  Radar,
  ShoppingBag,
  CalendarClock,
  Layers,
  Mic,
  CheckCircle2,
  Zap,
  Shield
} from 'lucide-react';
import Logo from '../common/Logo';
import { useTheme } from '../../context/ThemeContext';
import AuthModal from './AuthModal';

const FEATURES = [
  {
    icon: Clapperboard,
    accent: 'from-amber-500 to-orange-500',
    badge: 'Nổi bật',
    title: 'Xưởng Truyện Tranh Shorts AI',
    description:
      'Tự động cắt khung truyện, lồng tiếng đa nhân vật bằng AI, ghép nhạc nền piano và xuất video 1080×1920 đăng thẳng lên YouTube Shorts.'
  },
  {
    icon: Layers,
    accent: 'from-blue-500 to-indigo-500',
    badge: 'OAuth 2.0',
    title: 'Quản Trị Đa Kênh Tập Trung',
    description:
      'Chuyển đổi tức thì giữa nhiều Fanpage Facebook và kênh YouTube, theo dõi thống kê thời gian thực và đồng bộ trạng thái kết nối.'
  },
  {
    icon: Radar,
    accent: 'from-emerald-500 to-teal-500',
    badge: 'Gemini AI',
    title: 'Radar Tin Tức & Ý Tưởng AI',
    description:
      'Cào tin nóng xu hướng mỗi ngày, biến ý tưởng thành kịch bản viral và chuyển sang trình soạn bài đăng chỉ bằng một cú chạm.'
  },
  {
    icon: ShoppingBag,
    accent: 'from-rose-500 to-pink-500',
    badge: 'Affiliate',
    title: 'Kho Affiliate & Hẹn Giờ Tự Động',
    description:
      'Quản lý sản phẩm Shopee, TikTok Shop, Lazada gắn link bình luận tự động kèm thư viện media và lịch đăng bài xuyên suốt.'
  }
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Kết nối đa kênh',
    desc: 'Liên kết Facebook Page và kênh YouTube qua OAuth 2.0 an toàn trong vài giây.'
  },
  {
    step: '02',
    title: 'AI sản xuất nội dung',
    desc: 'Lên ý tưởng, tạo ảnh truyện tranh, phân vai lồng tiếng AI và dựng video Shorts tự động.'
  },
  {
    step: '03',
    title: 'Xuất bản & tối ưu',
    desc: 'Đẩy thẳng lên YouTube Shorts, lên lịch đăng Facebook và theo dõi hiệu suất tăng trưởng.'
  }
];

export default function LandingPage({ onLoginSuccess }) {
  const { theme, toggleTheme } = useTheme();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState('login');

  const openAuth = (tab = 'login') => {
    setAuthTab(tab);
    setAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text-main)] relative overflow-x-hidden selection:bg-amber-500/30 selection:text-amber-500">
      {/* Subtle Ambient Background Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-48 left-1/2 -translate-x-1/2 w-[780px] h-[440px] rounded-full bg-amber-500/12 dark:bg-amber-500/10 blur-[130px]" />
        <div className="absolute top-[38%] -right-40 w-[420px] h-[420px] rounded-full bg-orange-500/10 dark:bg-indigo-500/10 blur-[140px]" />
        <div className="absolute bottom-0 -left-40 w-[380px] h-[380px] rounded-full bg-amber-400/10 dark:bg-amber-600/8 blur-[130px]" />
      </div>

      {/* Subtle Editorial Grid Overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.03] dark:opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
          backgroundSize: '48px 48px'
        }}
      />

      {/* 1. NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-white/[0.06] bg-white/80 dark:bg-[#070a11]/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="cursor-pointer"
          >
            <Logo className="w-8 h-8" showText />
          </button>

          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-600 dark:text-slate-400">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition">
              Tính năng
            </a>
            <a href="#workflow" className="hover:text-slate-900 dark:hover:text-white transition">
              Quy trình AI
            </a>
            <a href="#studio-preview" className="hover:text-slate-900 dark:hover:text-white transition">
              Giao diện Studio
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Đổi giao diện sáng/tối"
              className="p-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-amber-500/40 transition cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>

            <button
              type="button"
              onClick={() => openAuth('register')}
              className="hidden sm:inline-flex px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition cursor-pointer"
            >
              Đăng ký
            </button>

            <button
              type="button"
              onClick={() => openAuth('login')}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 flex items-center gap-1.5 transition cursor-pointer"
            >
              <span>Đăng nhập</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION */}
      <main className="relative z-10">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-16 sm:pb-20 text-center">
          {/* Eyebrow Pill */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-600 dark:text-amber-400 text-xs font-semibold mb-7">
            <Sparkles className="w-3.5 h-3.5" />
            <span>SocialHub v2.0 · Omnichannel AI Studio</span>
          </div>

          {/* Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12] max-w-3xl mx-auto">
            Vận hành đa kênh{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-500 to-amber-400">
              tự động hoá bằng AI
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mt-5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
            Một không gian làm việc gọn gàng để quản trị Facebook Page, YouTube Shorts,
            dựng video truyện tranh lồng tiếng AI và tối ưu nguồn thu Affiliate mỗi ngày.
          </p>

          {/* CTA Buttons */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-sm shadow-xl shadow-amber-500/25 flex items-center justify-center gap-2 transition hover:-translate-y-0.5 cursor-pointer"
            >
              <span>Đăng nhập vào Studio</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <a
              href="#features"
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-white dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 font-semibold text-sm transition flex items-center justify-center gap-2"
            >
              <span>Khám phá tính năng</span>
            </a>
          </div>

          {/* Trust Micro-strip */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Kết nối trực tiếp YouTube OAuth 2.0
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Render Shorts 1080×1920 lồng tiếng đa vai
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Quản lý nhiều Page Facebook cùng lúc
            </span>
          </div>

          {/* 3. SLEEK STUDIO PREVIEW MOCKUP */}
          <div id="studio-preview" className="mt-14 sm:mt-16 max-w-5xl mx-auto">
            <div className="rounded-3xl border border-slate-200/90 dark:border-white/10 bg-white/90 dark:bg-[#0e1526]/90 backdrop-blur-xl shadow-2xl shadow-slate-900/10 dark:shadow-black/50 overflow-hidden text-left">
              {/* Fake Window Topbar */}
              <div className="px-4 sm:px-5 py-3 border-b border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between bg-slate-50/80 dark:bg-white/[0.02]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-3 py-0.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200/80 dark:border-white/5">
                  socialhub.studio / dashboard
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="hidden sm:inline">Hệ thống sẵn sàng</span>
                </div>
              </div>

              {/* Preview Body */}
              <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left: Connected Channels & Quick Stats */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                      Kênh đang hoạt động
                    </div>
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#151f38] border border-slate-200/70 dark:border-white/[0.06]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center">
                            <Youtube className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white">
                              YouTube Shorts Hub
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Đồng bộ OAuth 2.0 · Auto Upload
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          Live
                        </span>
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#151f38] border border-slate-200/70 dark:border-white/[0.06]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
                            <Facebook className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white">
                              Facebook Omnichannel
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Soạn bài, hẹn giờ & Shopee comment
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          Active
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Pipeline Video</div>
                      <div className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                        1080×1920
                      </div>
                      <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                        Ken Burns + AI Voice
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Tự động hoá</div>
                      <div className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                        1-Click
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                        Render & Push thẳng
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Comic AI Studio Pipeline Card */}
                <div className="lg:col-span-7 p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-[#111a2e] text-white border border-white/10 flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-amber-500/15 blur-3xl pointer-events-none" />

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                        <Zap className="w-3.5 h-3.5" />
                        Xưởng Truyện Tranh Shorts AI
                      </span>
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 text-slate-200 font-medium">
                        Auto Panel Sync
                      </span>
                    </div>

                    <h3 className="text-lg sm:text-xl font-bold leading-snug">
                      Từ 1 bức ảnh truyện tranh thành video Shorts triệu view trong chưa đầy 1 phút
                    </h3>
                    <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                      Tự động tách từng khung tranh, phân vai diễn viên lồng tiếng Việt/Anh chuẩn ngữ điệu, trộn nhạc nền piano và gắn ảnh bìa toàn cảnh trước khi đẩy thẳng lên YouTube.
                    </p>
                  </div>

                  <div className="mt-6 grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-xl bg-white/[0.06] border border-white/10">
                      <Clapperboard className="w-4 h-4 text-amber-400 mb-1.5" />
                      <div className="text-xs font-bold">Cắt 11+ khung</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">OpenCV chính xác</div>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.06] border border-white/10">
                      <Mic className="w-4 h-4 text-orange-400 mb-1.5" />
                      <div className="text-xs font-bold">Đa giọng đọc AI</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">Phân vai tự nhiên</div>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.06] border border-white/10">
                      <CalendarClock className="w-4 h-4 text-emerald-400 mb-1.5" />
                      <div className="text-xs font-bold">Push YouTube</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">Chuẩn SEO #Shorts</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. FEATURES BENTO GRID */}
        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="text-center max-w-xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
              Tính năng cốt lõi
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Mọi công cụ bạn cần, không rườm rà
            </h2>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400">
              Thiết kế tinh gọn cho nhà sáng tạo nội dung và đội nhóm vận hành nhiều kênh cùng lúc.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="group p-6 rounded-3xl bg-white dark:bg-[#0e1526] border border-slate-200/90 dark:border-white/[0.08] hover:border-amber-500/40 shadow-sm hover:shadow-xl hover:shadow-amber-500/5 transition-all duration-300"
                >
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div
                      className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${item.accent} text-white flex items-center justify-center shadow-lg`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/5">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. 3-STEP WORKFLOW */}
        <section id="workflow" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="rounded-3xl bg-white/80 dark:bg-[#0e1526]/80 border border-slate-200/80 dark:border-white/[0.08] p-6 sm:p-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
                  Quy trình tinh gọn
                </span>
                <h2 className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
                  3 bước vận hành tự động mỗi ngày
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
              >
                <span>Bắt đầu phiên làm việc</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {WORKFLOW_STEPS.map((s) => (
                <div
                  key={s.step}
                  className="p-5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.05]"
                >
                  <div className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-500 to-orange-500">
                    {s.step}
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                    {s.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. BOTTOM CTA */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-20 text-center">
          <div className="rounded-3xl p-8 sm:p-12 bg-gradient-to-br from-slate-900 via-[#121c33] to-slate-950 text-white border border-white/10 shadow-2xl relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.22),transparent_55%)] pointer-events-none" />
            <div className="relative z-10">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-[11px] font-semibold mb-4">
                <Shield className="w-3.5 h-3.5" />
                <span>Không gian quản trị bảo mật</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Sẵn sàng mở Studio đa kênh của bạn?
              </h2>
              <p className="mt-2.5 text-xs sm:text-sm text-slate-300 max-w-md mx-auto">
                Đăng nhập để truy cập toàn bộ công cụ sáng tạo nội dung, render Shorts AI và quản trị kênh.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/25 flex items-center gap-2 transition cursor-pointer"
                >
                  <span>Đăng nhập ngay</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 7. MINIMAL FOOTER */}
      <footer className="relative z-10 border-t border-slate-200/80 dark:border-white/[0.06] py-6 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <Logo className="w-5 h-5" />
            <span className="font-semibold text-slate-700 dark:text-slate-300">SocialHub Platform</span>
            <span>· Omnichannel AI Studio</span>
          </div>
          <span>© {new Date().getFullYear()} SocialHub. Bảo lưu mọi quyền.</span>
        </div>
      </footer>

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        initialTab={authTab}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(user) => {
          setAuthModalOpen(false);
          onLoginSuccess(user);
        }}
      />
    </div>
  );
}
