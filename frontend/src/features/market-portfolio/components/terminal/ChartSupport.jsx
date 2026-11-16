import { explainStaleReason } from '../../utils/terminalFormatters'

export function ChartModeToggle({ mode, onChange, disabled }) {
  return (
    <div className={`gt-chart__mode-toggle ${disabled ? 'is-disabled' : ''}`} role="group" aria-label="Chart mode">
      <button
        type="button"
        className={`gt-chart__mode-btn ${mode === 'area' ? 'is-active' : ''}`}
        aria-pressed={mode === 'area'}
        onClick={() => onChange('area')}
        title="Line/area chart"
      >
        Line
      </button>
      <button
        type="button"
        className={`gt-chart__mode-btn ${mode === 'candle' ? 'is-active' : ''}`}
        aria-pressed={mode === 'candle'}
        onClick={() => onChange('candle')}
        disabled={disabled}
        title={disabled ? 'OHLC not available for this period' : 'Candlestick chart'}
      >
        Candle
      </button>
    </div>
  )
}

export function FreshnessPill({ freshness }) {
  const map = {
    fresh: { label: 'Live', dot: 'fresh' },
    stale: { label: 'Stale cache', dot: 'degraded' },
    degraded: { label: 'No data', dot: 'stale' },
  }
  const meta = map[freshness] || map.degraded
  return (
    <span className="gt-chart__freshness" title={`Feed freshness: ${freshness}`}>
      <span className={`gt-trust__topic-dot ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

export function ChartEmpty({ staleReason, presetId, onRetry, onFallback }) {
  const reason = explainStaleReason(staleReason)
  const fallbackId = presetId === '1D' ? '15m' : '1D'
  return (
    <div className="gt-chart__state gt-chart__state--empty">
      <p><strong>{reason.title}</strong></p>
      <p>{reason.detail}</p>
      <div className="gt-chart__state-actions">
        <button type="button" className="gt-error__retry" onClick={onRetry}>Thử lại</button>
        {fallbackId ? (
          <button type="button" className="gt-error__retry" onClick={() => onFallback(fallbackId)}>
            Xem khung {fallbackId}
          </button>
        ) : null}
      </div>
    </div>
  )
}

