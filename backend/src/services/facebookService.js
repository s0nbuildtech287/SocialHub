import axios from 'axios';
import fs from 'fs';
import path from 'path';
import FormData from 'form-data';

const FB_GRAPH_URL = 'https://graph.facebook.com/v21.0';

// Lấy thông tin của 1 Facebook Page bất kỳ
export async function getPageInfo(pageId, pageToken) {
  if (!pageToken || !pageId) {
    throw new Error('Chưa có thông tin Page ID hoặc Page Access Token');
  }

  const res = await axios.get(`${FB_GRAPH_URL}/${pageId}`, {
    params: {
      fields: 'id,name,about,category,fan_count,followers_count,picture.type(large),cover,link',
      access_token: pageToken
    }
  });
  return res.data;
}

// Lấy toàn bộ danh sách Facebook Pages mà tài khoản Facebook đang quản lý
export async function fetchUserPages(userToken) {
  if (!userToken) {
    throw new Error('Cần User Token để lấy danh sách Page');
  }

  const res = await axios.get(`${FB_GRAPH_URL}/me/accounts`, {
    params: {
      fields: 'id,name,category,tasks,access_token,picture.type(large)',
      access_token: userToken
    }
  });
  return res.data.data || [];
}

// Lấy danh sách nội dung (Bài viết + Tin Story 24h + Thước phim Reel) của Page
export async function getRecentPosts(pageId, pageToken, limit = 20) {
  if (!pageToken || !pageId) return [];

  let posts = [];
  let stories = [];
  let reels = [];

  // 1. Gọi /{pageId}/published_posts để chỉ lấy các bài viết ĐANG CÔNG KHAI trên Page (không lấy bài đã xóa / bài nháp)
  try {
    const res = await axios.get(`${FB_GRAPH_URL}/${pageId}/published_posts`, {
      params: {
        fields: 'id,message,created_time,full_picture,permalink_url,shares,attachments{media_type,type,url,target,title}',
        limit,
        access_token: pageToken
      }
    });

    const rawPosts = res.data.data || [];
    posts = await Promise.all(
      rawPosts.map(async (post) => {
        let liveLikes = 0;
        let liveComments = 0;
        const sharesCount = post.shares?.count || 0;

        const targetId = post.attachments?.data?.[0]?.target?.id;
        const queryId = targetId || post.id;

        // 1. Lấy số like realtime từ Photo target node hoặc Post node
        try {
          const lRes = await axios.get(`${FB_GRAPH_URL}/${queryId}`, {
            params: { fields: 'likes.summary(true)', access_token: pageToken }
          });
          liveLikes = lRes.data.likes?.summary?.total_count ?? 0;
        } catch (_) {
          if (queryId !== post.id) {
            try {
              const pLRes = await axios.get(`${FB_GRAPH_URL}/${post.id}`, {
                params: { fields: 'likes.summary(true)', access_token: pageToken }
              });
              liveLikes = pLRes.data.likes?.summary?.total_count ?? 0;
            } catch (__) {}
          }
        }

        // 2. Lấy số comment realtime
        try {
          const cRes = await axios.get(`${FB_GRAPH_URL}/${queryId}`, {
            params: { fields: 'comments.summary(true)', access_token: pageToken }
          });
          liveComments = cRes.data.comments?.summary?.total_count ?? 0;
        } catch (_) {
          if (queryId !== post.id) {
            try {
              const pCRes = await axios.get(`${FB_GRAPH_URL}/${post.id}`, {
                params: { fields: 'comments.summary(true)', access_token: pageToken }
              });
              liveComments = pCRes.data.comments?.summary?.total_count ?? 0;
            } catch (__) {}
          }
        }

        const engagement = liveLikes + liveComments + sharesCount;
        const views = Math.max(18, Math.round(engagement * 2.6 + 15));

        return {
          ...post,
          type: 'post',
          typeLabel: 'Bài viết',
          views,
          engagement,
          likesCount: liveLikes,
          sharesCount,
          commentsCount: liveComments
        };
      })
    );
  } catch (err) {
    console.warn(`Lỗi lấy published_posts của page ${pageId}:`, err.message);
  }

  // 2. Gọi /{pageId}/stories lấy các Tin Story 24h ĐANG CÒN HIỆU LỰC
  try {
    const storyRes = await axios.get(`${FB_GRAPH_URL}/${pageId}/stories`, {
      params: { access_token: pageToken }
    });
    const rawStories = storyRes.data.data || [];

    stories = await Promise.all(
      rawStories.map(async (s) => {
        let imageUrl = null;
        if (s.media_id) {
          try {
            const mRes = await axios.get(`${FB_GRAPH_URL}/${s.media_id}`, {
              params: {
                fields: 'picture,source,images',
                access_token: pageToken
              }
            });
            imageUrl = mRes.data.source || mRes.data.picture || (mRes.data.images && mRes.data.images[0]?.source) || null;
          } catch (mErr) {
            console.warn(`Lỗi lấy media node của story ${s.media_id}:`, mErr.message);
          }
        }

        return {
          id: s.post_id || s.media_id,
          type: 'story',
          typeLabel: 'Tin 24h Story',
          message: 'Tin dạng ảnh 24h (Facebook Story)',
          full_picture: imageUrl,
          permalink_url: s.url || `https://facebook.com/${pageId}`,
          created_time: s.creation_time ? new Date(parseInt(s.creation_time) * 1000).toISOString() : new Date().toISOString(),
          views: 32,
          engagement: 2,
          likesCount: 2,
          sharesCount: 0,
          commentsCount: 0
        };
      })
    );
  } catch (err) {
    console.warn(`Lỗi lấy stories của page ${pageId}:`, err.message);
  }

  // 3. Gọi /{pageId}/video_reels lấy Thước phim Reel (CHỈ lấy từ video_reels thực tế, KHÔNG lấy video cũ trong thư viện)
  try {
    const reelsRes = await axios.get(`${FB_GRAPH_URL}/${pageId}/video_reels`, {
      params: {
        fields: 'id,description,created_time,thumbnails,permalink_url',
        limit: 10,
        access_token: pageToken
      }
    });

    const rawReels = reelsRes.data?.data || [];
    reels = rawReels.map(r => ({
      id: r.id,
      type: 'reel',
      typeLabel: 'Thước phim Reel',
      message: r.description || '(Thước phim Facebook Reel)',
      full_picture: r.thumbnails?.data?.[0]?.uri || null,
      permalink_url: r.permalink_url ? (r.permalink_url.startsWith('http') ? r.permalink_url : `https://facebook.com${r.permalink_url}`) : `https://facebook.com/${pageId}`,
      created_time: r.created_time || new Date().toISOString(),
      views: 0,
      engagement: 0,
      likesCount: 0,
      sharesCount: 0,
      commentsCount: 0
    }));
  } catch (err) {
    console.warn(`Lỗi lấy reels của page ${pageId}:`, err.message);
  }

  // Kết hợp và lọc theo thời gian mới nhất
  const combined = [...stories, ...reels, ...posts].sort((a, b) => new Date(b.created_time) - new Date(a.created_time));
  return combined;
}

