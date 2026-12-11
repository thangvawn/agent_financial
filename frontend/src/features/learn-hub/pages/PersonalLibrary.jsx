import { useState } from 'react'
import { ArrowRight, BookOpen, Plus, Search, Upload } from 'lucide-react'
import { DOCUMENT_KINDS, READING_STATUSES, filterShelf, shelfBook } from '../services/personalLibraryApi'
import LearnSectionHeader from './LearnSectionHeader'
import ShelfCard from './ShelfCard'
import { needsBookPdf } from './legacyShelfBook'
import './library-editorial.css'
import './personal-library.css'

export default function PersonalLibrary({ library, onOpenBook, onUpload, onBrowse }) {
  const [status, setStatus] = useState('all')
  const [kind, setKind] = useState('all')
  const [search, setSearch] = useState('')
  const items = filterShelf(library.items, { status, kind, search })
  const tabs = { all: 'Tất cả', ...READING_STATUSES, history: 'Lịch sử đọc' }
  const usedMb = (library.items.reduce((sum, item) => sum + item.size_bytes, 0) / 1024 / 1024).toFixed(1)
  const recentItem = filterShelf(library.items, { status: 'history' })[0]
    || library.items.find((item) => item.status === 'reading')
    || null
  const recentNeedsPdf = needsBookPdf(recentItem)
  const recentPct = recentItem?.page_count > 0
    ? Math.min(100, Math.round((recentItem.current_page / recentItem.page_count) * 100))
    : 0

  return (
    <div className="pl-library">
      <LearnSectionHeader
        title="Kệ sách của tôi"
        count={library.loading ? null : library.items.length}
        description="Theo dõi tiến độ, đọc tiếp sách đang mở hoặc tải lên PDF cá nhân."
      >
        <span className="pl-storage-pill" title="Dung lượng lưu trữ PDF cá nhân">{usedMb} / 500 MB</span>
        <button type="button" className="lhc-btn lhc-btn--primary" onClick={onUpload}><Plus size={15} />Thêm tài liệu</button>
      </LearnSectionHeader>

      {!library.loading && recentItem && status === 'all' && !search && kind === 'all' && (
        <section className="pl-hero" aria-label="Đang đọc gần nhất">
          <div className="pl-hero__info">
            <span className="pl-hero__eyebrow">Đang đọc gần nhất · {DOCUMENT_KINDS[recentItem.kind] || 'Tài liệu'}</span>
            <h3>{recentItem.title}</h3>
            <p className="pl-author">{recentItem.author || 'Tài liệu lưu trữ'} {recentNeedsPdf ? '· Chưa có PDF toàn văn' : recentItem.page_count > 0 ? `· Trang ${recentItem.current_page}/${recentItem.page_count} (${recentPct}%)` : ''}</p>
            {!recentNeedsPdf && recentItem.page_count > 0 && (
              <div className="pl-progress pl-hero__progress"><span style={{ width: `${recentPct}%` }} /></div>
            )}
          </div>
          <button type="button" className="lhc-btn lhc-btn--primary" onClick={recentNeedsPdf ? onUpload : () => onOpenBook(shelfBook(recentItem))}>
            {recentNeedsPdf ? <>Thêm PDF của bạn<Upload size={15} /></> : <>Đọc tiếp<ArrowRight size={15} /></>}
          </button>
        </section>
      )}

      <nav className="pl-filters" aria-label="Kệ và lịch sử đọc">
        {Object.entries(tabs).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={status === id} className={status === id ? 'is-active' : ''} onClick={() => setStatus(id)}>
            {label}
            <span>{id === 'all' ? library.items.length : library.items.filter((it) => (id === 'history' ? it.read_count > 0 : it.status === id)).length}</span>
          </button>
        ))}
      </nav>

      <div className="pl-search-row">
        <label className="pl-search">
          <Search size={15} />
          <input aria-label="Tìm trong kệ sách" type="search" placeholder="Tìm tên tài liệu hoặc tác giả..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <select aria-label="Loại tài liệu trên kệ" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="all">Tất cả loại</option>
          {Object.entries(DOCUMENT_KINDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>

      {library.error && (
        <div className="pl-error" role="alert">
          {library.error} <button className="lhc-btn lhc-btn--outline" onClick={() => library.refresh()}>Thử lại</button>
        </div>
      )}

      {library.loading ? (
        <p className="pl-loading" role="status">Đang tải kệ sách…</p>
      ) : items.length ? (
        <div className="pl-grid">{items.map((item) => <ShelfCard key={item.id} item={item} library={library} onOpen={onOpenBook} onUpload={onUpload} />)}</div>
      ) : (
        <div className="pl-empty">
          <BookOpen size={28} />
          <h3>{library.items.length === 0 ? 'Kệ sách của bạn đang trống' : status === 'history' ? 'Chưa có lịch sử đọc' : 'Không tìm thấy tài liệu'}</h3>
          <p>{library.items.length === 0 ? 'Lưu sách từ thư viện hoặc tải lên tài liệu PDF cá nhân để đọc và ghi chú.' : 'Thử từ khóa khác hoặc xem lại toàn bộ kệ sách.'}</p>
          <div className="pl-empty__actions">
            {library.items.length === 0 ? (
              <>
                <button type="button" className="lhc-btn lhc-btn--primary" onClick={onBrowse}>Khám phá Sách &amp; Paper</button>
                <button type="button" className="lhc-btn lhc-btn--outline" onClick={onUpload}><Upload size={14} />Tải PDF lên</button>
              </>
            ) : (
              <button type="button" className="lhc-btn lhc-btn--outline" onClick={() => { setStatus('all'); setKind('all'); setSearch('') }}>Xem toàn bộ kệ</button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
