export const PLATFORM_REGISTRY = {
  // Nhóm điều hướng chung
  common: [
    {
      id: 'dashboard',
      label: 'Tổng quan',
      icon: 'LayoutDashboard',
      badge: null,
      status: 'active'
    },
    {
      id: 'ideas',
      label: 'Ý tưởng AI',
      icon: 'Sparkles',
      badge: null,
      status: 'active'
    },
    {
      id: 'media-library',
      label: 'Thư viện Media',
      icon: 'Images',
      badge: null,
      status: 'active',
      platform: 'common'
    },
    {
      id: 'news-radar',
      label: 'Tin tức',
      icon: 'Newspaper',
      badge: 'Hot',
      status: 'active',
      platform: 'common'
    },
    {
      id: 'affiliate',
      label: 'Kho Affiliate',
      icon: 'ShoppingBag',
      badge: 'Shopee & TikTok',
      status: 'active',
      platform: 'common'
    }
  ],

  // Các nền tảng
  platforms: [
    {
      id: 'facebook',
      name: 'Facebook',
      icon: 'Facebook',
      accentColor: 'blue',
      badgeColor: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
      status: 'active',
      defaultOpen: true,
      modules: [
        {
          id: 'facebook-info',
          label: 'Thông tin Trang',
          icon: 'Info',
          status: 'active'
        },
        {
          id: 'facebook-composer',
          label: 'Soạn bài & Đăng',
          icon: 'PenSquare',
          status: 'active'
        },
        {
          id: 'facebook-scheduler',
          label: 'Hẹn giờ đăng',
          icon: 'CalendarClock',
          status: 'active'
        },
        {
          id: 'facebook-analytics',
          label: 'Thống kê & Biểu đồ',
          icon: 'BarChart3',
          badge: 'Mới',
          status: 'active'
        },
        {
          id: 'facebook-autolive',
          label: 'Auto Live Stream',
          icon: 'Radio',
          badge: 'Sắp có',
          status: 'soon',
          platform: 'facebook',
          description: 'Tự động phát lại video clip có sẵn thành luồng trực tiếp (Live Stream) trên Fanpage để kéo tương tác 24/7.',
          features: [
            'Phát lại video lặp vòng (loop) liên tục không cần treo máy',
            'Tự động bình luận và ghim link chốt đơn Shopee khi live',
            'Lên lịch phát luồng theo khung giờ vàng'
          ]
        },
        {
          id: 'facebook-notes',
          label: 'Sổ Tay Ghi Chú',
          icon: 'StickyNote',
          badge: 'Mới',
          status: 'active',
          platform: 'facebook',
          description: 'Sổ tay cá nhân ghi chép tự do, lưu nhật ký đăng bài, link bài viết và ý tưởng cho Fanpage.'
        }
      ]
    },
    {
      id: 'youtube',
      name: 'YouTube',
      icon: 'Youtube',
      accentColor: 'red',
      badgeColor: 'bg-red-500/10 text-red-400 border-red-500/30',
      status: 'active',
      defaultOpen: true,
      modules: [
        {
          id: 'youtube-channel',
          label: 'Kênh & Thống Kê',
          icon: 'BarChart3',
          badge: 'Mới',
          status: 'active',
          platform: 'youtube',
          description: 'Quản lý kênh YouTube, theo dõi số người đăng ký, tổng lượt xem và toàn bộ video xuất bản.',
          features: [
            'Xem số người đăng ký (Subscribers) và tổng lượt xem toàn kênh',
            'Danh sách toàn bộ video từ các xưởng sáng tạo đã đẩy lên kênh',
            'Quản lý kết nối Google Cloud OAuth 2.0 và hạn ngạch API'
          ]
        },
        {
          id: 'youtube-comic-studio',
          label: 'Xưởng Truyện Tranh Shorts AI',
          icon: 'BookOpen',
          badge: 'Hot',
          status: 'active',
          platform: 'youtube',
          description: 'Xưởng sáng tạo video ngụ ngôn triết lý dạng cuộn dọc 9:16 kèm giọng đọc AI đa vai.'
        },
        {
          id: 'youtube-comment-studio',
          label: 'Xưởng Reup Video Thuyết Minh',
          icon: 'Clapperboard',
          badge: 'Mới',
          status: 'active',
          platform: 'youtube',
          description: 'Dựng video Shorts 1080x1920 phong cách Hùng Tích Cực tích hợp sẵn Radar Săn Clip Shorts, giọng VieNeu 48kHz / ghi âm thật và phụ đề giữa màn hình.'
        },
        {
          id: 'youtube-game-studio',
          label: 'Xưởng Game Shorts',
          icon: 'Gamepad2',
          badge: null,
          status: 'active',
          platform: 'youtube',
          description: 'Săn clip game 1 cảnh, tự sinh thoại & nhắc tên game, hỗ trợ 2 kênh Onis Bankai & Kaizo Respawn và xuất Thumbnail 1080x1920 + file MD.'
        },
        {
          id: 'youtube-space-studio',
          label: 'Xưởng Vũ Trụ Tối Giản',
          icon: 'Orbit',
          badge: 'Mới',
          status: 'active',
          platform: 'youtube',
          description: 'Tạo video Shorts đồ họa Telemetry HUD + hành tinh 3D / ảnh minh họa + giọng Hải Đăng vào thẳng SocialHub/vutrutoigian/.'
        },
        {
          id: 'youtube-long-film-studio',
          label: 'Xưởng Phim Dài (Onis)',
          icon: 'Video',
          badge: 'Sắp có',
          status: 'soon',
          platform: 'youtube',
          description: 'Xưởng sản xuất phim hoạt hình kể chuyện dài 8–10 phút (16:9 @ 60fps) phong cách Người que 2-khớp IK tấu hài kết hợp ảnh nền bối cảnh AI và giọng VieNeu đa vai — chi phí 0đ AI Video.',
          features: [
            'Dàn nhân vật Người que 2-khớp IK (khuỷu tay/đầu gối gập mượt): Onis (tóc rối + 2 sừng đỏ + hoodie), bạn đồng hành, NPC & Zombie',
            'Tự động nhép miệng khớp sóng âm VieNeu-TTS theo từng khung hình 60fps, tự chớp mắt & đổi biểu cảm tấu hài',
            'Ghép bối cảnh nền 16:9 (ảnh AI tĩnh / parallax 2.5D), đạo cụ (điện thoại, gậy, chảo, đèn pin) & hiệu ứng chạy/khói bụi',
            'Đạo diễn tự động từ kịch bản JSON 15–25 phân cảnh -> xuất thẳng MP4 1080p 60fps sẵn sàng đăng kênh Onis Bankai'
          ]
        },
        {
          id: 'youtube-notes',
          label: 'Sổ Tay Ghi Chú',
          icon: 'StickyNote',
          badge: 'Mới',
          status: 'active',
          platform: 'youtube',
          description: 'Sổ tay cá nhân ghi chép tự do, lưu nhật ký đăng Shorts/Video, link bài và kế hoạch phát triển kênh.'
        }
      ]
    },
    {
      id: 'tiktok',
      name: 'TikTok',
      icon: 'Music2',
      accentColor: 'pink',
      badgeColor: 'bg-pink-500/10 text-pink-400 border-pink-500/30',
      status: 'soon',
      defaultOpen: false,
      modules: [
        {
          id: 'tiktok-auto',
          label: 'Auto Đăng TikTok',
          icon: 'Share2',
          badge: 'Sắp có',
          status: 'soon',
          platform: 'tiktok',
          description: 'Tự động phân phối clip ngắn lên các tài khoản TikTok cá nhân và TikTok Shop.',
          features: [
            'Tự động chọn hashtag thịnh hành (trending) theo ngành hàng',
            'Hẹn giờ đăng theo khung giờ vàng phân phối thuật toán TikTok',
            'Gắn link sản phẩm TikTok Shop tự động'
          ]
        }
      ]
    }
  ],

  // Cấu hình chân trang Sidebar
  system: [
    {
      id: 'settings',
      label: 'Kênh & Token',
      icon: 'Layers',
      badge: null,
      status: 'active'
    },
    {
      id: 'app-settings',
      label: 'Cài đặt hệ thống',
      icon: 'Settings',
      badge: 'Sắp có',
      status: 'soon',
      platform: 'system',
      description: 'Tuỳ chỉnh nâng cao: Webhook thông báo Telegram, Proxy xoay IP và sao lưu định kỳ.',
      features: [
        'Nhận thông báo bài đăng và lỗi qua Telegram Bot riêng',
        'Tích hợp proxy xoay IP cho các tác vụ crawl dữ liệu',
        'Sao lưu tự động cơ sở dữ liệu hàng tuần'
      ]
    }
  ]
};

// Hàm tra cứu module theo ID
export function findModuleById(moduleId) {
  for (const item of PLATFORM_REGISTRY.common) {
    if (item.id === moduleId) return { ...item, section: 'Chung' };
  }
  for (const plat of PLATFORM_REGISTRY.platforms) {
    for (const mod of plat.modules) {
      if (mod.id === moduleId) {
        return { ...mod, platformName: plat.name, accentColor: plat.accentColor, section: plat.name };
      }
    }
  }
  for (const item of PLATFORM_REGISTRY.system) {
    if (item.id === moduleId) return { ...item, section: 'Hệ thống' };
  }
  return null;
}
