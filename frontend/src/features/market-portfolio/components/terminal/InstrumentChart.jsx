import { useMemo, useState } from 'react'
import { GripHorizontal, Maximize2, Minimize2 } from 'lucide-react'
import { CHART_PRESETS } from '../../constants/terminalConfig'
import LightweightChartPanel from '../../pages/LightweightChartPanel'
import TradingViewRealtimeWidget from '../../pages/TradingViewRealtimeWidget'
import { describeInterval, formatShortDate } from '../../utils/terminalFormatters'
import { ChartEmpty, ChartModeToggle, FreshnessPill } from './ChartSupport'
import { useChartControls } from './useChartControls'

export default function InstrumentChart({ history, loading, error, presetId, onPresetChange, onRetry, symbol }) {
  const targetSymbol = symbol || history?.symbol || 'VNINDEX'
  const isYtd = Boolean(history?.ytd)
  const points = useMemo(() => {
    const rawPoints = history?.points || []
    if (!isYtd) return rawPoints
    const yearStart = new Date(new Date().getFullYear(), 0, 1).getTime()
    return rawPoints.filter((p) => new Date(p.date).getTime() >= yearStart)
  }, [history?.points, isYtd])

  const {
    chartEngine, chartHeight, isFullscreen, setIsFullscreen,
    isResizing, handleMouseDown, handleEngineChange,
  } = useChartControls(targetSymbol)

  const [chartMode, setChartMode] = useState('candle')
  const [showVolume, setShowVolume] = useState(true)
  const [scaleMode, setScaleMode] = useState('normal')
  const [resetTrigger, setResetTrigger] = useState(0)
  const hasOhlc = points.length > 0 && points[0]?.open != null && points[0]?.high != null
  const effectiveMode = hasOhlc ? chartMode : 'area'
  const effectiveHeight = isFullscreen ? (typeof window !== 'undefined' ? window.innerHeight - 80 : 800) : chartHeight

  return (
    <section className={`gt-card ${isFullscreen ? 'gt-chart-fullscreen' : ''}`}>
      <div className="gt-card__head">
        <h2 className="gt-card__title">Price chart</h2>
        <div className="gt-chart__head-right">
          <button
            type="button"
            className={`gt-chart__fullscreen-btn ${isFullscreen ? 'is-active' : ''}`}
            onClick={() => setIsFullscreen((prev) => !prev)}
            title={isFullscreen ? 'Thu nhỏ biểu đồ (nhấn ESC)' : 'Mở toàn màn hình biểu đồ'}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 10px',
              borderRadius: '6px', border: '1px solid var(--line)',
              background: isFullscreen ? 'var(--gt-accent)' : 'var(--surface-alt)',
              color: isFullscreen ? 'var(--accent-ink)' : 'var(--ink)',
              fontWeight: '600', fontSize: '11px', cursor: 'pointer', transition: 'all 0.15s ease',
            }}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            <span>{isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
          </button>

          <div className="gt-chart__engine-toggle">
            <button
              type="button"
              className={`gt-chart__engine-btn ${chartEngine === 'tradingview' ? 'is-active' : ''}`}
              onClick={() => handleEngineChange('tradingview')}
              title="Biểu đồ TradingView Realtime Live Streaming toàn cầu"
            >
              <span className="gt-live-indicator" /> TradingView Live
            </button>
            <button
              type="button"
              className={`gt-chart__engine-btn ${chartEngine === 'lightweight' ? 'is-active' : ''}`}
              onClick={() => handleEngineChange('lightweight')}
              title="Biểu đồ tối giản nội bộ"
            >
              Tối giản
            </button>
          </div>
          {chartEngine === 'lightweight' ? <ChartModeToggle mode={effectiveMode} onChange={setChartMode} disabled={!hasOhlc} /> : null}
          {history?.freshness && chartEngine === 'lightweight' ? <FreshnessPill freshness={history.freshness} /> : null}
        </div>
      </div>

      <div className="gt-chart">
        {chartEngine === 'tradingview' ? (
          <div className="gt-tv-chart-wrapper" style={{ padding: '4px', minHeight: `${effectiveHeight}px` }}>
            <TradingViewRealtimeWidget
              symbol={targetSymbol}
              height={effectiveHeight}
              ariaLabel={`Biểu đồ kỹ thuật TradingView Realtime cho ${targetSymbol}`}
            />
          </div>
        ) : (
          <>
            <div className="gt-chart__controls">
              <div className="gt-chart__ranges" aria-label="Khung thời gian nến">
                <span className="gt-chart__ranges-label">Khung:</span>
                {CHART_PRESETS.map((preset) => (
                  <button
                    type="button"
                    key={preset.id}
                    className={`gt-chart__btn ${preset.id === presetId ? 'is-active' : ''}`}
                    aria-pressed={preset.id === presetId}
                    onClick={() => onPresetChange(preset.id)}
                    title={preset.desc || `${preset.period} · ${preset.interval}`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="gt-chart__tools" aria-label="Tuỳ chỉnh biểu đồ">
                <button type="button" className={`gt-chart__tool ${showVolume ? 'is-active' : ''}`} aria-pressed={showVolume} onClick={() => setShowVolume((v) => !v)}>Khối lượng</button>
                <button type="button" className={`gt-chart__tool ${scaleMode === 'log' ? 'is-active' : ''}`} aria-pressed={scaleMode === 'log'} onClick={() => setScaleMode((v) => v === 'log' ? 'normal' : 'log')}>Log</button>
                <button type="button" className="gt-chart__tool" onClick={() => setResetTrigger((v) => v + 1)}>Đặt lại</button>
              </div>
            </div>
            {points.length > 0 ? (
              <div className="gt-chart__viewport">
                {loading ? (
                  <div className="gt-chart__loading-overlay" aria-live="polite">
                    <span className="gt-chart__loading-badge">
                      <span className="gt-spinner" />
                      <span>Đang cập nhật {targetSymbol} ({presetId})…</span>
                    </span>
                  </div>
                ) : null}
                <LightweightChartPanel
                  points={points}
                  mode={effectiveMode}
                  height={Math.max(340, effectiveHeight - 80)}
                  showVolume={showVolume}
                  scaleMode={scaleMode}
                  resetTrigger={resetTrigger}
                  interval={CHART_PRESETS.find((p) => p.id === presetId)?.interval || '1d'}
                  ariaLabel={`Biểu đồ giá ${history?.symbol || ''}, ${describeInterval(presetId, history?.source)}, ${points.length} điểm dữ liệu`}
                />
                <div className="gt-chart__hint">
                  Cuộn: zoom thời gian · kéo: pan · kéo đường phân cách: đổi chiều cao volume · kéo trục giá: scale
                </div>
              </div>
            ) : loading ? (
              <div className="gt-chart__state" aria-live="polite">
                <div className="gt-chart__loading"><span className="gt-skel gt-skel--bar" /><span>Đang tải history theo mã và timeframe…</span></div>
              </div>
            ) : error ? (
              <div className="gt-chart__state is-error" role="alert"><p>{error}</p><button type="button" className="gt-error__retry" onClick={onRetry}>Thử lại</button></div>
            ) : (
              <ChartEmpty staleReason={history?.stale_reason} presetId={presetId} onRetry={onRetry} onFallback={onPresetChange} />
            )}
            <div className="gt-chart__foot">
              <span>{points[0] ? formatShortDate(points[0].date) : '—'}</span>
              <span>{describeInterval(presetId, history?.source)}</span>
              <span>{points[points.length - 1] ? formatShortDate(points[points.length - 1].date) : '—'}</span>
            </div>
          </>
        )}
      </div>

      {!isFullscreen && (
        <div
          className={`gt-chart__resize-handle ${isResizing ? 'is-dragging' : ''}`}
          onMouseDown={handleMouseDown}
          title="Nhấn giữ và kéo lên/xuống để tùy chỉnh chiều cao biểu đồ"
          role="separator"
          aria-orientation="horizontal"
        >
          <div className="gt-chart__resize-bar">
            <GripHorizontal size={14} />
            <span>{isResizing ? `${chartHeight}px` : `Kéo chỉnh chiều cao (${chartHeight}px)`}</span>
          </div>
        </div>
      )}
      {isResizing && <div style={{ position: 'fixed', inset: 0, zIndex: 99999, cursor: 'row-resize', userSelect: 'none' }} />}
    </section>
  )
}

