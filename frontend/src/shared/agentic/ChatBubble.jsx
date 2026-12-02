import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, MessageCircleMore } from 'lucide-react'
import './chat-bubble.css'

function fullscreenHost() {
  return document.fullscreenElement || document.webkitFullscreenElement || document.body
}

export default function ChatBubble({ label, open, onToggle, hidden = false, chart = false, children }) {
  const id = useId()
  const launcher = useRef(null)
  const panel = useRef(null)
  const container = useRef(null)
  const wasOpen = useRef(false)
  const [host] = useState(() => document.createElement('div'))

  // Attach on commit so a suspended or replaced route cannot leave a launcher on the page.
  useLayoutEffect(() => {
    const sync = () => fullscreenHost().appendChild(host)
    sync()
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
      host.remove()
    }
  }, [host])

  useLayoutEffect(() => {
    if (open && !hidden) panel.current?.focus({ preventScroll: true })
    if (
      !open &&
      !hidden &&
      wasOpen.current &&
      (document.activeElement === document.body || panel.current?.contains(document.activeElement))
    ) {
      launcher.current?.focus({ preventScroll: true })
    }
    wasOpen.current = open && !hidden
  }, [open, hidden, host])

  useEffect(() => {
    if (!open || hidden || !window.visualViewport) return
    const node = container.current
    const viewport = window.visualViewport
    const resize = () => {
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      node.toggleAttribute('data-keyboard', inset > 75)
      node.style.setProperty('--sc-keyboard', inset + 'px')
      node.style.setProperty('--sc-visible-height', viewport.height + 'px')
    }
    resize()
    viewport.addEventListener('resize', resize)
    viewport.addEventListener('scroll', resize)
    return () => {
      viewport.removeEventListener('resize', resize)
      viewport.removeEventListener('scroll', resize)
      node.removeAttribute('data-keyboard')
      node.style.removeProperty('--sc-keyboard')
      node.style.removeProperty('--sc-visible-height')
    }
  }, [open, hidden, host])

  const action = (open ? 'Thu gọn chat' : 'Mở chat nổi') + ' · ' + label
  return createPortal(
    <div ref={container} className={'sc-float' + (chart ? ' sc-float--chart' : '')} hidden={hidden}>
      <section
        id={id}
        className="sc-float-panel"
        ref={panel}
        role="dialog"
        aria-label={label}
        tabIndex={-1}
        hidden={!open}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !event.defaultPrevented && !event.nativeEvent.isComposing) {
            event.preventDefault()
            event.stopPropagation()
            onToggle()
          }
        }}
      >
        {children}
      </section>
      <button
        type="button"
        ref={launcher}
        className="sc-fab"
        aria-label={action}
        title={action}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
      >
        {open ? (
          <ChevronDown aria-hidden="true" size={24} />
        ) : (
          <MessageCircleMore aria-hidden="true" size={25} />
        )}
      </button>
    </div>,
    host,
  )
}
