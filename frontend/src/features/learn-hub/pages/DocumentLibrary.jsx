import {bookSourceKey,mergeBookCatalog,cachedBookCheck,isBookPdfCandidate,isReadableBookPdf} from '../services/bookAvailability'
import {useLibrarySourceChecks} from '../hooks/useBookAvailability'
import { usePaperAutoDiscover } from '../hooks/usePaperAutoDiscover'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { FULL_PDF_BOOKS } from '../content/fullPdfBooks'
import { normalizeDbBook } from '../content/courseCatalogData'
import { DOCUMENT_FOLDERS, matchesDocumentSearch, matchesFolder, mergeDiscoveredPapers, normalizeDbPaper } from '../content/paperCatalogData'
import { fetchLearningCatalog, fetchPaperCatalog } from '../services/learningApi'
import LearnSectionHeader from './LearnSectionHeader'
import { DocumentToolbar } from './DocumentToolbar'
import BookCardItem from './BookCardItem'
import PaperCard from './PaperCard'
import PaperDetailModal from './PaperDetailModal'
import './document-library.css'
import './document-redesign.css'
import './library-editorial.css'

export default function DocumentLibrary({ onOpenBook, onUpload, library, onShowShelf, onTranslatePaper }) {
  const [books, setBooks] = useState([])
  const [papers, setPapers] = useState([])
  const [booksLoading, setBooksLoading] = useState(true)
  const [papersLoading, setPapersLoading] = useState(true)
  const [docType, setDocType] = useState(() => {
    const kind = new URLSearchParams(globalThis.location?.search).get('type')
    return kind === 'paper' || kind === 'all' ? kind : 'book'
  })
  const [activeFolderId, setActiveFolderId] = useState('all')
  const [search, setSearch] = useState('')
  const [selectedPaper, setSelectedPaper] = useState(null)
  const [page, setPage] = useState(0)
  const [catalogNotice, setCatalogNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const notice = 'Chưa tải được toàn bộ danh mục. Bạn vẫn có thể mở các tài liệu có sẵn.'
    fetchLearningCatalog('book', { limit: 120 }).catch(() => ({ items: [], warning: true })).then(result => {
      if (controller.signal.aborted) return
      const rawBooks = Array.isArray(result?.items) ? result.items.map(normalizeDbBook).filter(Boolean) : []
      const combinedBooks = mergeBookCatalog([...FULL_PDF_BOOKS, ...rawBooks].filter(isBookPdfCandidate))
      if (result?.warning) setCatalogNotice(notice)
      setBooks(combinedBooks.map(book => ({ ...book, type: 'book' })))
      setBooksLoading(false)
    })
    return () => controller.abort()
  }, [])

  const needsPapers = docType !== 'book' && papersLoading
  useEffect(() => {
    if (!needsPapers) return
    const controller = new AbortController()
    fetchPaperCatalog({ signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return
      if (result.warning) setCatalogNotice('Chưa tải được toàn bộ danh mục bài nghiên cứu.')
      const entries = result.items.map(normalizeDbPaper).filter(Boolean)
      setPapers(entries)
      const paperId = new URLSearchParams(window.location.search).get('paper')
      if (paperId) setSelectedPaper(entries.find(paper => paper.paper_id === paperId) || null)
      setPapersLoading(false)
    })
    return () => controller.abort()
  }, [needsPapers])

  const isLoading = (docType !== 'book' && papersLoading) || (docType !== 'paper' && booksLoading)
  const checks = useLibrarySourceChecks(books, { enabled: docType !== 'paper' })
  const readableBooks = useMemo(() => books.filter(book => {
    const key = bookSourceKey(book)
    return isReadableBookPdf(book, checks[key] || cachedBookCheck(key))
  }), [books, checks])
  const pool = useMemo(() => {
    if (docType === 'book') return readableBooks
    if (docType === 'paper') return papers
    return [...readableBooks, ...papers]
  }, [docType, papers, readableBooks])

  const folderCounts = useMemo(() => {
    const counts = { all: pool.length }
    for (const f of DOCUMENT_FOLDERS) {
      if (f.id !== 'all') {
        counts[f.id] = pool.filter((it) => matchesFolder(it, f.id)).length
      }
    }
    return counts
  }, [pool])

  const matchesSelection = useCallback((item) => {
    if (activeFolderId !== 'all' && !matchesFolder(item, activeFolderId)) return false
    return matchesDocumentSearch(item, search)
  }, [search, activeFolderId])

  const filteredItems = useMemo(() => pool.filter(matchesSelection), [pool, matchesSelection])

  const mergePapers = useCallback((rawItems, query) => {
    setPapers(previous => mergeDiscoveredPapers(previous, rawItems, query))
  }, [])
  const { isDiscovering, discoverStatus, discoverNow } = usePaperAutoDiscover({
    docType, search, localMatchCount: filteredItems.length, catalogReady: !isLoading, onDiscovered: mergePapers,
  })

  function changeFilter(setFilter, value) {
    setFilter(value)
    setPage(0)
  }
  function closePaperDetail() {
    setSelectedPaper(null)
    const url = new URL(window.location.href)
    if (url.searchParams.has('paper')) {
      url.searchParams.delete('paper')
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
  }
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / 12))
  const currentPage = Math.min(page, pageCount - 1)
  const visibleItems = useMemo(() => filteredItems.slice(currentPage * 12, currentPage * 12 + 12), [filteredItems, currentPage])
  const checkingMatches = docType !== 'paper' && books.some(book => {
    const key = bookSourceKey(book)
    return matchesSelection(book) && !checks[key] && !cachedBookCheck(key)
  })
  const currentFolder = DOCUMENT_FOLDERS.find((f) => f.id === activeFolderId) || DOCUMENT_FOLDERS[0]

  return (
    <div className="lh-doc-library">
      <LearnSectionHeader title="Sách & Tài liệu" count={isLoading ? null : filteredItems.length}
        description="Tìm sách và bài nghiên cứu theo chủ đề, mở để đọc hoặc lưu vào kệ cá nhân.">
        <button type="button" className="lhc-btn lhc-btn--outline" onClick={onShowShelf}>Kệ sách của tôi</button>
        <button type="button" className="lhc-btn lhc-btn--primary" onClick={onUpload}>Thêm tài liệu</button>
      </LearnSectionHeader>
      <DocumentToolbar docType={docType} onDocTypeChange={value => {
        changeFilter(setDocType, value)
        const url = new URL(window.location.href)
        url.searchParams.set('tab', 'docs')
        url.searchParams.set('type', value)
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
      }} search={search} onSearchChange={value => changeFilter(setSearch, value)} activeFolderId={activeFolderId} onFolderChange={value => changeFilter(setActiveFolderId, value)} folderCounts={folderCounts} />
      {catalogNotice && <p role="status">{catalogNotice}</p>}
      {discoverStatus && <p className="lh-library-notice" role="status">{discoverStatus}</p>}
      {/* Main Workspace: Sidebar folder nav + Content grid */}
      <div className="lh-doc-workspace">
        <div className="lh-doc-content-area">
          {isLoading && filteredItems.length === 0 ? (
            <div className="lh-empty-state"><p>Đang đồng bộ dữ liệu thư viện...</p></div>
          ) : filteredItems.length === 0 && checkingMatches ? (
            <div className="lh-empty-state" role="status">Đang kiểm tra bản PDF toàn văn…</div>
          ) : filteredItems.length === 0 ? (
            <div className="lh-empty-state">
              <p>{docType === 'book'
                ? 'Không tìm thấy PDF toàn văn' : 'Không tìm thấy tài liệu'}{search.trim() && <> cho “{search.trim()}”</>}{activeFolderId !== 'all' && <> trong chủ đề <strong>{currentFolder.label}</strong></>}.</p>
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginTop: '0.75rem' }}>
                {docType === 'paper' && search.trim().length >= 3 && search.trim().length <= 200 && (
                  <button type="button" className="lhc-btn lhc-btn--primary" disabled={isDiscovering} onClick={discoverNow}>{isDiscovering ? 'Đang tìm...' : 'Tìm thêm bài nghiên cứu'}</button>
                )}
                {docType === 'book' && (
                  <button type="button" className="lhc-btn lhc-btn--primary" onClick={onUpload}>Thêm PDF cá nhân</button>
                )}
                {(search.trim() || activeFolderId !== 'all') && (
                  <button type="button" className="lhc-btn lhc-btn--outline" onClick={() => { setSearch(''); changeFilter(setActiveFolderId, 'all') }}>Xóa bộ lọc tìm kiếm và chủ đề</button>
                )}
              </div>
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
                      onTranslatePaper={onTranslatePaper}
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
      <PaperDetailModal onTranslatePaper={onTranslatePaper} paper={selectedPaper} onClose={closePaperDetail} onOpenBook={onOpenBook} />
    </div>
  )
}
