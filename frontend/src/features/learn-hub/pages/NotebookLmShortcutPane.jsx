import { useState } from 'react'
import { Copy, Download, ExternalLink, Send } from 'lucide-react'
import {
  downloadLibraryPdf,
  downloadNotebookMarkdown,
  fetchItemExcerpt,
  saveItemNotebookLm,
} from '../services/libraryNotebookApi'

const NOTEBOOKLM_HOME = 'https://notebooklm.google.com/'
const QUICK_PROMPTS = [
  'Tóm tắt 5 luận điểm quan trọng nhất và trích dẫn số trang cụ thể.',
  'Liên hệ các khái niệm trong tài liệu này với thị trường chứng khoán Việt Nam (VN30 / BCTC).',
  'Rút ra checklist thực hành từng bước từ đoạn đang đọc.',
]

export function NotebookLmShortcutPane({
  sessionId,
  itemId,
  book,
  activePage,
  nlmUrl,
  onNlmUrlChange,
  onNotebookSaved,
  onStatus,
  onError,
}) {
  const [busy, setBusy] = useState(false)
  const [prompt, setPrompt] = useState(QUICK_PROMPTS[0])
  const title = book?.title || 'Tài liệu'

  async function handleDownloadMd() {
    setBusy(true); onError(''); onStatus('')
    try {
      const file = await downloadNotebookMarkdown(sessionId, itemId)
      onStatus(`Đã tải ${file}. Mở NotebookLM → Add source → kéo thả file này vào.`)
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleDownloadPdf() {
    setBusy(true); onError(''); onStatus('')
    try {
      const file = await downloadLibraryPdf(sessionId, itemId)
      onStatus(`Đã tải PDF gốc (${file}). Kéo thả trực tiếp vào Google NotebookLM để nạp nguồn.`)
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleCopyExcerptAndOpen() {
    setBusy(true); onError(''); onStatus('')
    try {
      const res = await fetchItemExcerpt(sessionId, itemId, Math.max(1, Number(activePage) || 1), 5)
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(res.markdown)
      window.open(nlmUrl || NOTEBOOKLM_HOME, '_blank', 'noopener,noreferrer')
      onStatus(`Đã chép trang ${res.start_page}-${res.end_page}. Trong NotebookLM chọn Add source → Copied text → Cmd/Ctrl+V.`)
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleAskOnNotebookLm() {
    const clean = prompt.trim()
    if (!clean) { onError('Hãy nhập câu hỏi trước khi mở NotebookLM.'); return }
    onError(''); onStatus('')
    const fullPrompt = `[Tài liệu: ${title} · Trang ${activePage || 1}]\n${clean}`
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(fullPrompt).catch(() => {})
    }
    window.open(nlmUrl || NOTEBOOKLM_HOME, '_blank', 'noopener,noreferrer')
    onStatus('Đã chép câu hỏi kèm ngữ cảnh sách & mở NotebookLM — chỉ cần dán (Cmd/Ctrl+V) và Enter.')
  }

  async function handleSaveLink(event) {
    event.preventDefault()
    setBusy(true); onError(''); onStatus('')
    try {
      const res = await saveItemNotebookLm(sessionId, itemId, nlmUrl.trim())
      const saved = res.notebooklm_url || ''
      onNlmUrlChange(saved)
      onNotebookSaved?.(saved)
      onStatus(saved ? 'Đã lưu liên kết NotebookLM riêng cho sách này.' : 'Đã gỡ liên kết NotebookLM.')
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="br-nb-sections">
      <div className="br-nb-section">
        <span className="br-nb-label">1. Upload / Đẩy sách vào NotebookLM</span>
        <div className="br-nb-row">
          <button type="button" className="br-btn br-btn--solid" disabled={busy} onClick={handleDownloadMd}><Download size={13} />Tải .md để upload NLM</button>
          {book?.source?.isPrivate && <button type="button" className="br-btn" disabled={busy} onClick={handleDownloadPdf}><Download size={13} />Tải PDF gốc</button>}
          <button type="button" className="br-btn" disabled={busy} onClick={handleCopyExcerptAndOpen}><Copy size={13} />Chép 5 trang &amp; Mở NLM</button>
          <a className="br-btn" href={nlmUrl || NOTEBOOKLM_HOME} target="_blank" rel="noreferrer"><ExternalLink size={13} />{nlmUrl ? 'Mở Notebook đã gắn' : 'Mở NotebookLM'}</a>
        </div>
      </div>

      <div className="br-nb-section">
        <span className="br-nb-label">2. Nút tắt Hỏi trên NotebookLM (kèm tên sách &amp; trang {activePage || 1})</span>
        <div className="br-nb-chips">
          {QUICK_PROMPTS.map((item, idx) => (
            <button key={idx} type="button" className="br-nb-chip" onClick={() => setPrompt(item)}>{idx === 0 ? 'Tóm tắt 5 ý chính' : idx === 1 ? 'Áp dụng TTCK VN' : 'Checklist hành động'}</button>
          ))}
        </div>
        <div className="br-nb-row">
          <input className="br-nb-input" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Nhập câu hỏi bạn muốn hỏi Google NotebookLM..." />
          <button type="button" className="br-btn br-btn--solid" onClick={handleAskOnNotebookLm}><Send size={13} />Chép câu hỏi &amp; Mở NLM</button>
        </div>
      </div>

      <form className="br-nb-section" onSubmit={handleSaveLink}>
        <span className="br-nb-label">3. Liên kết Notebook đã tạo cho sách này (mở lại trong 1 chạm)</span>
        <div className="br-nb-row">
          <input className="br-nb-input" type="url" value={nlmUrl} onChange={(e) => onNlmUrlChange(e.target.value)} placeholder="Dán URL https://notebooklm.google.com/notebook/..." />
          <button type="submit" className="br-btn" disabled={busy}>Lưu liên kết</button>
        </div>
      </form>
    </div>
  )
}
