import { BookOpen, Download, ExternalLink, MoreHorizontal, Sparkles } from 'lucide-react'
import { BOOK_STATUS_LABELS } from '../services/bookAvailability'
import { resolveBookSource, safeBookUrl } from './bookSource'
import AddToShelfButton from './AddToShelfButton'

const COVER_PALETTES = [
  'linear-gradient(145deg, #134e4a 0%, #0f172a 100%)',
  'linear-gradient(145deg, #1e3a5f 0%, #0f172a 100%)',
  'linear-gradient(145deg, #3b2f63 0%, #111827 100%)',
  'linear-gradient(145deg, #433820 0%, #141418 100%)',
  'linear-gradient(145deg, #1f4b43 0%, #102022 100%)',
]

function coverGradient(book) {
  if (book.cover_color && !book.cover_color.includes('#1e293b')) return book.cover_color
  const seed = String(book.book_id || book.title || '').split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return COVER_PALETTES[seed % COVER_PALETTES.length]
}

export default function BookCardItem({ book, onOpenBook, onShowTakeaways, availability, library }) {
  const source = resolveBookSource(book)
  const originUrl = safeBookUrl(book.source_url) || source.openUrl
  const status = availability?.status || 'unchecked'
  const isPdf = (availability?.kind || source.kind) === 'pdf'
  const pdfUrl = availability?.status === 'ready' && isPdf ? availability.viewUrl || source.viewUrl : ''
  const role = source.contentRole === 'notes' ? 'Ghi chú' : source.contentRole === 'sample' ? 'Bản mẫu' : isPdf ? (status === 'ready' ? 'PDF đã kiểm tra' : 'PDF') : source.kind === 'html' ? 'HTML' : 'Tài liệu'
  const label = status === 'ready'
    ? (source.contentRole === 'notes' ? 'Đọc ghi chú' : isPdf ? 'Đọc PDF' : 'Đọc tài liệu')
    : ['unchecked', 'checking'].includes(status) ? 'Mở & đọc' : 'Xem tài liệu'
  const summary = book.summary || (book.topics?.length ? `Chủ đề: ${book.topics.slice(0, 3).join(' · ')}` : 'Tài liệu tài chính & kinh tế học.')

  return (
    <article className="lh-book-card" data-book-id={book.book_id}>
      <div className="lh-book-card__cover" style={{ background: coverGradient(book) }}>
        {book.cover_image && (
          <img
            src={book.cover_image}
            alt=""
            className="lh-book-card__img"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(event) => { event.currentTarget.style.display = 'none' }}
          />
        )}
        <span className="lh-book-card__rating">{role}</span>
        <div className="lh-book-card__save"><AddToShelfButton book={book} library={library} compact /></div>
        {!book.cover_image && (
          <div className="lh-book-card__editorial">
            <span>{book.author || 'Northstar'}</span>
            <strong>{book.title}</strong>
          </div>
        )}
      </div>

      <div className="lh-book-card__body">
        <div className="lh-book-card__header-line">
          <span className="lh-book-card__author">{book.author || 'Chưa rõ tác giả'}</span>
          {status === 'ready' && <span className="lh-book-card__ready-pill">Sẵn sàng</span>}
        </div>

        <h3 className="lh-book-card__title">
          <button type="button" onClick={() => onOpenBook?.(book)}>{book.title}</button>
        </h3>

        <p className="lh-book-card__summary">{summary}</p>

        <div className="lh-book-card__meta">
          <span>{status === 'ready' ? 'Đọc tại chỗ' : !source.viewUrl && source.openUrl ? 'Đọc tại nguồn' : BOOK_STATUS_LABELS[status]}</span>
          {book.language && <span>{book.language === 'vi' ? 'Tiếng Việt' : 'English'}</span>}
          {source.contentRole !== 'notes' && book.pages && (
            <span>{typeof book.pages === 'number' ? `${book.pages} trang` : book.pages}</span>
          )}
          {source.contentRole !== 'notes' && book.read_time && <span>~{book.read_time}</span>}
        </div>

        <div className="lh-book-card__actions">
          <button type="button" className="lhc-btn lhc-btn--primary" onClick={() => onOpenBook?.(book)}>
            <BookOpen size={13} />{label}
          </button>
          {(book.key_takeaways?.length > 0 || book.summary) && (
            <button type="button" className="lhc-btn lhc-btn--outline" onClick={() => onShowTakeaways?.(book)}>
              Tóm tắt
            </button>
          )}
          <details className="lh-card-menu">
            <summary aria-label="Tác vụ khác"><MoreHorizontal size={15} /></summary>
            <div className="lh-card-menu__list">
              <button type="button" onClick={() => onOpenBook?.({ ...book, defaultNotebookTab: 'notebooklm' })}>
                <Sparkles size={13} />Hỏi NotebookLM
              </button>
              {pdfUrl && (
                <a href={pdfUrl} download={book.file_name || 'sach.pdf'}>
                  <Download size={13} />Tải PDF
                </a>
              )}
              {originUrl && (
                <a href={originUrl} target="_blank" rel="noreferrer">
                  <ExternalLink size={13} />Mở tại nguồn
                </a>
              )}
            </div>
          </details>
        </div>
      </div>
    </article>
  )
}
