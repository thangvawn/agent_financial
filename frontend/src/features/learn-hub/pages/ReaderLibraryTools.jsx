import { useId, useState } from 'react'
import { Bookmark, ChevronDown, Download } from 'lucide-react'
import { READING_STATUSES } from '../services/personalLibraryApi'
import { loadBookDocument } from '../services/bookAvailability'
import { resolveBookSource } from './bookSource'

export default function ReaderLibraryTools({ item, book, busy, error, onRetry, onUpdate }) {
  const [expanded, setExpanded] = useState(false)
  const fieldsId = useId()
  const [page, setPage] = useState(book.libraryItem?.current_page || 1)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [failure, setFailure] = useState('')

  async function save(patch) {
    setSaving(true); setFailure(''); setMessage('')
    try { await onUpdate(item.id, patch); setMessage('Đã lưu vào kệ sách.') }
    catch (cause) { setFailure(cause.message) }
    finally { setSaving(false) }
  }

  async function download() {
    setSaving(true); setFailure('')
    try {
      const { blob } = await loadBookDocument(resolveBookSource(book))
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${book.title.replace(/[/\\]/g, '-')}.pdf`
      document.body.append(anchor); anchor.click(); anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 30000)
    } catch (cause) { setFailure(cause.message) }
    finally { setSaving(false) }
  }

  const source = resolveBookSource(book)
  const unpaginatedNotes = source.contentRole === 'notes' && source.kind !== 'pdf'
  const totalPages = unpaginatedNotes ? 0 : item?.page_count || 0
  const savedPage = item?.current_page || 1
  const progress = totalPages ? Math.min(100, Math.round((savedPage / totalPages) * 100)) : 0

  return (
    <div className={`pl-reading-tools${expanded ? ' is-expanded' : ''}`}
      onKeyDown={(e) => { if (e.key === 'Escape' && expanded) setExpanded(false) }}>
      <button type="button" className="br-reading-toggle br-btn br-btn--ghost" aria-label={unpaginatedNotes ? 'Trạng thái đọc' : 'Vị trí đọc'}
        aria-expanded={expanded} aria-controls={fieldsId} onClick={() => setExpanded((v) => !v)}>
        <Bookmark size={14} /><span>{unpaginatedNotes ? 'Trạng thái đọc' : `Trang ${savedPage}${totalPages ? '/' + totalPages : ''}`}</span><ChevronDown size={13} />
      </button>

      {expanded && (
        <div id={fieldsId} className="br-reading-popover" role="region" aria-label="Tiến độ & vị trí đọc">
          <label>Trạng thái
            <select aria-label="Trạng thái đọc trong kệ" value={item?.status || 'want_to_read'} disabled={!item || busy || saving}
              onChange={(e) => save({ status: e.target.value })}>
              {Object.entries(READING_STATUSES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          {!unpaginatedNotes && <form onSubmit={(e) => { e.preventDefault(); save({ current_page: Number(page) }) }}>
            <label>Trang
              <input aria-label="Trang đang đọc" type="number" min="1" max={totalPages || 10000} required value={page}
                onChange={(e) => setPage(e.target.value)} disabled={!item || saving} />
            </label>
            <button className="br-btn br-btn--solid" disabled={!item || busy || saving}>Lưu vị trí</button>
          </form>}
          {totalPages > 0 && (
            <div className="br-reading-progress">
              <div role="progressbar" aria-label="Vị trí đã lưu" aria-valuemin={0} aria-valuemax={totalPages} aria-valuenow={savedPage}>
                <span style={{ width: `${progress}%` }} />
              </div>
              <span>{progress}%</span>
            </div>
          )}
          {resolveBookSource(book).isPrivate && (
            <button type="button" className="br-btn br-btn--ghost" onClick={download} disabled={saving}><Download size={13} />Tải PDF</button>
          )}
          {(message || busy) && <small role="status">{busy ? 'Đang lưu…' : message}</small>}
          {(error || failure) && (
            <p className="pl-error" role="alert">
              {failure || error} {error && <button type="button" className="br-btn br-btn--ghost" onClick={onRetry}>Thử lại</button>}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
