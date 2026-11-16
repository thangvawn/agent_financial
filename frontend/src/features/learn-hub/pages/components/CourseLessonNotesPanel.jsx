import { useState } from 'react'
import { Clock, Copy, Download, FileText, RotateCcw } from 'lucide-react'

import './course-learning-loop.css'

function noteStorageKey(sessionId, courseId, lessonId) {
  return `northstar.learn-hub.notes:${sessionId || 'anonymous'}:${courseId || 'course'}:${lessonId || 'lesson'}`
}

function readStoredNote(storageKey) {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(storageKey) || ''
  } catch {
    return ''
  }
}

function formatVideoTime(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

const NOTE_TEMPLATE = [
  '1. Khái niệm cốt lõi:',
  '- ',
  '',
  '2. Công thức / Tiêu chí kiểm chứng:',
  '- ',
  '',
  '3. Thực hành trên doanh nghiệp Việt Nam (FPT / HPG / VCB):',
  '- ',
].join('\n')

export default function CourseLessonNotesPanel({
  courseId,
  courseTitle,
  lessonId,
  lessonTitle,
  sessionId,
  currentTimeSeconds = 0,
}) {
  const storageKey = noteStorageKey(sessionId, courseId, lessonId)
  const [noteText, setNoteText] = useState(() => readStoredNote(storageKey))
  const [statusLabel, setStatusLabel] = useState('Tự động lưu trên trình duyệt')

  function saveNote(nextValue) {
    setNoteText(nextValue)
    try {
      window.localStorage.setItem(storageKey, nextValue)
      setStatusLabel(`Đã lưu lúc ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`)
    } catch {
      setStatusLabel('Không thể lưu vào bộ nhớ trình duyệt')
    }
  }

  function insertTimestamp() {
    const stamp = `[${formatVideoTime(currentTimeSeconds)}] `
    const prefix = noteText && !noteText.endsWith('\n') ? '\n' : ''
    saveNote(`${noteText}${prefix}${stamp}`)
  }

  function insertTemplate() {
    const nextValue = noteText.trim() ? `${noteText.trim()}\n\n${NOTE_TEMPLATE}` : NOTE_TEMPLATE
    saveNote(nextValue)
  }

  async function copyMarkdown() {
    const markdown = `# ${courseTitle || 'Khóa học'}\n## ${lessonTitle || lessonId}\n\n${noteText}`
    try {
      await navigator.clipboard?.writeText(markdown)
      setStatusLabel('Đã sao chép Markdown')
    } catch {
      setStatusLabel('Trình duyệt chặn quyền sao chép')
    }
  }

  function downloadMarkdown() {
    const markdown = `# ${courseTitle || 'Khóa học'}\n## ${lessonTitle || lessonId}\n\n${noteText}\n`
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${lessonId || 'lesson'}-notes.md`
    anchor.click()
    URL.revokeObjectURL(url)
    setStatusLabel('Đã tải tệp ghi chú .md')
  }

  return (
    <section className="lh-loop-card" aria-label="Ghi chú bài học">
      <div className="lh-loop-note-toolbar">
        <div className="lh-loop-note-toolbar__group">
          <button type="button" className="lhc-btn lhc-btn--outline" onClick={insertTimestamp}>
            <Clock size={14} />
            <span>Chèn mốc [{formatVideoTime(currentTimeSeconds)}]</span>
          </button>
          <button type="button" className="lhc-btn lhc-btn--outline" onClick={insertTemplate}>
            <FileText size={14} />
            <span>Khung ghi chú 3 bước</span>
          </button>
        </div>

        <div className="lh-loop-note-toolbar__group">
          <button type="button" className="lhc-btn lhc-btn--outline" onClick={copyMarkdown} disabled={!noteText.trim()}>
            <Copy size={14} />
            <span>Sao chép</span>
          </button>
          <button type="button" className="lhc-btn lhc-btn--primary" onClick={downloadMarkdown} disabled={!noteText.trim()}>
            <Download size={14} />
            <span>Xuất .md</span>
          </button>
          {noteText.trim() ? (
            <button type="button" className="lhc-btn lhc-btn--outline" onClick={() => saveNote('')}>
              <RotateCcw size={14} />
              <span>Xóa</span>
            </button>
          ) : null}
        </div>
      </div>

      <textarea
        aria-label="Nội dung ghi chú bài học"
        className="lh-loop-note-textarea"
        value={noteText}
        onChange={(event) => saveNote(event.target.value)}
        placeholder="Ghi lại định nghĩa, công thức và các điểm cần kiểm tra lại trên BCTC..."
      />

      <div className="lh-loop-note-status" role="status" aria-live="polite">
        {statusLabel} · Lưu cục bộ cho bài học <strong>{lessonTitle || lessonId}</strong>
      </div>
    </section>
  )
}
