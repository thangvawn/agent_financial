import { BookOpen, FileText, Layers, Search } from 'lucide-react'
import { DOCUMENT_FOLDERS, DOCUMENT_TYPES } from '../content/paperCatalogData'

export function DocumentToolbar({
  docType,
  onDocTypeChange,
  search,
  onSearchChange,
  activeFolderId,
  onFolderChange,
  folderCounts,
  bookFormat,
  onBookFormatChange,
  sourceFilter,
  onSourceFilterChange,
  checked,
  readable,
  booksCount,
  scanning,
  completed,
  onToggleScan,
}) {
  return (
    <div className="lh-doc-toolbar">
      <div className="lh-doc-toolbar__top">
        <div className="lh-doc-type-tabs" role="tablist" aria-label="Loại học liệu">
          {DOCUMENT_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={docType === t.id}
              className={`lh-doc-type-tab ${docType === t.id ? 'is-active' : ''}`}
              onClick={() => onDocTypeChange(t.id)}
            >
              {t.id === 'all' && <Layers size={14} />}
              {t.id === 'book' && <BookOpen size={14} />}
              {t.id === 'paper' && <FileText size={14} />}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="lhc-search-box">
          <Search size={15} className="lhc-search-box__icon" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Tìm sách và tài liệu"
            placeholder="Tìm nhan đề, tác giả, nội dung…"
            className="lhc-search-box__input"
          />
        </div>

        {docType !== 'paper' && (
          <div className="lh-doc-toolbar__controls">
            <select
              className="lh-doc-toolbar__select"
              value={bookFormat}
              onChange={(event) => onBookFormatChange(event.target.value)}
              aria-label="Loại bản đọc"
            >
              <option value="pdf">PDF toàn văn</option>
              <option value="notes">Ghi chú &amp; tài liệu mẫu</option>
              <option value="all">Tất cả định dạng</option>
            </select>

            <details className="lh-source-options">
              <summary className="lh-doc-toolbar__select">
                Nguồn{sourceFilter !== 'all' ? ' · Lọc' : ''}
              </summary>
              <div className="lh-source-toolbar">
                <p>{readable} PDF mở được · Đã kiểm tra {checked}/{booksCount} nguồn</p>
                <label>
                  Trạng thái sách
                  <select
                    value={sourceFilter}
                    onChange={(event) => onSourceFilterChange(event.target.value)}
                    aria-label="Lọc trạng thái nguồn sách"
                  >
                    <option value="all">Tất cả</option>
                    <option value="ready">Đã kiểm tra · đọc được</option>
                    <option value="missing">Không còn tại nguồn</option>
                    <option value="restricted">Hạn chế truy cập</option>
                    <option value="unavailable">Tạm chưa kết nối</option>
                    <option value="invalid">Nguồn không hợp lệ</option>
                    <option value="load_failed">Chưa mở được tài liệu</option>
                    <option value="external">Xem tại nguồn</option>
                    <option value="too_large">Trên 40 MB · mở tại nguồn</option>
                    <option value="unchecked">Chưa kiểm tra</option>
                  </select>
                </label>
                <button type="button" className="lhc-btn lhc-btn--outline" onClick={onToggleScan}>
                  {scanning ? `Dừng (${completed}/${booksCount})` : 'Kiểm tra lại toàn bộ sách'}
                </button>
              </div>
            </details>
          </div>
        )}
      </div>

      <div className="lh-topic-rail" role="navigation" aria-label="Chủ đề tài liệu">
        {DOCUMENT_FOLDERS.map((folder) => (
          <button
            key={folder.id}
            type="button"
            className={`lh-topic-pill ${activeFolderId === folder.id ? 'is-active' : ''}`}
            onClick={() => onFolderChange(folder.id)}
          >
            <span>{folder.label}</span>
            <span className="lh-topic-pill__count">{folderCounts[folder.id] || 0}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
