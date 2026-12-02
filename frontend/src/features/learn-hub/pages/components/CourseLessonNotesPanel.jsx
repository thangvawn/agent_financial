import { useState } from 'react'
import { Clock, Copy, Download, FileText, Printer, RotateCcw } from 'lucide-react'

import { getCoursePracticePlan } from '../../content/coursePracticeMap'
import { buildA4StudySheetHtml } from '../../utils/a4StudySheetBuilder'
import { useAccountId } from '../../../../shared/auth/accountContext'
import { lessonNoteKeys } from '../../utils/lessonNoteStorage'
import './course-learning-loop.css'

function readStoredNote(current, legacy) {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(current) ?? window.localStorage.getItem(legacy) ?? ''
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

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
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
  const accountId = useAccountId()
  const { current: storageKey, legacy } = lessonNoteKeys(accountId, sessionId, courseId, lessonId)
  const [noteText, setNoteText] = useState(() => readStoredNote(storageKey, legacy))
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
    downloadTextFile(`${lessonId || 'lesson'}-notes.md`, markdown, 'text/markdown;charset=utf-8')
    setStatusLabel('Đã tải tệp ghi chú .md')
  }

  function exportA4StudySheet() {
    const practicePlan = getCoursePracticePlan(courseId)
    const html = buildA4StudySheetHtml({
      courseTitle,
      lessonId,
      lessonTitle,
      noteText,
      practicePlan,
    })
    downloadTextFile(`${lessonId || 'lesson'}-ho-so-hoc-tap-a4.html`, html, 'text/html;charset=utf-8')
    setStatusLabel('Đã xuất bản in Hồ sơ học tập khổ A4')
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
          <button type="button" className="lhc-btn lhc-btn--outline" onClick={downloadMarkdown} disabled={!noteText.trim()}>
            <Download size={14} />
            <span>Xuất .md</span>
          </button>
          <button
            type="button"
            data-testid="export-a4-study-sheet"
            className="lhc-btn lhc-btn--primary"
            onClick={exportA4StudySheet}
          >
            <Printer size={14} />
            <span>Bản in A4</span>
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
