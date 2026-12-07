import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { POPULAR_TICKERS, TICKER_NAMES } from '../../content/simulationTickers'

const VALID_TICKER = /^[A-Z0-9]{2,10}$/

export default function TickerCombobox({ ticker, onChoose }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef(null)
  const inputRef = useRef(null)

  const symbols = useMemo(
    () => (POPULAR_TICKERS.includes(ticker) ? POPULAR_TICKERS : [ticker, ...POPULAR_TICKERS]),
    [ticker],
  )
  const normalizedQuery = query.trim().toUpperCase()
  const matches = useMemo(() => {
    if (!normalizedQuery) return symbols
    return symbols.filter((sym) => (
      sym.includes(normalizedQuery)
      || (TICKER_NAMES[sym] || '').toUpperCase().includes(normalizedQuery)
    ))
  }, [symbols, normalizedQuery])

  const customOption = VALID_TICKER.test(normalizedQuery) && !matches.includes(normalizedQuery) ? normalizedQuery : ''
  const options = useMemo(() => (customOption ? [customOption, ...matches] : matches), [customOption, matches])
  const safeIndex = options.length > 0 ? Math.min(activeIndex, options.length - 1) : 0

  useEffect(() => {
    if (!open) return undefined
    inputRef.current?.focus()
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const onEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onEscape)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onEscape)
    }
  }, [open])

  useEffect(() => {
    const onShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        const tag = event.target?.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || document.querySelector('dialog[open]')) return
        event.preventDefault()
        setQuery('')
        setActiveIndex(0)
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [])

  function pick(symbol) {
    setOpen(false)
    setQuery('')
    if (symbol && symbol !== ticker) onChoose(symbol)
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (options.length) setActiveIndex((i) => (i + 1) % options.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (options.length) setActiveIndex((i) => (i - 1 + options.length) % options.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (options[safeIndex]) pick(options[safeIndex])
    }
  }

  return (
    <div className="pt-ticker-combo" ref={rootRef}>
      <button
        type="button"
        className="pt-ticker-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Chọn mã cổ phiếu (đang chọn ${ticker})`}
        onClick={() => { setQuery(''); setActiveIndex(0); setOpen((v) => !v) }}
      >
        <Search size={14} aria-hidden="true" />
        <strong>{ticker}</strong>
        {TICKER_NAMES[ticker] && <span className="pt-ticker-sub">{TICKER_NAMES[ticker]}</span>}
        <kbd className="pt-kbd">⌘K</kbd>
        <ChevronDown size={12} aria-hidden="true" />
      </button>

      {open && (
        <div className="pt-ticker-menu" role="dialog" aria-label="Tìm mã chứng khoán">
          <div className="pt-ticker-search">
            <Search size={13} aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              placeholder="Gõ mã (ACB, BID, VHM) hoặc tên công ty…"
              aria-label="Tìm mã cổ phiếu"
              onChange={(e) => { setQuery(e.target.value); setActiveIndex(0) }}
              onKeyDown={handleKeyDown}
            />
          </div>
          <ul role="listbox" aria-label="Danh sách mã">
            {options.length === 0 ? (
              <li className="pt-ticker-empty">Nhập mã hợp lệ (2–10 ký tự chữ/số) và nhấn Enter.</li>
            ) : options.map((sym, index) => (
              <li key={sym}>
                <button
                  type="button"
                  role="option"
                  aria-selected={sym === ticker}
                  className={index === safeIndex ? 'is-highlighted' : undefined}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => pick(sym)}
                >
                  <strong>{sym}</strong>
                  <span>{sym === customOption ? 'Mở mã tùy chỉnh' : (TICKER_NAMES[sym] || 'Cổ phiếu VN')}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
