import { Check, Columns2, Share2, SlidersHorizontal, Sparkles } from 'lucide-react'
import TickerCombobox from './TickerCombobox'

const INTERVALS = [
  ['1h', '1H'],
  ['1d', '1D'],
  ['1wk', '1W'],
]

export default function SimLabHeader({
  ticker, onChoose, interval, onInterval, quantOpen, onToggleQuant,
  onDesign, splitView = false, onToggleSplit, onShare, shareCopied = false, children,
}) {
  return (
    <header className="pt-toolbar" aria-label="Thanh điều khiển Simulation Lab">
      <button type="button" className="pt-quant-toggle" aria-label="Mở hoặc đóng AI Quant" aria-pressed={quantOpen} onClick={onToggleQuant}>
        <Sparkles size={13} aria-hidden="true" /> AI Quant
      </button>

      <TickerCombobox ticker={ticker} onChoose={onChoose} />

      <div className="pt-interval-pills" role="group" aria-label="Khung nến">
        {INTERVALS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={interval === value}
            onClick={() => onInterval(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {onToggleSplit && (
        <button
          type="button"
          className="pt-split-toggle"
          aria-pressed={splitView}
          onClick={onToggleSplit}
          title="So sánh 2 khung biểu đồ song song"
        >
          <Columns2 size={13} aria-hidden="true" /> 2 khung
        </button>
      )}

      <span className="pt-toolbar-gap" />
      <div className="pt-header-actions">
        {onShare && (
          <button
            type="button"
            className={`pt-share-btn ${shareCopied ? 'is-copied' : ''}`}
            onClick={onShare}
            title="Sao chép liên kết chia sẻ biểu đồ & chiến lược"
          >
            {shareCopied ? <Check size={13} aria-hidden="true" /> : <Share2 size={13} aria-hidden="true" />}
            {shareCopied ? 'Đã sao chép' : 'Chia sẻ'}
          </button>
        )}
        {onDesign && (
          <button type="button" className="pt-design-entry" onClick={onDesign}>
            <SlidersHorizontal size={14} aria-hidden="true" /> Thiết kế backtest
          </button>
        )}
        {children}
      </div>
    </header>
  )
}
