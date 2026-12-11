import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { version as pdfjsVersion } from 'pdfjs-dist/package.json'
import { loadBookDocument } from '../services/bookAvailability'
import './research-pdf-pane.css'

const assets = import.meta.env.BASE_URL + 'assets/pdfjs-' + pdfjsVersion + '/'

async function loadRenderer() {
  // The viewer reads the API registered by the matching PDF.js module at import time.
  const api = await import(/* @vite-ignore */ assets + 'pdf.min.mjs')
  api.GlobalWorkerOptions.workerSrc = assets + 'pdf.worker.min.mjs'
  const ui = await import(/* @vite-ignore */ assets + 'pdf_viewer.mjs')
  return { api, ui }
}

function applyZoom(viewer, zoom) {
  const percent = Number(zoom)
  viewer.currentScaleValue = percent > 0 ? String(percent / 100) : 'page-width'
}

function navigate(viewer, page) {
  const target = Math.min(viewer.pagesCount, Math.max(1, Math.trunc(Number(page)) || 1))
  if (target !== viewer.currentPageNumber) viewer.currentPageNumber = target
}

function DocumentSurface({ url, title, page, zoom, onPageChange, retry }) {
  const container = useRef(null)
  const sheets = useRef(null)
  const viewerRef = useRef(null)
  const current = useRef({ page, zoom, onPageChange })
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')

  useLayoutEffect(() => {
    const previous = current.current
    current.current = { page, zoom, onPageChange }
    const viewer = viewerRef.current
    if (!viewer) return
    if (previous.zoom !== zoom) applyZoom(viewer, zoom)
    if (previous.page !== page) navigate(viewer, page)
  }, [page, zoom, onPageChange])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let task, viewer, observer
    function fail(message) {
      if (!signal.aborted) {
        setError(message)
        setStatus('error')
      }
    }

    async function open() {
      const [{ api, ui }, data] = await Promise.all([
        loadRenderer(),
        loadBookDocument({ kind: 'pdf', viewUrl: url }, { signal })
          .then(({ blob }) => blob.arrayBuffer()),
      ])
      if (signal.aborted) return
      task = api.getDocument({
        data, isEvalSupported: false, enableXfa: false, disableAutoFetch: true,
        cMapUrl: assets + 'cmaps/', cMapPacked: true,
        standardFontDataUrl: assets + 'standard_fonts/',
        wasmUrl: assets + 'wasm/', iccUrl: assets + 'iccs/',
      })
      const pdf = await task.promise
      if (signal.aborted) return

      const eventBus = new ui.EventBus()
      const linkService = new ui.PDFLinkService({
        eventBus, externalLinkTarget: ui.LinkTarget.BLANK,
        externalLinkRel: 'noopener noreferrer', ignoreDestinationZoom: true,
      })
      viewer = new ui.PDFViewer({
        container: container.current, viewer: sheets.current, eventBus, linkService, abortSignal: signal,
        removePageBorders: true, annotationMode: api.AnnotationMode.ENABLE,
        annotationEditorMode: api.AnnotationEditorType.DISABLE,
        enableAutoLinking: false, maxCanvasPixels: 2 ** 21, enableDetailCanvas: false,
      })
      eventBus.on('pagesinit', () => {
        if (signal.aborted) return
        applyZoom(viewer, current.current.zoom)
        navigate(viewer, current.current.page)
        viewerRef.current = viewer
        let lastWidth = container.current.clientWidth
        observer = new ResizeObserver(() => {
          const width = container.current?.clientWidth
          if (width && width !== lastWidth && !(Number(current.current.zoom) > 0)) {
            applyZoom(viewer, current.current.zoom)
          }
          lastWidth = width
        })
        observer.observe(container.current)
      })
      eventBus.on('pagechanging', ({ pageNumber }) => {
        if (viewerRef.current && !signal.aborted && pageNumber !== Number(current.current.page)) {
          current.current.onPageChange?.(pageNumber)
        }
      })
      eventBus.on('pagerendered', ({ error: renderError, pageNumber }) => {
        if (signal.aborted || pageNumber !== viewer.currentPageNumber) return
        if (renderError) fail('Không thể hiển thị trang PDF này.')
        else setStatus('ready')
      })
      linkService.setViewer(viewer)
      linkService.setDocument(pdf)
      viewer.setDocument(pdf)
      await viewer.pagesPromise
    }

    open().catch((cause) => {
      if (cause.name === 'PasswordException') fail('Tài liệu PDF này yêu cầu mật khẩu.')
      else if (cause instanceof TypeError) fail('Không tải được PDF hoặc trình đọc. Kiểm tra kết nối rồi thử lại.')
      else fail(cause.message || 'Không thể mở PDF. Vui lòng thử lại.')
    })
    return () => {
      viewerRef.current = null
      observer?.disconnect()
      controller.abort()
      viewer?.setDocument(null)
      void viewer?.l10n.destroy()
      void task?.destroy()
    }
  }, [url])

  return (
    <div className="rh-pdf-surface">
      <div className="rh-pdf-scroll" role="region" aria-label={title || 'Tài liệu PDF'} tabIndex={0} ref={container}>
        <div className="rh-pdf-sheets" ref={sheets} />
      </div>
      {status !== 'ready' && (
        <div className="rh-pdf-status" role={status === 'error' ? 'alert' : 'status'}>
          {status === 'loading' ? 'Đang mở PDF…' : <><span>{error}</span><button type="button" onClick={retry}>Thử lại</button></>}
        </div>
      )}
    </div>
  )
}

export default function ResearchPdfPane(props) {
  const [attempt, setAttempt] = useState(0)
  return <DocumentSurface {...props} key={props.url + ':' + attempt} retry={() => setAttempt((value) => value + 1)} />
}
