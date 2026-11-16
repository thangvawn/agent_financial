/**
 * Build a printable A4 (210mm x 297mm) Vietnamese study & BCTC practice sheet.
 */

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function buildA4StudySheetHtml({
  courseTitle = 'Khóa học Northstar Finance Lab',
  lessonId = 'lesson',
  lessonTitle = 'Bài học thực hành',
  noteText = '',
  practicePlan = null,
  exportedAt = new Date().toLocaleString('vi-VN'),
} = {}) {
  const safeCourse = escapeHtml(courseTitle)
  const safeLessonId = escapeHtml(lessonId)
  const safeLessonTitle = escapeHtml(lessonTitle || lessonId)
  const safeNotes = escapeHtml(noteText.trim() || 'Chưa có ghi chú cá nhân.')
  const safeBadge = escapeHtml(practicePlan?.badge || 'Thực hành Liên môn')
  const safePlanTitle = escapeHtml(practicePlan?.title || 'Đối chiếu khái niệm trên doanh nghiệp Việt Nam')
  const safePrompt = escapeHtml(
    practicePlan?.prompt || 'Mở BCTC của FPT hoặc HPG để kiểm chứng số liệu thực tế.',
  )
  const tickersText = escapeHtml((practicePlan?.tickers || ['FPT', 'HPG']).join(', '))
  const safeDate = escapeHtml(exportedAt)

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hồ sơ học tập A4 - ${safeLessonTitle}</title>
  <style>
    @page { size: A4 portrait; margin: 16mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0 auto;
      max-width: 210mm;
      min-height: 297mm;
      padding: 16mm;
      font-family: "Be Vietnam Pro", "Inter", system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #ffffff;
      line-height: 1.55;
      font-size: 11pt;
    }
    header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 16px; }
    .eyebrow { font-size: 9pt; text-transform: uppercase; letter-spacing: 0.08em; color: #0f766e; font-weight: 700; }
    h1 { margin: 4px 0; font-size: 17pt; line-height: 1.25; }
    .meta { font-size: 9.5pt; color: #475569; display: flex; flex-wrap: wrap; gap: 14px; }
    section { margin-top: 16px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; }
    section h2 { margin: 0 0 8px; font-size: 11.5pt; color: #0f172a; }
    pre.notes {
      margin: 0;
      white-space: pre-wrap;
      word-break: break-word;
      font-family: inherit;
      font-size: 10.5pt;
      color: #1e293b;
    }
    footer {
      margin-top: 20px;
      padding-top: 10px;
      border-top: 1px solid #e2e8f0;
      font-size: 8.5pt;
      color: #64748b;
    }
    @media print {
      body { padding: 0; min-height: auto; }
    }
  </style>
</head>
<body>
  <header>
    <div class="eyebrow">Northstar Finance Lab · Hồ sơ học tập khổ A4</div>
    <h1>${safeLessonTitle}</h1>
    <div class="meta">
      <span><strong>Khóa học:</strong> ${safeCourse}</span>
      <span><strong>Mã bài:</strong> ${safeLessonId}</span>
      <span><strong>Ngày xuất:</strong> ${safeDate}</span>
    </div>
  </header>

  <section>
    <h2>1. Ghi chú học tập cá nhân</h2>
    <pre class="notes">${safeNotes}</pre>
  </section>

  <section>
    <h2>2. Kế hoạch thực hành trên doanh nghiệp Việt Nam (${safeBadge})</h2>
    <p><strong>Chủ đề:</strong> ${safePlanTitle}</p>
    <p><strong>Nhiệm vụ kiểm chứng:</strong> ${safePrompt}</p>
    <p><strong>Mã VN30 gợi ý:</strong> ${tickersText}</p>
  </section>

  <footer>
    Tài liệu phục vụ mục đích học tập và nghiên cứu độc lập. Các chỉ số minh họa không phải khuyến nghị mua, bán hoặc nắm giữ chứng khoán.
  </footer>
</body>
</html>
`
}
