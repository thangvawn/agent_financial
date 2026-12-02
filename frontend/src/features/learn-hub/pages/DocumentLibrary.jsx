import {bookSourceKey,mergeBookCatalog,cachedBookCheck,matchesBookFormat} from '../services/bookAvailability'
import {useLibrarySourceChecks} from '../hooks/useBookAvailability'
import { useEffect, useMemo, useState } from 'react'

import { FULL_PDF_BOOKS } from '../content/fullPdfBooks'
import { DEMO_BOOKS, normalizeDbBook } from '../content/courseCatalogData'
import { DOCUMENT_FOLDERS, matchesFolder, normalizeDbPaper } from '../content/paperCatalogData'
import { fetchLearningCatalog } from '../services/learningApi'
import LearnSectionHeader from './LearnSectionHeader'
import { DocumentToolbar } from './DocumentToolbar'
import BookCardItem from './BookCardItem'
import BookTakeawaysModal from './BookTakeawaysModal'
import PaperCard from './PaperCard'
import PaperDetailModal from './PaperDetailModal'
import './document-library.css'
import './document-redesign.css'

export default function DocumentLibrary({ onOpenBook, onUpload, library, onShowShelf }) {
  const [books, setBooks] = useState([])
  const [papers, setPapers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [docType, setDocType] = useState('book')
  const [activeFolderId, setActiveFolderId] = useState('all')
  const [search, setSearch] = useState('')
  const [selectedTakeawayBook, setSelectedTakeawayBook] = useState(null)
  const [selectedPaper, setSelectedPaper] = useState(null)
  const [sourceFilter, setSourceFilter] = useState('all')
  const [bookFormat, setBookFormat] = useState('pdf')
  const [page, setPage] = useState(0)
  const [scan, setScan] = useState({all:false,startedAt:0})
  const [catalogNotice, setCatalogNotice] = useState('')
  const [displayChecks, setDisplayChecks] = useState({})

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetchLearningCatalog('book', { limit: 120 }).catch(() => ({ items: [], warning:true })),
      fetchLearningCatalog('paper', { limit: 120 }).catch(() => ({ items: [], warning:true })),
    ]).then(([resBooks, resPapers]) => {
      if (cancelled) return
      const rawBooks = Array.isArray(resBooks?.items) && resBooks.items.length > 0
        ? resBooks.items.map(normalizeDbBook).filter(Boolean)
        : []
      const combinedBooks = mergeBookCatalog([...FULL_PDF_BOOKS, ...rawBooks, ...DEMO_BOOKS])
      if(resBooks.warning || resPapers.warning) setCatalogNotice('Chưa tải được toàn bộ danh mục. Bạn vẫn có thể mở các tài liệu có sẵn.')
      setBooks(combinedBooks.map((b) => ({ ...b, type: 'book' })))

      const rawPapers = Array.isArray(resPapers?.items) && resPapers.items.length > 0
        ? resPapers.items.map(normalizeDbPaper).filter(Boolean)
        : []
      setPapers(rawPapers)
      setIsLoading(false)
    })
    return () => { cancelled = true }
  }, [])

  const folderCounts = useMemo(() => {
    const formatBooks = books.filter(book => matchesBookFormat(book, bookFormat, displayChecks[bookSourceKey(book)] || cachedBookCheck(bookSourceKey(book))))
    const pool = docType === 'book' ? formatBooks : docType === 'paper' ? papers : [...formatBooks, ...papers]
    const counts = { all: pool.length }
    for (const f of DOCUMENT_FOLDERS) {
      if (f.id !== 'all') {
        counts[f.id] = pool.filter((it) => matchesFolder(it, f.id)).length
      }
    }
    return counts
  }, [books, papers, docType, bookFormat, displayChecks])

  const filteredItems = useMemo(() => {
    const formatBooks = books.filter(book => matchesBookFormat(book, bookFormat, displayChecks[bookSourceKey(book)] || cachedBookCheck(bookSourceKey(book))))
    let pool = docType === 'book' ? formatBooks : docType === 'paper' ? papers : [...formatBooks, ...papers]
    if(docType !== 'paper' && sourceFilter !== 'all') pool=pool.filter(item=>item.type==='book' && (displayChecks[bookSourceKey(item)]?.status || cachedBookCheck(bookSourceKey(item))?.status || 'unchecked')===sourceFilter)
    if (activeFolderId !== 'all') {
      pool = pool.filter((it) => matchesFolder(it, activeFolderId))
    }
    if (search.trim()) {
      const q = search.toLowerCase().trim()
      pool = pool.filter((it) =>
        `${it.title || ''} ${it.author || ''} ${it.summary || ''} ${it.abstract || ''}`.toLowerCase().includes(q)
      )
    }
    const rank = (item) => {
      if (item.type !== 'book') return 1
      const st = displayChecks[bookSourceKey(item)]?.status || cachedBookCheck(bookSourceKey(item))?.status || 'unchecked'
      return st === 'ready' ? 0 : st === 'missing' || st === 'invalid' ? 2 : 1
    }
    return [...pool].sort((a, b) => rank(a) - rank(b))
  }, [books, papers, docType, activeFolderId, search, sourceFilter, displayChecks, bookFormat])

  const filterScope = `${docType}:${activeFolderId}:${search}:${sourceFilter}:${bookFormat}`
  useEffect(() => {
    setPage(0)
  }, [filterScope])
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / 12))
  const currentPage = Math.min(page, pageCount - 1)
  const visibleItems = useMemo(() => filteredItems.slice(currentPage * 12, currentPage * 12 + 12), [filteredItems, currentPage])
  const targets = scan.all || (bookFormat === 'pdf' && docType !== 'paper') ? books : visibleItems.filter((item) => item.type === 'book')
  const completed = books.filter((book) => Date.parse(displayChecks[bookSourceKey(book)]?.checked_at || '') >= scan.startedAt).length
  const scanning = scan.all && completed < books.length
  const checks = useLibrarySourceChecks(targets, { enabled: !scan.all || scanning, force: scan.all, runKey: scan.startedAt })
  useEffect(() => {
    setDisplayChecks(checks)
  }, [checks])
  const checked=books.filter(book=>checks[bookSourceKey(book)] || cachedBookCheck(bookSourceKey(book))).length
  const readable=books.filter(book=>{const check=checks[bookSourceKey(book)] || cachedBookCheck(bookSourceKey(book));return check?.status==='ready' && matchesBookFormat(book,'pdf',check)}).length

  const currentFolder = DOCUMENT_FOLDERS.find((f) => f.id === activeFolderId) || DOCUMENT_FOLDERS[0]

  return (
    <div className="lh-doc-library">
      <LearnSectionHeader title="Sách & Tài liệu" count={isLoading ? null : filteredItems.length}
        description="Tìm sách và bài nghiên cứu theo chủ đề, mở để đọc hoặc lưu vào kệ cá nhân.">
        <button type="button" className="lhc-btn lhc-btn--outline" onClick={onShowShelf}>Kệ sách của tôi</button>
        <button type="button" className="lhc-btn lhc-btn--primary" onClick={onUpload}>Thêm tài liệu</button>
      </LearnSectionHeader>
      <DocumentToolbar
        docType={docType}
        onDocTypeChange={setDocType}
        search={search}
        onSearchChange={setSearch}
        activeFolderId={activeFolderId}
        onFolderChange={setActiveFolderId}
        folderCounts={folderCounts}
        bookFormat={bookFormat}
        onBookFormatChange={setBookFormat}
        sourceFilter={sourceFilter}
        onSourceFilterChange={setSourceFilter}
        checked={checked}
        readable={readable}
        booksCount={books.length}
        scanning={scanning}
        completed={completed}
        onToggleScan={() => setScan(scanning ? { all: false, startedAt: 0 } : { all: true, startedAt: Date.now() })}
      />
      {docType === 'book' && bookFormat === 'pdf' && books.length > 0 && checked === books.length && !readable &&
        <p className="lh-library-notice" role="status">Chưa có bản PDF xác nhận mở được. <button type="button" onClick={() => setBookFormat('all')}>Xem các định dạng khác</button></p>}
      {catalogNotice && <p role="status">{catalogNotice}</p>}
      {/* Main Workspace: Sidebar folder nav + Content grid */}
      <div className="lh-doc-workspace">
        <div className="lh-doc-content-area">
          {isLoading && books.length === 0 && papers.length === 0 ? (
            <div className="lh-empty-state"><p>Đang đồng bộ dữ liệu thư viện...</p></div>
          ) : filteredItems.length === 0 ? (
            <div className="lh-empty-state">
              <p>{bookFormat==='pdf' && docType!=='paper' ? 'Chưa có PDF phù hợp. Bạn có thể kiểm tra lại nguồn hoặc chọn Tất cả định dạng. ' : ''}Không tìm thấy tài liệu nào trong thư mục <strong>"{currentFolder.label}"</strong> phù hợp.</p>
              <button
                type="button"
                className="lhc-btn lhc-btn--outline"
                onClick={() => { setSearch(''); setActiveFolderId('all'); setDocType('book'); setSourceFilter('all'); setBookFormat('pdf') }}
                style={{ marginTop: '0.75rem' }}
              >
                Đặt lại tất cả bộ lọc
              </button>
            </div>
          ) : (
            <div className={docType === 'paper' ? 'lh-papers-grid' : 'lh-books-grid'}>
              {visibleItems.map((item) => {
                if (item.type === 'paper') {
                  return (
                    <PaperCard
                      key={item.paper_id}
                      paper={item}
                      onViewDetail={setSelectedPaper}
                      onOpenBook={onOpenBook}
                      library={library}
                    />
                  )
                }
                return (
                  <BookCardItem
                    key={item.book_id}
                    book={item}
                    availability={checks[bookSourceKey(item)] || cachedBookCheck(bookSourceKey(item))}
                    onOpenBook={onOpenBook}
                    onShowTakeaways={setSelectedTakeawayBook}
                    library={library}
                  />
                )
              })}
            </div>
          )}
        </div>
      </div>

      {pageCount>1 && <nav className="lh-book-pagination" aria-label="Trang tài liệu"><button className="lhc-btn lhc-btn--outline" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Trang trước</button><span>Trang {currentPage+1}/{pageCount}</span><button className="lhc-btn lhc-btn--outline" disabled={currentPage===pageCount-1} onClick={()=>setPage(currentPage+1)}>Trang sau</button></nav>}
      {/* Modals */}
      <BookTakeawaysModal
        book={selectedTakeawayBook}
        onClose={() => setSelectedTakeawayBook(null)}
      />
      <PaperDetailModal
        paper={selectedPaper}
        onClose={() => setSelectedPaper(null)}
        onOpenBook={onOpenBook}
      />
    </div>
  )
}
