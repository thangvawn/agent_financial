import { useEffect, useMemo, useRef, useState } from 'react'
import { createPaperChart } from './paperChartEngine'
import { useChartPreferences } from './useChartPreferences'
import { X } from 'lucide-react'
import { useTheme } from '../../../../shared/theme/appTheme'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'
import { POPULAR_TICKERS } from '../../content/simulationTickers'
import { useSimulationBars } from '../../hooks/useSimulationBars'

const COMPARE_INTERVALS = [
  ['1h', '1H'],
  ['1d', '1D'],
  ['1wk', '1W'],
]

const empty = []

export default function SimLabCompareChart({ accountId, primaryTicker, primaryInterval, period, onClose }) {
  const { theme } = useTheme()
  const [compareTicker, setCompareTicker] = useState(primaryTicker || 'VNINDEX')
  const [compareInterval, setCompareInterval] = useState(primaryInterval === '1d' ? '1h' : '1d')
  const hostRef = useRef(null)
  const view = useRef(null)
  const { preferences, reduceMotion } = useChartPreferences(accountId)

  const symbols = useMemo(() => {
    const base = ['VNINDEX', ...POPULAR_TICKERS.filter((s) => s !== 'VNINDEX')]
    return base.includes(compareTicker) ? base : [compareTicker, ...base]
  }, [compareTicker])

  const { marketSourceInfo, isRunning, error } = useSimulationBars({
    ticker: compareTicker,
    period: compareInterval === '1h' ? '3mo' : period,
    interval: compareInterval,
    quantaCode: '',
    paperMode: true,
    skipLoad: false,
    frozen: null,
  })

  const bars = marketSourceInfo?.ticker === compareTicker && marketSourceInfo.interval === compareInterval
    ? marketSourceInfo.bars : empty
  const indices = useMemo(() => new Map(bars.map((bar, i) => [bar.time, i])), [bars])
  const lastBar = bars.at(-1)
  const prevBar = bars.at(-2)
  const changePct = lastBar && prevBar?.close ? ((lastBar.close - prevBar.close) / prevBar.close) * 100 : null

  useEffect(() => {
    const engine = createPaperChart(hostRef.current, () => {})
    view.current = engine
    return () => { view.current = null; engine.destroy() }
  }, [])
  useEffect(() => {
    view.current.applyAppearance({ theme, ticker: compareTicker, interval: compareInterval, tool: 'cross', preferences, reduceMotion })
  }, [theme, compareTicker, compareInterval, preferences, reduceMotion])
  const { openView } = preferences
  const context = [compareTicker, compareInterval, marketSourceInfo?.period].join(':')
  useEffect(() => {
    view.current.sync({ bars, count: bars.length, indices, context, openView, theme, replay: false,
      active: empty, strategyMarkers: empty })
  }, [bars, indices, context, openView, theme])

  return (
    <section className="pt-compare-pane" aria-label={`Biểu đồ đối chiếu ${compareTicker}`}>
      <header className="pt-compare-head">
        <select aria-label="Mã đối chiếu" value={compareTicker} onChange={(e) => setCompareTicker(e.target.value)}>
          {symbols.map((sym) => <option key={sym} value={sym}>{sym}</option>)}
        </select>
        <div className="pt-interval-pills" role="group" aria-label="Khung nến đối chiếu">
          {COMPARE_INTERVALS.map(([val, label]) => (
            <button key={val} type="button" aria-pressed={compareInterval === val} onClick={() => setCompareInterval(val)}>{label}</button>
          ))}
        </div>
        {lastBar && (
          <span className="pt-compare-quote">
            <strong>{formatVnd(lastBar.close)}</strong>
            {changePct != null && (
              <em className={changePct >= 0 ? 'profit-text' : 'loss-text'}>
                {changePct >= 0 ? '+' : ''}{changePct.toFixed(2)}%
              </em>
            )}
          </span>
        )}
        <span className="pt-toolbar-gap" />
        <button type="button" className="pt-tool" aria-label="Đóng khung đối chiếu" onClick={onClose}>
          <X size={14} aria-hidden="true" />
        </button>
      </header>
      <div className="pt-compare-canvas-wrap">
        <div className="pt-compare-canvas" ref={hostRef} />
        {!bars.length && (
          <p className="pt-chart-state" role={error ? 'alert' : 'status'}>
            {error || (isRunning ? `Đang tải ${compareTicker}…` : 'Chưa có dữ liệu đối chiếu.')}
          </p>
        )}
      </div>
    </section>
  )
}