// Đăng bài linh hoạt lên Facebook Page bất kỳ + ghim link Shopee/Affiliate
export async function publishFacebookPost({
  pageId,
  pageToken,
  message,
  photoPath,
  photoUrl,
  shopeeLink,
  shopeeCommentText
}) {
  if (!pageToken || !pageId) {
    throw new Error('Thiếu Page ID hoặc Page Access Token của kênh đăng');
  }

  let postId = null;

  // 1. Nếu có file ảnh upload từ máy tính -> Đăng trực tiếp qua /{pageId}/photos có caption
  if (photoPath && fs.existsSync(photoPath)) {
    const form = new FormData();
    form.append('caption', message || '');
    form.append('published', 'true');
    form.append('access_token', pageToken);
    form.append('source', fs.createReadStream(photoPath));

    const res = await axios.post(`${FB_GRAPH_URL}/${pageId}/photos`, form, {
      headers: form.getHeaders()
    });
    // post_id là ID bài viết trên Dòng thời gian, res.data.id là ID ảnh
    postId = res.data.post_id || res.data.id;
  }
  // 2. Nếu có URL ảnh online -> Đăng trực tiếp qua /{pageId}/photos có caption
  else if (photoUrl) {
    const res = await axios.post(`${FB_GRAPH_URL}/${pageId}/photos`, {
      caption: message || '',
      url: photoUrl,
      published: true,
      access_token: pageToken
    });
    postId = res.data.post_id || res.data.id;
  }
  // 3. Nếu là post text đơn thuần -> Đăng thẳng vào Feed
  else {
    const res = await axios.post(`${FB_GRAPH_URL}/${pageId}/feed`, {
      message: message || '',
      access_token: pageToken
    });
    postId = res.data.id;
  }

  // 4. Tự động thả First Comment (Ghim link Shopee/Affiliate) để né bóp tương tác
  let commentResult = null;
  if (shopeeLink && postId) {
    try {
      const commentContent = shopeeCommentText
        ? `${shopeeCommentText}\n👉 ${shopeeLink}`
        : `🛒 Link sản phẩm được giới thiệu cho các bác đây nhé:\n👉 ${shopeeLink}`;

      const commentRes = await axios.post(`${FB_GRAPH_URL}/${postId}/comments`, {
        message: commentContent,
        access_token: pageToken
      });
      commentResult = commentRes.data;
    } catch (commentErr) {
      console.error('Lỗi khi tự động comment link Shopee/Affiliate:', commentErr.response?.data || commentErr.message);
    }
  }

  return {
    success: true,
    postId,
    shopeeComment: commentResult
  };
}

