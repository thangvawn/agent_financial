import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Columns2, Download,
  FileText, Languages, Link2, Maximize2, Minimize2, Unlink2,
} from 'lucide-react'
import { downloadPdf, fileUrl, languages } from './researchApi'
import './paper-reader.css'

const ResearchPdfPane = lazy(() => import('./ResearchPdfPane'))
const narrowScreen = '(max-width: 900px)'
const modes = [
  { id: 'original', label: 'Bản gốc', Icon: FileText },
  { id: 'both', label: 'Song song', Icon: Columns2 },
  { id: 'translated', label: 'Bản dịch', Icon: Languages },
]

function watchViewport(callback) {
  const query = window.matchMedia(narrowScreen)
  query.addEventListener('change', callback)
  return () => query.removeEventListener('change', callback)
}

function PageNavigation({ label, page, total, onChange }) {
  const [draft, setDraft] = useState(null)
  function commit() {
    if (draft !== null && draft.trim() && Number.isSafeInteger(Number(draft))) {
      onChange(Math.max(1, Math.min(total, Number(draft))))
    }
    setDraft(null)
  }
  return (
    <div className="rh-reader__pagination" role="group" aria-label={'Chuyển trang ' + label}>
      <button type="button" aria-label={'Trang trước · ' + label} title="Trang trước"
        disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft size={16} /></button>
      <input type="text" inputMode="numeric" aria-label={'Trang ' + label} value={draft ?? page}
        onFocus={(e) => e.target.select()} onChange={(e) => setDraft(e.target.value)}
        onBlur={commit} onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }} />
      <span aria-label={'Tổng số trang ' + total}>/ {total}</span>
      <button type="button" aria-label={'Trang sau · ' + label} title="Trang sau"
        disabled={page >= total} onClick={() => onChange(page + 1)}><ChevronRight size={16} /></button>
    </div>
  )
}

export default function PaperReader({ paper, sessionId, onClose }) {
  const dialog = useRef(null)
  const workspace = useRef(null)
  const ready = paper.status === 'completed'
  const [choice, setChoice] = useState('both')
  const narrow = useSyncExternalStore(watchViewport, () => window.matchMedia(narrowScreen).matches)
  const mode = !ready ? 'original' : narrow && choice === 'both' ? 'translated' : choice
  const [pages, setPages] = useState({ original: 1, translated: 1 })
  const [zoom, setZoom] = useState('page-width')
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement))
  const [error, setError] = useState('')
  const mapped = ready && paper.route === 'pdf' && paper.pages > 0 && paper.pages === paper.translated_pages
  const pageHint = mapped ? 'Chuyển trang đồng thời ở hai bản.' : 'Hai bản ngắt trang độc lập.'
  const kinds = mode === 'both' ? ['original', 'translated'] : [mode]
  useLayoutEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  function setPage(kind, value) {
    setPages((old) => {
      if (old[kind] === value) return old
      return mapped ? { original: value, translated: value } : { ...old, [kind]: value }
    })
  }
  async function toggleFullscreen() {
    try {
      setError('')
      if (document.fullscreenElement) await document.exitFullscreen()
      else await workspace.current.requestFullscreen()
    } catch {
      setError('Trình duyệt chưa cho phép chuyển chế độ toàn màn hình.')
    }
  }
  return (
    <dialog className="rh-reader" ref={dialog} aria-label="Trình đọc nghiên cứu"
      onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="rh-reader__workspace" ref={workspace}>
        <header className="rh-reader__toolbar">
          <button className="rh-reader__back" type="button" onClick={onClose} aria-label="Về thư viện" title="Về thư viện">
            <ArrowLeft size={17} /><span>Thư viện</span>
          </button>
          <h2 className="rh-reader__title" title={paper.title}>{paper.title}</h2>
          <div className="rh-reader__tools">
            {ready && <div className="rh-reader__modes" role="group" aria-label="Chế độ đọc">
              {modes.filter(({ id }) => id !== 'both' || !narrow).map((item) => (
                <button key={item.id} type="button" aria-pressed={mode === item.id} onClick={() => setChoice(item.id)}>
                  <item.Icon size={15} /><span>{item.label}</span>
                </button>
              ))}
            </div>}
            <select aria-label="Thu phóng" title="Thu phóng" value={zoom} onChange={(e) => setZoom(e.target.value)}>
              <option value="page-width">Vừa chiều rộng</option>
              {[75, 100, 125, 150, 200].map((v) => <option key={v} value={v}>{v}%</option>)}
            </select>
          </div>
          {document.fullscreenEnabled && <button className="rh-reader__fullscreen" type="button" onClick={toggleFullscreen}
            title={fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'} aria-label={fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}>
            {fullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>}
        </header>
        {error && <p className="rh-reader__error" role="alert">{error}</p>}
        <div className="rh-reader__panes" data-mode={mode}>
          {kinds.map((kind) => {
            const original = kind === 'original'
            const label = original ? 'Bản gốc' : 'Bản dịch'
            const total = original ? paper.pages : paper.translated_pages
            return (
              <section className="rh-reader__pane" key={kind} aria-label={label}>
                <div className="rh-reader__pane-bar">
                  <div className="rh-reader__version">
                    {original ? <FileText size={16} /> : <Languages size={16} />}
                    <strong>{label}</strong>
                    {!original && <span>{languages[paper.language] || paper.language}</span>}
                  </div>
                  {mode === 'both' && <span className="rh-reader__mapping" title={pageHint} aria-label={pageHint} role="img">
                    {mapped ? <Link2 size={14} /> : <Unlink2 size={14} />}
                  </span>}
                  <PageNavigation label={label} page={pages[kind]} total={total} onChange={(next) => setPage(kind, next)} />
                  <button className="rh-reader__download" type="button" aria-label={'Tải PDF · ' + label} title={'Tải PDF · ' + label}
                    onClick={() => downloadPdf(sessionId, paper, kind).catch((err) => setError(err.message))}>
                    <Download size={16} /><span>Tải PDF</span>
                  </button>
                </div>
                <div className="rh-reader__document">
                  <Suspense fallback={<p className="rh-reader__loading" role="status"><BookOpen size={18} /> Đang mở PDF…</p>}>
                    <ResearchPdfPane url={fileUrl(paper.id, kind)} title={label} page={pages[kind]} zoom={zoom}
                      onPageChange={(next) => setPage(kind, next)} />
                  </Suspense>
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </dialog>
  )
}
