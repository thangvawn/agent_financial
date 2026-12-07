import {ArrowLeft,BookOpen,Box,Check,Columns2,Eraser,ExternalLink,ImagePlus,MoreHorizontal,NotebookPen,PenLine,Plus,Save,Type} from 'lucide-react'
import {useEffect,useRef} from 'react'

const MODES = [['type','Gõ',Type],['draw','Vẽ',PenLine],['erase','Tẩy',Eraser]]

export function ReaderTopBar({ title, author, savedAt, onBack, onSave, openUrl, depthEnabled=true, onToggleDepth, centerSlot = null, toolsSlot = null }) {
  const fullLabel = [title, author].filter(Boolean).join(' — ')
  const savedTime = savedAt ? new Date(savedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''
  return (
    <header className="br-top">
      <div className="br-top__left">
        <button type="button" className="br-top__back" onClick={onBack} aria-label="Quay lại thư viện">
          <ArrowLeft size={15}/><span>Thư viện</span>
        </button>
        <h1 className="br-top__title" title={fullLabel}>{title}</h1>
      </div>

      {centerSlot}

      <div className="br-top__actions">
        {toolsSlot}
        <button type="button" className="br-btn br-btn--solid br-top__save" onClick={onSave} title={savedAt ? `Đã lưu lúc ${savedTime}` : 'Lưu ghi chú'}>
          {savedAt ? <Check size={14}/> : <Save size={14}/>}
          <span>{savedAt ? 'Đã lưu' : 'Lưu'}</span>
        </button>
        <details className="br-more-menu">
          <summary className="br-btn br-btn--ghost" aria-label="Tùy chọn khác"><MoreHorizontal size={15}/></summary>
          <div className="br-more-menu__list">
            {openUrl ? (
              <a href={openUrl} target="_blank" rel="noreferrer"><ExternalLink size={13}/>Mở tại nguồn</a>
            ) : null}
            <button type="button" aria-label="Hiệu ứng 3D" aria-pressed={depthEnabled} onClick={onToggleDepth}>
              <Box size={13}/><span>Hiệu ứng 3D: {depthEnabled ? 'Bật' : 'Tắt'}</span>
            </button>
          </div>
        </details>
      </div>
    </header>
  )
}

export function ReaderPanelSwitch({ panel, onChange }) {
  return (
    <div className="br-switch" role="tablist" aria-label="Chế độ xem">
      <button type="button" role="tab" aria-selected={panel === 'book'} className={panel === 'book' ? 'is-on' : undefined} onClick={() => onChange('book')}>
        <BookOpen size={14}/>Sách
      </button>
      <button type="button" role="tab" aria-selected={panel === 'split'} className={`br-switch__split ${panel === 'split' ? 'is-on' : ''}`} onClick={() => onChange('split')}><Columns2 size={14}/>Song song</button>
      <button type="button" role="tab" aria-selected={panel === 'notes'} className={panel === 'notes' ? 'is-on' : undefined} onClick={() => onChange('notes')}>
        <NotebookPen size={14}/>Ghi chú
      </button>
    </div>
  )
}

export function NoteToolbar({
  editorMode,
  drawColor,
  drawSize,
  eraserSize,
  onMode,
  onColor,
  onDrawSize,
  onEraserSize,
  onAddPage,
  onUpload,
  onClearDrawing,
}) {
  return (
    <div className="br-tools">
      <div className="br-tools__modes" role="group" aria-label="Công cụ ghi chú">
        {MODES.map((mode) => {
          const [id,label,Icon]=mode
          return (
          <button
            key={id}
            type="button"
            aria-pressed={editorMode === id}
            className={editorMode === id ? 'is-on' : undefined}
            onClick={() => onMode(id)}
          >
            <Icon size={14}/>{label}
          </button>
          )
        })}
      </div>

      {editorMode === 'draw' ? (
        <div className="br-tools__ink">
          <label className="br-tools__color">
            <span className="sr-only">Màu bút</span>
            <input type="color" value={drawColor} onChange={(e) => onColor(e.target.value)} />
          </label>
          <label className="br-tools__range">
            <span>Nét</span>
            <input type="range" min={1} max={12} step={0.5} value={drawSize} onChange={(e) => onDrawSize(Number(e.target.value))} />
          </label>
          <button type="button" className="br-btn br-btn--ghost" onClick={onClearDrawing}>Xóa nét</button>
        </div>
      ) : null}

      {editorMode === 'erase' ? (
        <label className="br-tools__range">
          <span>Tẩy</span>
          <input type="range" min={8} max={96} step={2} value={eraserSize} onChange={(e) => onEraserSize(Number(e.target.value))} />
        </label>
      ) : null}

      <div className="br-tools__actions">
        <button type="button" className="br-btn br-btn--ghost" onClick={onUpload} aria-label="Chèn ảnh" title="Chèn ảnh vào ghi chú"><ImagePlus size={16}/></button>
        <button type="button" className="br-btn br-btn--ghost" onClick={onAddPage} aria-label="Trang" title="Thêm trang ghi chú"><Plus size={18}/></button>
      </div>
    </div>
  )
}

export function NotePageStrip({
  pages,
  activePageId,
  activeTitle,
  onSelect,
  onTitleChange,
  meta,
}) {
  const stripRef = useRef(null)
  useEffect(() => {
    const strip = stripRef.current
    const active = strip?.querySelector('[aria-selected="true"]')
    if (!active) return
    const bounds = strip.getBoundingClientRect()
    const tab = active.getBoundingClientRect()
    if (tab.left < bounds.left) strip.scrollLeft += tab.left - bounds.left
    else if (tab.right > bounds.right) strip.scrollLeft += tab.right - bounds.right
  }, [activePageId, pages.length])
  return (
    <div className="br-pages">
      <div ref={stripRef} className="br-pages__strip" role="tablist" aria-label="Trang ghi chú">
        {pages.map((page, index) => (
          <button
            key={page.id}
            type="button"
            role="tab"
            aria-selected={page.id === activePageId}
            className={page.id === activePageId ? 'is-on' : undefined}
            onClick={() => onSelect(page.id)}
          >
            {index + 1}
          </button>
        ))}
      </div>
      <input
        className="br-pages__title"
        value={activeTitle || ''}
        onChange={(e) => onTitleChange(e.target.value)}
        placeholder="Đặt tên trang ghi chú…"
        aria-label="Tên trang ghi chú"
      />
      {meta}
    </div>
  )
}
