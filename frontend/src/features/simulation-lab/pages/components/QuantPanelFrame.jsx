import { useLayoutEffect, useRef, useState } from 'react'
import { ExternalLink, GripVertical, MoveDiagonal2, Pin, Sparkles, X } from 'lucide-react'
import { DeskDivider } from './DeskLayout'
import '../styles/quant-panel-layout.css'

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const arrowDelta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

function fitWindow(layout, bounds) {
  const width = bounds.right - bounds.left
  const height = bounds.bottom - bounds.top
  const floatW = clamp(layout.floatW, Math.min(270, width), width)
  const floatH = clamp(layout.floatH, Math.min(280, height), height)
  return {
    floatX: clamp(layout.floatX, bounds.left, bounds.right - floatW),
    floatY: clamp(layout.floatY, bounds.top, bounds.bottom - floatH),
    floatW, floatH,
  }
}

export default function QuantPanelFrame({ desk, ticker, interval, replayDate, onClose, children }) {
  const panel = useRef(null)
  const terminal = useRef(null)
  const drag = useRef(null)
  const [bounds, setBounds] = useState(null)

  useLayoutEffect(() => {
    const host = panel.current.closest('.pt-terminal')
    if (!host) return
    terminal.current = host
    function measure() {
      const rect = host.getBoundingClientRect()
      const originX = rect.left + host.clientLeft
      const originY = rect.top + host.clientTop
      const left = clamp(-originX, 0, host.clientWidth)
      const top = clamp(-originY, 0, host.clientHeight)
      const next = {
        left, top, width: host.clientWidth,
        right: clamp(window.innerWidth - originX, left, host.clientWidth),
        bottom: clamp(window.innerHeight - originY, top, host.clientHeight),
        mobile: window.matchMedia('(max-width: 760px)').matches,
      }
      setBounds(prev => prev && Object.keys(next).every(key => prev[key] === next[key]) ? prev : next)
    }
    measure()
    function onScroll(event) {
      if (event.target === document || event.target.contains?.(host)) measure()
    }
    const observer = new ResizeObserver(measure)
    observer.observe(host)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [])

  const desktop = desk && bounds && !bounds.mobile
  const floating = Boolean(desktop && desk.layout.floating)
  const box = floating ? fitWindow(desk.layout, bounds) : null
  const dockLabel = floating ? 'Ghim Quant Agent' : 'Tách Quant Agent'
  const moveLabel = 'Di chuyển Quant Agent'
  const resizeLabel = 'Thay đổi kích thước Quant Agent'
  let style
  if (floating) style = { left: box.floatX, top: box.floatY, width: box.floatW, height: box.floatH }
  else if (desktop) style = { width: bounds.width * desk.layout.chatPct / 100 }

  function adjust(mode, start, dx, dy) {
    if (mode === 'move') {
      desk.update(fitWindow({ ...start, floatX: start.floatX + dx, floatY: start.floatY + dy }, bounds))
    } else {
      const right = bounds.right - start.floatX
      const bottom = bounds.bottom - start.floatY
      desk.update({
        floatX: start.floatX, floatY: start.floatY,
        floatW: clamp(start.floatW + dx, Math.min(270, right), Math.min(1600, right)),
        floatH: clamp(start.floatH + dy, Math.min(280, bottom), Math.min(1600, bottom)),
      })
    }
  }

  function handleProps(mode) {
    return {
      onPointerDown(event) {
        if (event.button !== 0 || !event.isPrimary || (mode === 'move' && event.target.closest('button'))) return
        event.preventDefault()
        event.currentTarget.focus({ preventScroll: true })
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, box }
      },
      onPointerMove(event) {
        const start = drag.current
        if (start?.id === event.pointerId && event.currentTarget.hasPointerCapture(event.pointerId)) {
          adjust(mode, start.box, event.clientX - start.x, event.clientY - start.y)
        }
      },
      onLostPointerCapture() { drag.current = null },
      onKeyDown(event) {
        const delta = arrowDelta[event.key]
        if (!delta || event.target !== event.currentTarget) return
        event.preventDefault()
        event.stopPropagation()
        const step = event.shiftKey ? 48 : 12
        adjust(mode, box, delta[0] * step, delta[1] * step)
      },
    }
  }

  return (
    <aside ref={panel} className="pt-quant" aria-label="Quant AI Agent" data-floating={floating} style={style}>
      <header className="pt-panel-head"
        {...(floating && { ...handleProps('move'), role: 'group', tabIndex: 0,
          'aria-label': moveLabel, title: moveLabel + ' · Kéo hoặc dùng phím mũi tên' })}>
        <b>{floating ? <GripVertical size={14} /> : <Sparkles size={14} />} Quant Agent</b>
        <div className="pt-quant-head-actions">
          {replayDate && <span className="pt-quant-source">Replay · {replayDate}</span>}
          <span className="pt-quant-source">{ticker} · {interval.toUpperCase()}</span>
          {desktop && <button type="button" className="pt-tool" aria-label={dockLabel} title={dockLabel}
            onClick={() => desk.update({ floating: !floating })}>
            {floating ? <Pin size={15} /> : <ExternalLink size={15} />}
          </button>}
          <button type="button" className="pt-tool" aria-label="Đóng Quant" title="Đóng Quant" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
      </header>
      {children}
      {desktop && !floating && <DeskDivider axis="x" containerRef={terminal}
        value={desk.layout.chatPct} min={16} max={32} defaultValue={22}
        label="Độ rộng Quant Agent" className="pt-quant-divider" onChange={chatPct => desk.update({ chatPct })} />}
      {floating && <button type="button" className="pt-quant-resize" aria-label={resizeLabel}
        title={resizeLabel + ' · Kéo hoặc dùng phím mũi tên'} {...handleProps('resize')}>
        <MoveDiagonal2 size={13} aria-hidden="true" />
      </button>}
    </aside>
  )
}
