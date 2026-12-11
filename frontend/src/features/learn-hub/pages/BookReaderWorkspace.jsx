import { NotePaper } from './NotePaper'
import { BookDocumentPane } from './BookDocumentPane'
import { NotePageStrip, NoteToolbar, ReaderPanelSwitch, ReaderTopBar } from './ReaderChrome'
import { ReaderSplitPane } from './ReaderSplitPane'
import { needsBookPdf } from './legacyShelfBook'
import { resolveBookSource } from './bookSource'
import { normalizeNoteImages, NOTEBOOK_PAPER } from './bookReaderModel'
import { useBookReaderState } from './useBookReaderState'
import './book-reader.css'
import {useCallback,useRef,useState} from 'react'
import ReaderLibraryTools from './ReaderLibraryTools'
import { NotebookPen, Sparkles } from 'lucide-react'
import { ReaderNotebookDrawer } from './ReaderNotebookDrawer'
import './reader-studio.css'
import './reader-notebook.css'
import './reader-topbar-clean.css'

export function BookReaderWorkspace({ book, sessionId, onClose, library }) {
  const [depthEnabled,setDepthEnabled]=useState(()=>{try{return localStorage.getItem('learn-reader:depth')!=='off'}catch{return true}})
  function toggleDepth(){setDepthEnabled(current=>{const next=!current;try{localStorage.setItem('learn-reader:depth',next?'on':'off')}catch{ /* Rendering remains usable without storage. */ }return next})}
  const [readingBook]=useState(book)
  const [initialPage,setInitialPage]=useState(book.libraryItem?.current_page || 1)
  const [notebookOpen,setNotebookOpen]=useState(Boolean(book.defaultNotebookTab))
  const [eventId]=useState(()=>crypto.randomUUID())
  const [libraryItem,setLibraryItem]=useState(book.libraryItem || null)
  const [historyBusy,setHistoryBusy]=useState(false)
  const [historyError,setHistoryError]=useState('')
  const recorded=useRef(false)
  const recordOpen=library?.recordOpen
  const onDocumentReady=useCallback(()=>{
    if(!recordOpen || recorded.current)return
    recorded.current=true;setHistoryBusy(true);setHistoryError('')
    recordOpen(readingBook,eventId).then(setLibraryItem).catch(error=>setHistoryError(error.message)).finally(()=>setHistoryBusy(false))
  },[recordOpen,readingBook,eventId])
  const {
    pages,
    resolvedActivePageId,
    activePage,
    visiblePageBadgeId,
    savedAt,
    editorMode,
    setEditorMode,
    drawColor,
    setDrawColor,
    drawSize,
    setDrawSize,
    eraserSize,
    setEraserSize,
    panel,
    setPanel,
    updatePageById,
    pasteImagesFromClipboard,
    handleImageUpload,
    handleSelectPage,
    handleAddPage,
    prepareNextPage,
    handleTextOverflow,
    continuationMessage,
    notesScrollProps,
    saveReaderState,
    setActivePageId,
    setPageElementRef,
    triggerUpload,
    uploadInputRef,
  } = useBookReaderState({ book, sessionId })

  const notesOnly = needsBookPdf(book.libraryItem)
  const source = resolveBookSource(book)

  function closeAndPersist() {
    saveReaderState()
    onClose()
  }

  return (
    <div className="br-shell br-studio" data-depth={depthEnabled?'on':'off'}>
      <ReaderTopBar
        title={notesOnly ? `Ghi chú A4 · ${book.title}` : source.contentRole === 'notes' ? 'Ghi chú học tập · ' + book.title : book.title}
        author={book.author}
        depthEnabled={depthEnabled}
        onToggleDepth={toggleDepth}
        savedAt={savedAt}
        onBack={closeAndPersist}
        onSave={saveReaderState}
        openUrl={notesOnly ? '' : source.openUrl}
        centerSlot={!notesOnly && <ReaderPanelSwitch panel={panel} onChange={setPanel} />}
        toolsSlot={!notesOnly && (
          <>
            {library && (
              <ReaderLibraryTools
                item={libraryItem} book={book} busy={historyBusy} error={historyError}
                onRetry={() => { recorded.current = false; onDocumentReady() }}
                onUpdate={async (id, patch) => {
                  const next = await library.update(id, patch)
                  setLibraryItem(next)
                  if (patch?.current_page) setInitialPage(patch.current_page)
                }}
              />
            )}
            <button type="button" className="br-btn br-nb-toggle" aria-pressed={notebookOpen} onClick={() => setNotebookOpen((open) => !open)}>
              <Sparkles size={13} /><span>AI</span>
            </button>
          </>
        )}
      />

      {!notesOnly && notebookOpen && (
        <ReaderNotebookDrawer
          sessionId={sessionId}
          itemId={libraryItem?.id || book.library_id || ''}
          book={readingBook}
          activePage={initialPage}
          defaultTab={book.defaultNotebookTab || 'assist'}
          onJumpPage={(page)=>{setInitialPage(page);if(panel==='notes')setPanel('split')}}
          onInsertNote={(text)=>updatePageById(resolvedActivePageId,(pageItem)=>({noteText:pageItem.noteText?`${pageItem.noteText}\n\n${text}`:text}))}
          onNotebookSaved={(url)=>library?.setNotebookLink?.(libraryItem?.id || book.library_id || '',url)}
          onClose={()=>setNotebookOpen(false)}
        />
      )}

      <ReaderSplitPane
        panel={notesOnly ? 'notes' : panel}
        book={!notesOnly && <BookDocumentPane book={book} onReady={onDocumentReady} initialPage={initialPage} />}
        notes={(
          <>
          <div className="br-notebook-bar">
          <div className="br-notebook-heading"><div><NotebookPen size={15}/><h2>Ghi chú</h2></div></div>
          <NoteToolbar
            editorMode={editorMode}
            drawColor={drawColor}
            drawSize={drawSize}
            eraserSize={eraserSize}
            onMode={setEditorMode}
            onColor={setDrawColor}
            onDrawSize={setDrawSize}
            onEraserSize={setEraserSize}
            onAddPage={handleAddPage}
            onUpload={triggerUpload}
            onClearDrawing={() => updatePageById(resolvedActivePageId, { drawingDataUrl: '' })}
          />
          </div>
          <NotePageStrip
            pages={pages}
            activePageId={resolvedActivePageId}
            activeTitle={activePage?.title || ''}
            onSelect={handleSelectPage}
            onTitleChange={(title) => updatePageById(resolvedActivePageId, { title })}
            meta={<span className="br-pages__meta" title={`Khổ giấy ${NOTEBOOK_PAPER.format} dọc: ${NOTEBOOK_PAPER.widthMm} × ${NOTEBOOK_PAPER.heightMm} mm`}>{NOTEBOOK_PAPER.format} · {pages.length}</span>}
          />
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleImageUpload}
            className="br-hidden"
          />

          <div className="br-notes__scroll" {...notesScrollProps} tabIndex={0} aria-label="Các trang ghi chú">
            {pages.map((page, index) => (
              <NotePaper
                key={page.id}
                page={page}
                pageIndex={index}
                isActive={page.id === resolvedActivePageId}
                showPageLabel={page.id === visiblePageBadgeId}
                editorMode={editorMode}
                drawColor={drawColor}
                drawSize={drawSize}
                eraserSize={eraserSize}
                setPageRef={(node) => setPageElementRef(page.id, node)}
                onActivate={() => setActivePageId(page.id)}
                onTextChange={(noteText) => updatePageById(page.id, { noteText })}
                onTextOverflow={(chunks, selection) => handleTextOverflow(page.id, chunks, selection)}
                onNeedNextPage={() => prepareNextPage(page.id)}
                onDrawingChange={(drawingDataUrl) => updatePageById(page.id, { drawingDataUrl })}
                onImageChange={(imageIndex, patch) => updatePageById(page.id, (pageItem) => ({
                  images: normalizeNoteImages(pageItem.images).map((image, idx) => (
                    idx === imageIndex ? { ...image, ...patch } : image
                  )),
                }))}
                onImageRemove={(imageIndex) => updatePageById(page.id, (pageItem) => ({
                  images: normalizeNoteImages(pageItem.images).filter((_, idx) => idx !== imageIndex),
                }))}
                onPaste={(event) => pasteImagesFromClipboard(event, page.id)}
                onTypeMode={() => setEditorMode('type')}
              />
            ))}
            <button type="button" className="br-notes__add" onClick={handleAddPage}>
              + Thêm trang ghi chú
            </button>
          </div>
          <span className="br-continuation-status" role="status" aria-live="polite">{continuationMessage}</span>
          </>
        )}
      />
    </div>
  )
}
