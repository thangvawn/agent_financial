import { useState } from 'react'
import { BookOpen, ExternalLink, FileText, MoreHorizontal, NotebookPen, Pencil, Sparkles, Trash2, Upload } from 'lucide-react'
import { DOCUMENT_KINDS, READING_STATUSES, shelfBook } from '../services/personalLibraryApi'
import { needsBookPdf } from './legacyShelfBook'

export default function ShelfCard({ item, onOpen, onUpload, library }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [title, setTitle] = useState(item.title)
  const [author, setAuthor] = useState(item.author)
  const [kind, setKind] = useState(item.kind)

  async function act(operation) {
    setBusy(true)
    setError('')
    try { await operation() } catch (cause) { setError(cause.message) } finally { setBusy(false) }
  }

  const missingPdf = needsBookPdf(item)
  const pct = item.page_count > 0 ? Math.min(100, Math.round((item.current_page / item.page_count) * 100)) : 0

  return (
    <article className={`pl-card pl-card--${item.kind || 'document'}`} data-library-id={item.id}>
      <div className="pl-card-heading">
        <span className="pl-kind"><FileText size={13} />{DOCUMENT_KINDS[item.kind] || 'Tài liệu'}</span>
        <span className="pl-origin-badge">{item.origin === 'upload' ? 'PDF tải lên' : 'Từ thư viện'}</span>
      </div>

      <h3>{item.title}</h3>
      <p className="pl-author">{item.author || 'Chưa rõ tác giả'}</p>

      <div className="pl-card-meta">
        <span>{missingPdf ? 'Chưa có PDF toàn văn. PDF tải lên sẽ được lưu thành mục riêng.' : item.page_count ? `Trang ${item.current_page}/${item.page_count} (${pct}%)` : 'Tài liệu trực tuyến'}</span>
        {item.size_bytes > 0 && <span>{(item.size_bytes / 1024 / 1024).toFixed(1)} MB</span>}
      </div>

      {!missingPdf && item.page_count > 0 && (
        <div className="pl-progress" aria-label={`Tiến độ đọc trang ${item.current_page}/${item.page_count}`}>
          <span style={{ width: `${pct}%` }} />
        </div>
      )}

      <div className="pl-card-status-row">
        <select aria-label={`Trạng thái đọc: ${item.title}`} value={item.status} disabled={busy}
          onChange={(e) => act(() => library.update(item.id, { status: e.target.value }))}>
          {Object.entries(READING_STATUSES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <span className="pl-history-chip">
          {item.last_opened_at ? `${item.read_count} lượt · ${new Date(item.last_opened_at).toLocaleDateString('vi-VN')}` : 'Chưa mở'}
        </span>
      </div>

      <div className="pl-card-actions">
        <button type="button" className="lhc-btn lhc-btn--primary" onClick={missingPdf ? onUpload : () => onOpen(shelfBook(item))}>
          {missingPdf ? <><Upload size={14} />Thêm PDF của bạn</> : <><BookOpen size={14} />{item.read_count > 0 ? 'Đọc tiếp' : 'Mở đọc'}</>}
        </button>
        <details className="lh-card-menu">
          <summary aria-label="Tùy chọn tài liệu"><MoreHorizontal size={15} /></summary>
          <div className="lh-card-menu__list">
            {missingPdf ? (
              <button type="button" onClick={() => onOpen(shelfBook(item))}><NotebookPen size={13} />Mở ghi chú A4</button>
            ) : (
              <button type="button" onClick={() => onOpen({ ...shelfBook(item), defaultNotebookTab: 'notebooklm' })}>
                <Sparkles size={13} />Upload &amp; Hỏi NLM
              </button>
            )}
            {library.notebookLinks?.[item.id] && (
              <a href={library.notebookLinks[item.id]} target="_blank" rel="noreferrer">
                <ExternalLink size={13} />Mở NotebookLM
              </a>
            )}
            <button type="button" disabled={busy} onClick={() => { setEditing(!editing); setConfirmDelete(false); setTitle(item.title); setAuthor(item.author); setKind(item.kind) }}>
              <Pencil size={13} />Sửa thông tin
            </button>
            <button type="button" className="is-danger" disabled={busy} onClick={() => { setConfirmDelete(true); setEditing(false) }}>
              <Trash2 size={13} />Xóa khỏi kệ
            </button>
          </div>
        </details>
      </div>

      {editing && (
        <form className="pl-form pl-card-edit" onSubmit={(e) => { e.preventDefault(); act(async () => { await library.update(item.id, { title, author, kind }); setEditing(false) }) }}>
          <label>Tên tài liệu<input required maxLength={240} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label>Tác giả<input maxLength={240} value={author} onChange={(e) => setAuthor(e.target.value)} /></label>
          <label>Loại tài liệu<select value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(DOCUMENT_KINDS).map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>
          <div className="pl-card-actions"><button className="lhc-btn lhc-btn--primary" disabled={busy}>Lưu</button><button type="button" className="lhc-btn lhc-btn--outline" onClick={() => setEditing(false)} disabled={busy}>Hủy</button></div>
        </form>
      )}
      {confirmDelete && (
        <div className="pl-delete-confirm">
          <p>{item.origin === 'upload' ? 'Xóa tài liệu sẽ xóa cả file PDF đã tải lên và lịch sử đọc.' : missingPdf ? 'Gỡ mục này khỏi kệ cá nhân?' : 'Gỡ khỏi kệ cá nhân (bản gốc trong thư viện vẫn còn).'}</p>
          <div className="pl-card-actions"><button type="button" className="lhc-btn lhc-btn--outline" disabled={busy} onClick={() => setConfirmDelete(false)}>Giữ lại</button><button type="button" className="lhc-btn pl-danger" disabled={busy} onClick={() => act(() => library.remove(item.id))}>Xác nhận xóa</button></div>
        </div>
      )}
      {error && <p className="pl-error" role="alert">{error}</p>}
    </article>
  )
}
