import { useEffect, useMemo, useRef, useState } from 'react'
import { createChart, CandlestickSeries, ColorType, CrosshairMode, createTextWatermark } from 'lightweight-charts'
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

export default function SimLabCompareChart({ primaryTicker, primaryInterval, period, onClose }) {
  const { theme } = useTheme()
  const [compareTicker, setCompareTicker] = useState(primaryTicker || 'VNINDEX')
  const [compareInterval, setCompareInterval] = useState(primaryInterval === '1d' ? '1h' : '1d')
  const hostRef = useRef(null)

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

  const bars = useMemo(() => marketSourceInfo?.bars || [], [marketSourceInfo?.bars])
  const lastBar = bars.at(-1)
  const prevBar = bars.at(-2)
  const changePct = lastBar && prevBar?.close ? ((lastBar.close - prevBar.close) / prevBar.close) * 100 : null

  useEffect(() => {
    if (!hostRef.current || !bars.length) return undefined
    const style = getComputedStyle(hostRef.current)
    const token = (name) => style.getPropertyValue(name).trim()
    const chart = createChart(hostRef.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: token('--pt-chart') }, textColor: token('--pt-muted'), fontSize: 11 },
      grid: { vertLines: { color: token('--pt-grid') }, horzLines: { color: token('--pt-grid') } },
      rightPriceScale: { borderColor: token('--pt-rule'), scaleMargins: { top: 0.14, bottom: 0.08 } },
      timeScale: { borderColor: token('--pt-rule'), minBarSpacing: 0.1, rightOffset: 2, timeVisible: compareInterval === '1h', secondsVisible: false },
      localization: { locale: 'vi-VN' },
      crosshair: { mode: CrosshairMode.Normal },
    })
    const up = token('--pt-up')
    const down = token('--pt-down')
    const candle = chart.addSeries(CandlestickSeries, {
      upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false,
      priceFormat: { type: 'custom', minMove: 1, formatter: formatVnd },
    })
    candle.setData(bars)
    const pane = chart.panes()[0]
    const watermark = createTextWatermark(pane, {
      lines: [{ text: `${compareTicker} · ${compareInterval.toUpperCase()}`, color: token('--pt-watermark'), fontSize: 42, fontStyle: 'bold' }],
    })
    chart.timeScale().fitContent()
    return () => { watermark.detach(); chart.remove() }
  }, [bars, compareTicker, compareInterval, theme])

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
