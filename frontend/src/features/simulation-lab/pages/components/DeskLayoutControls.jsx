import { useRef } from 'react'
import { RotateCcw } from 'lucide-react'
import '../styles/desk-layout.css'

export function DeskDivider({ axis, containerRef, label, value, min, max, defaultValue, reverse = false, onChange, className = '' }) {
  const drag = useRef(null)
  const horizontal = axis === 'x'
  const coordinate = (event) => horizontal ? event.clientX : event.clientY
  const direction = reverse ? -1 : 1
  function apply(next) {
    onChange(Math.min(max, Math.max(min, Math.round(next * 10) / 10)))
  }
  return <div role="separator" tabIndex={0} aria-label={label} title={label + ' · Kéo hoặc dùng phím mũi tên. Nhấp đúp để đặt lại.'}
    aria-orientation={horizontal ? 'vertical' : 'horizontal'} aria-valuemin={min} aria-valuemax={max}
    aria-valuenow={Number(value.toFixed(1))} aria-valuetext={Math.round(value) + '%'}
    className={'pt-divider pt-divider--' + axis + ' ' + className}
    onPointerDown={event => {
      if (event.button !== 0 || !event.isPrimary) return
      const rect = containerRef.current?.getBoundingClientRect()
      const length = horizontal ? rect?.width : rect?.height
      if (!length) return
      event.preventDefault()
      event.currentTarget.focus({preventScroll: true})
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { id: event.pointerId, start: coordinate(event), value, length }
    }}
    onPointerMove={event => {
      const start = drag.current
      if (start?.id === event.pointerId) apply(start.value + direction * (coordinate(event) - start.start) / start.length * 100)
    }}
    onLostPointerCapture={() => { drag.current = null }}
    onDoubleClick={() => apply(defaultValue)}
    onKeyDown={event => {
      const step = event.shiftKey ? 8 : 2
      const keys = horizontal ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
      let next
      if (event.key === keys[0]) next = value - direction * step
      else if (event.key === keys[1]) next = value + direction * step
      else if (event.key === 'Home') next = min
      else if (event.key === 'End') next = max
      else return
      event.preventDefault()
      apply(next)
    }} />
}

export function DeskReset({ onReset }) {
  return <button type="button" className="pt-tool pt-layout-reset" title="Khôi phục kích thước và vị trí mặc định"
    aria-label="Khôi phục bố cục mặc định" onClick={onReset}><RotateCcw size={15} aria-hidden="true" /></button>
}