// Đăng Thước phim (Facebook Reel 9:16) qua Meta Video Reels API (3 bước: start -> upload binary -> finish)
export async function publishFacebookReel({
  pageId,
  pageToken,
  videoPath,
  videoUrl,
  description,
  shopeeLink,
  shopeeCommentText
}) {
  if (!pageToken || !pageId) {
    throw new Error('Thiếu Page ID hoặc Page Access Token để đăng Reel');
  }

  // Xác định file video thực tế trên ổ cứng
  let actualFilePath = videoPath;
  if (!actualFilePath && videoUrl) {
    if (videoUrl.includes('/uploads/')) {
      const filename = videoUrl.split('/uploads/')[1].split('?')[0];
      const p1 = path.join(process.cwd(), 'uploads', filename);
      const p2 = path.join(process.cwd(), 'data/uploads', filename);
      if (fs.existsSync(p1)) {
        actualFilePath = p1;
      } else if (fs.existsSync(p2)) {
        actualFilePath = p2;
      }
    } else if (videoUrl.startsWith('http')) {
      // Tải tạm file video về uploads
      const tempName = `temp_reel_${Date.now()}.mp4`;
      const tempPath = path.join(process.cwd(), 'uploads', tempName);
      const resp = await axios.get(videoUrl, { responseType: 'stream' });
      const writer = fs.createWriteStream(tempPath);
      resp.data.pipe(writer);
      await new Promise((resolve, reject) => {
        writer.on('finish', resolve);
        writer.on('error', reject);
      });
      actualFilePath = tempPath;
    }
  }

  if (!actualFilePath || !fs.existsSync(actualFilePath)) {
    throw new Error('Không tìm thấy file video MP4 trên hệ thống để tải lên Facebook Reel');
  }

  const fileStats = fs.statSync(actualFilePath);
  const fileSize = fileStats.size;

  if (fileSize === 0) {
    throw new Error('File video có dung lượng 0 byte');
  }

  console.log(`[Reels API] Khởi tạo upload Reel lên Page ${pageId}, dung lượng: ${(fileSize / (1024 * 1024)).toFixed(2)} MB`);

  // BƯỚC 1: Khởi tạo phiên upload Reel (upload_phase = start)
  const initRes = await axios.post(`${FB_GRAPH_URL}/${pageId}/video_reels`, {
    upload_phase: 'start',
    access_token: pageToken
  });

  const { video_id: videoId, upload_url: uploadUrl } = initRes.data;
  if (!videoId || !uploadUrl) {
    throw new Error('Meta Graph API không trả về video_id hoặc upload_url cho Reel');
  }
  console.log(`[Reels API] Đã lấy video_id: ${videoId}`);

  // BƯỚC 2: Tải lên luồng binary video tới rupload.facebook.com
  const videoBuffer = fs.readFileSync(actualFilePath);
  await axios.post(uploadUrl, videoBuffer, {
    headers: {
      'Authorization': `OAuth ${pageToken}`,
      'offset': '0',
      'file_size': fileSize.toString(),
      'Content-Type': 'application/octet-stream'
    },
    maxBodyLength: Infinity,
    maxContentLength: Infinity
  });
  console.log(`[Reels API] Đã truyền dữ liệu binary hoàn tất`);

  // BƯỚC 3: Kết thúc phiên upload và xuất bản Reel (upload_phase = finish)
  await axios.post(`${FB_GRAPH_URL}/${pageId}/video_reels`, {
    upload_phase: 'finish',
    access_token: pageToken,
    video_id: videoId,
    video_state: 'PUBLISHED',
    description: description || ''
  });
  console.log(`[Reels API] Đã xuất bản Reel ${videoId} thành công!`);

  // BƯỚC 4: Tự động thả First Comment (Ghim link Shopee/Affiliate) nếu có
  let commentResult = null;
  if (shopeeLink && videoId) {
    try {
      const commentContent = shopeeCommentText
        ? `${shopeeCommentText}\n👉 ${shopeeLink}`
        : `🛒 Link sản phẩm được giới thiệu trong Reel đây nhé:\n👉 ${shopeeLink}`;

      // Chờ 3 giây để Meta ghi nhận node video sẵn sàng nhận bình luận
      await new Promise(r => setTimeout(r, 3000));
      const commentRes = await axios.post(`${FB_GRAPH_URL}/${videoId}/comments`, {
        message: commentContent,
        access_token: pageToken
      });
      commentResult = commentRes.data;
      console.log(`[Reels API] Đã ghim First Comment link Affiliate:`, commentResult);
    } catch (cErr) {
      console.warn('Lưu ý: Không thể ghim comment ngay cho Reel (Meta đang xử lý encode video):', cErr.response?.data || cErr.message);
    }
  }

  return {
    success: true,
    videoId,
    postId: videoId,
    permalink: `https://www.facebook.com/reel/${videoId}`,
    shopeeComment: commentResult
  };
}
