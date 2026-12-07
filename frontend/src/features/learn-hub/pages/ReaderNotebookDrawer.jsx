import { useEffect, useState } from 'react'
import { BookOpen, NotebookPen, Search, Sparkles, Volume2, VolumeX, X } from 'lucide-react'
import { assistItemPage, fetchItemNotebookLm, searchItemPages } from '../services/libraryNotebookApi'
import { NotebookLmShortcutPane } from './NotebookLmShortcutPane'

export function ReaderNotebookDrawer({
  sessionId,
  itemId,
  book,
  activePage,
  defaultTab = 'assist',
  onJumpPage,
  onInsertNote,
  onNotebookSaved,
  onClose,
}) {
  const [tab, setTab] = useState(defaultTab)
  const [pageNum, setPageNum] = useState(activePage || 1)
  const [question, setQuestion] = useState('')
  const [assistResult, setAssistResult] = useState(null)
  const [searchQ, setSearchQ] = useState('')
  const [searchResult, setSearchResult] = useState(null)
  const [nlmUrl, setNlmUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  useEffect(() => { setPageNum(activePage || 1) }, [activePage])
  useEffect(() => { setTab(defaultTab) }, [defaultTab])

  useEffect(() => {
    if (!sessionId || !itemId) return undefined
    let active = true
    fetchItemNotebookLm(sessionId, itemId)
      .then((res) => { if (active) setNlmUrl(res.notebooklm_url || '') })
      .catch(() => {})
    return () => { active = false }
  }, [sessionId, itemId])

  useEffect(() => () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel()
  }, [])

  function stopSpeech() {
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel()
    setSpeaking(false)
  }

  function toggleSpeech() {
    if (!assistResult?.answer || typeof window === 'undefined' || !window.speechSynthesis) return
    if (speaking) { stopSpeech(); return }
    const utter = new SpeechSynthesisUtterance([assistResult.answer, ...(assistResult.bullets || [])].join('. '))
    utter.lang = 'vi-VN'; utter.rate = 1.02
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utter)
    setSpeaking(true)
  }

  async function runAssist(mode) {
    if (!sessionId || !itemId) return
    if (mode === 'qa' && !question.trim()) { setError('Hãy nhập câu hỏi cho trang này.'); return }
    setBusy(true); setError(''); setStatus('')
    setAssistResult(null)
    stopSpeech()
    try {
      const res = await assistItemPage(sessionId, itemId, {
        mode,
        page: Math.max(1, Number(pageNum) || 1),
        question: question.trim(),
        span: 5,
      })
      setAssistResult(res)
      setStatus(res.cached ? `Tải từ cache (0đ) · Trang ${res.start_page}-${res.end_page}` : `Đã phân tích trang ${res.start_page}-${res.end_page}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function runSearch(event) {
    event.preventDefault()
    if (!sessionId || !itemId || !searchQ.trim()) return
    setBusy(true); setError(''); setStatus('')
    setSearchResult(null)
    try {
      const res = await searchItemPages(sessionId, itemId, searchQ.trim())
      setSearchResult(res)
      const covered = res.indexed_pages ?? res.total_pages
      setStatus(covered < res.total_pages
        ? `Đã tìm trong ${covered} trang đầu của tài liệu ${res.total_pages} trang. Có ${res.hits.length} kết quả.`
        : `Tìm thấy ${res.hits.length} kết quả trong ${res.total_pages} trang.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="br-nb-drawer" aria-label="Trợ lý PDF & Google NotebookLM">
      <div className="br-nb-head">
        <div className="br-nb-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'assist'} className={tab === 'assist' ? 'is-on' : ''} onClick={() => setTab('assist')}><Sparkles size={13} />Trợ lý trang</button>
          <button type="button" role="tab" aria-selected={tab === 'search'} className={tab === 'search' ? 'is-on' : ''} onClick={() => setTab('search')}><Search size={13} />Tìm trong PDF</button>
          <button type="button" role="tab" aria-selected={tab === 'notebooklm'} className={tab === 'notebooklm' ? 'is-on' : ''} onClick={() => setTab('notebooklm')}><BookOpen size={13} />NotebookLM</button>
        </div>
        <button type="button" className="br-btn" onClick={onClose} aria-label="Đóng bảng trợ lý"><X size={14} /></button>
      </div>

      {!itemId ? (
        <p className="br-nb-meta">Đang đồng bộ tài liệu vào Kệ sách cá nhân hoặc bạn cần đăng nhập để dùng Trợ lý &amp; NotebookLM.</p>
      ) : tab === 'assist' ? (
        <div>
          <div className="br-nb-row">
            <label>Trang <input className="br-nb-page-input" type="number" min="1" value={pageNum} onChange={(e) => setPageNum(e.target.value)} /></label>
            <button type="button" className="br-btn br-btn--solid" disabled={busy} onClick={() => runAssist('summary')}>Tóm tắt trang</button>
            <button type="button" className="br-btn" disabled={busy} onClick={() => runAssist('flashcards')}>Câu hỏi ôn tập</button>
            <input className="br-nb-input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Hỏi nhanh về nội dung trang đang đọc..." />
            <button type="button" className="br-btn" disabled={busy} onClick={() => runAssist('qa')}>Hỏi</button>
          </div>
          {assistResult && (
            <div className="br-nb-card">
              <p>{assistResult.answer}</p>
              {assistResult.bullets?.length > 0 && <ul className="br-nb-bullets">{assistResult.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>}
              <div className="br-nb-meta">
                <span>{assistResult.cached ? 'Cache 0đ' : assistResult.provider} · Trang {assistResult.start_page}-{assistResult.end_page}</span>
                <div className="br-nb-row">
                  <button type="button" className="br-btn" onClick={toggleSpeech}>{speaking ? <><VolumeX size={13} />Dừng đọc</> : <><Volume2 size={13} />Đọc to (0đ)</>}</button>
                  <button type="button" className="br-btn br-btn--solid" onClick={() => onInsertNote?.(assistResult.note_markdown)}><NotebookPen size={13} />Chèn vào ghi chú A4</button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : tab === 'search' ? (
        <div>
          <form className="br-nb-row" onSubmit={runSearch}>
            <input className="br-nb-input" value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Tìm từ khóa không dấu hoặc có dấu trong văn bản PDF đã lập chỉ mục..." />
            <button type="submit" className="br-btn br-btn--solid" disabled={busy}>Tìm trang</button>
          </form>
          {searchResult && (
            <div className="br-nb-hits">
              {searchResult.hits.length === 0 ? <p className="br-nb-meta">Không thấy từ khóa trong các trang đã lập chỉ mục.</p>
                : searchResult.hits.map((hit) => (
                  <div className="br-nb-hit" key={hit.page}>
                    <button type="button" className="br-btn br-btn--solid" onClick={() => { setPageNum(hit.page); onJumpPage?.(hit.page) }}>Trang {hit.page}</button>
                    <span>{hit.snippet}</span>
                  </div>
                ))}
            </div>
          )}
        </div>
      ) : (
        <NotebookLmShortcutPane
          sessionId={sessionId}
          itemId={itemId}
          book={book}
          activePage={pageNum}
          nlmUrl={nlmUrl}
          onNlmUrlChange={setNlmUrl}
          onNotebookSaved={onNotebookSaved}
          onStatus={setStatus}
          onError={setError}
        />
      )}

      {status && <p className="br-nb-status" role="status">{status}</p>}
      {error && <p className="br-nb-error" role="alert">{error}</p>}
    </section>
  )
}
