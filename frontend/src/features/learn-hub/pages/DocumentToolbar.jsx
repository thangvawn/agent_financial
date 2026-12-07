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
