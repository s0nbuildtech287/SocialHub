const TONE_LABELS = {
  positive_story: 'Tích cực, ấm áp, truyền năng lượng tốt đẹp như kênh Hùng Tích Cực / Ngó Quanh Thế Giới',
  curious_fact: 'Tò mò, sắc bén, giải thích góc nhìn lạ / kiến thức thú vị',
  funny_twist: 'Duyên dáng, hài hước đời thường, dẫn dắt tới cú twist bất ngờ'
};

export function buildReupWebChatPrompt({
  title = '',
  sourceLabel = '',
  durationSec = 25,
  url = '',
  videoUrl = '',
  note = '',
  tone = 'positive_story'
} = {}) {
  const sec = Math.max(10, Number(durationSec) || 25);
  const targetWords = Math.max(45, Math.min(88, Math.round(sec * 2.7)));
  const toneDesc = TONE_LABELS[tone] || TONE_LABELS.positive_story;

  const lines = [
    'Bạn là biên kịch YouTube Shorts triệu view tiếng Việt (phong cách kể chuyện cuốn hút như **Hùng Tích Cực / Ngó Quanh Thế Giới**).',
    'Tôi gửi kèm video/link clip nguồn dưới đây. Hãy XEM KỸ toàn bộ hình ảnh & diễn biến video trước khi viết.',
    '',
    'THÔNG TIN CLIP NGUỒN:',
    title ? `- Tiêu đề gốc: ${title}` : '- Tiêu đề gốc: (Xem theo video đính kèm)',
    sourceLabel ? `- Nguồn: ${sourceLabel}` : '',
    `- Thời lượng gốc: ~${sec} giây`,
    url ? `- Link bài gốc: ${url}` : '',
    videoUrl && videoUrl !== url ? `- Link MP4: ${videoUrl}` : '',
    note ? `- Ghi chú thêm của tôi: ${note}` : '',
    '',
    'MẪU VĂN PHONG CHUẨN CẦN ĐẠT (Học đúng nhịp và cái hồn, không copy chữ):',
    '"Tại sao giữa thời đại máy móc, họ vẫn làm việc này bằng tay? Trong khi in ấn công nghiệp rẻ và nhanh hơn rất nhiều, những nghệ nhân này vẫn tỉ mỉ vẽ từng đường nét siêu nhỏ lên gốm sứ. Đây không chỉ là sản phẩm, đây là nghệ thuật thực thụ. Bạn có sẵn sàng trả tiền gấp nhiều lần để mua đồ vẽ tay không?"',
    '',
    'YÊU CẦU BẮT BUỘC (4 NHỊP):',
    `1. Phong cách: ${toneDesc}.`,
    '2. Nhịp 1 — Hook 3 giây đầu: Đặt câu hỏi nghịch lý hoặc nêu chi tiết bất ngờ ngay câu đầu ("Nhìn thoáng qua tưởng...", "Tại sao...", "Ít ai ngờ..."). CẤM tả thô từng động tác hay mở bài sáo rỗng ("Khoan lướt qua...").',
    '3. Nhịp 2 — Đối lập & chiều sâu: Làm nổi bật công sức, tâm huyết, sự tử tế hoặc nguyên lý thú vị bên trong clip.',
    '4. Nhịp 3 — Câu chốt đắt giá + Nhịp 4 — Câu hỏi mở tự nhiên để kéo bình luận.',
    `5. Độ dài lời thuyết minh tiếng Việt: khoảng ${targetWords} từ (đọc tự nhiên vừa khít ~${sec} giây).`,
    '',
    'TRẢ VỀ ĐÚNG ĐỊNH DẠNG JSON SAU ĐỂ TÔI DÁN THẲNG VÀO TOOL:',
    '{',
    '  "title": "Tiêu đề tiếng Việt tò mò, ngắn gọn để đăng Shorts",',
    '  "fullScript": "Toàn bộ lời thuyết minh tiếng Việt liền mạch 4 nhịp để đọc thu âm",',
    '  "subtitleCues": [',
    '    "cụm phụ đề trọn nghĩa 3-6 từ (không cắt đứt đôi từ ghép)",',
    '    "cụm phụ đề tiếp theo"',
    '  ],',
    '  "commentQuestion": "1 câu hỏi ghim bình luận"',
    '}'
  ];

  return lines.filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
}

export function parseWebChatScriptOutput(rawText, splitFallbackFn) {
  const raw = String(rawText || '').trim();
  if (!raw) return null;

  const extractStructured = (candidate) => {
    try {
      const obj = JSON.parse(candidate);
      if (obj && (obj.fullScript || obj.script)) {
        const fullScript = String(obj.fullScript || obj.script || '').trim();
        const title = String(obj.title || (Array.isArray(obj.titles) ? obj.titles[0] : '') || '').trim();
        const subtitleCues = Array.isArray(obj.subtitleCues) && obj.subtitleCues.length > 0
          ? obj.subtitleCues.map((c) => String(c).trim()).filter(Boolean)
          : (splitFallbackFn ? splitFallbackFn(fullScript) : [fullScript]);
        return {
          title,
          fullScript,
          subtitleCues,
          commentQuestion: String(obj.commentQuestion || '').trim()
        };
      }
    } catch {}
    return null;
  };

  const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const matchJson = cleaned.match(/\{[\s\S]*\}/);
  const parsed = extractStructured(cleaned) || (matchJson ? extractStructured(matchJson[0]) : null);
  if (parsed) return parsed;

  // Fallback: treat plain text pasted from Web Chat directly as fullScript
  return {
    title: '',
    fullScript: raw,
    subtitleCues: splitFallbackFn ? splitFallbackFn(raw) : [raw],
    commentQuestion: ''
  };
}
