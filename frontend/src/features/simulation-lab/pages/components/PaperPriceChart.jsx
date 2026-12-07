import { createElement, useEffect, useMemo, useRef, useState } from 'react'
import { createChart, CandlestickSeries, LineSeries, ColorType, CrosshairMode, createSeriesMarkers, createTextWatermark } from 'lightweight-charts'
import { Crosshair, Minus, MousePointer2, Plus, ScanLine, X } from 'lucide-react'
import { accountStorageKey } from '../../../../shared/auth/accountContext'
import { useTheme } from '../../../../shared/theme/appTheme'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'
import { createDrawingLayer, drawingTools } from '../../utils/paperDrawings'
import { addStudy, studies } from '../../utils/paperStudies'
import { toolIcons } from '../../utils/paperToolIcons'
import PaperChartControls from './PaperChartControls'
import PaperReplayBar from './PaperReplayBar'
import { usePaperDrawing } from './usePaperDrawing'
import '../styles/paper-chart-tools.css'

const intervalNames = { '1h': '1H', '1d': '1D', '1wk': '1W' }
const empty = []
export function ChartTool({ icon: Icon, label, pressed, onClick, disabled }) {
  return <button type="button" className="pt-tool" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick} disabled={disabled}>{createElement(Icon, { size: 17, strokeWidth: 1.65 })}</button>
}

export default function PaperPriceChart({
  feed, ticker, interval, basis, pending, draftLimit, onPickLimit, onTrade,
  chartError, quote, accountId, active, toggleStudy, strategyMarkers = empty, addOverlay, children, focusTrade, replayControl, replayKey,
}) {
  const host = useRef(null)
  const api = useRef(null)
  const press = useRef(null)
  const { theme } = useTheme()
  const [line, setLine] = useState(false)
  const [hover, setHover] = useState(null)
  const internalReplay = useState({ key: '', count: null, playing: false, speed: 1 })
  const rawBars = feed?.bars ?? empty
  const [replay,setReplay] = replayControl || internalReplay
  const seriesKey = replayKey || `${ticker}:${interval}:${rawBars.length}`
  const replayCount = replay.key === seriesKey ? replay.count : null
  const replayPlaying = replay.key === seriesKey && replay.playing
  const replaySpeed = replay.speed

  const hasReplay = replayCount != null
  useEffect(() => {
    if (!replayPlaying || !hasReplay) return undefined
    const timer = window.setInterval(() => {
      setReplay((prev) => (prev.key !== seriesKey || prev.count == null || prev.count >= rawBars.length
        ? { ...prev, playing: false }
        : { ...prev, count: Math.min(rawBars.length, prev.count + 1) }))
    }, Math.round(700 / replaySpeed))
    return () => window.clearInterval(timer)
  }, [replayPlaying, hasReplay, replaySpeed, rawBars.length, seriesKey, setReplay])

  const bars = useMemo(() => (replayCount ? rawBars.slice(0, replayCount) : rawBars), [rawBars, replayCount])
  const drawing = usePaperDrawing(accountStorageKey(accountId, 'paper-drawings.v1.' + ticker + '.' + interval), onPickLimit)
  const { tool, shapes, start } = drawing

  useEffect(() => {
    if (!host.current || !bars.length) return undefined
    const style = getComputedStyle(host.current)
    const token = (name) => style.getPropertyValue(name).trim()
    const chart = createChart(host.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: token('--pt-chart') }, textColor: token('--pt-muted'), fontSize: 11 },
      grid: { vertLines: { color: token('--pt-grid') }, horzLines: { color: token('--pt-grid') } },
      rightPriceScale: { borderColor: token('--pt-rule'), scaleMargins: { top: 0.18, bottom: 0.08 } },
      timeScale: { borderColor: token('--pt-rule'), minBarSpacing: 0.1, rightOffset: 3, timeVisible: interval === '1h', secondsVisible: false },
      localization: { locale: 'vi-VN' }, crosshair: { mode: CrosshairMode.Normal },
    })
    const up = token('--pt-up'), down = token('--pt-down')
    const priceFormat = { type: 'custom', minMove: 1, formatter: formatVnd }
    const candle = chart.addSeries(CandlestickSeries, { upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false, priceFormat })
    candle.setData(bars)
    const close = chart.addSeries(LineSeries, { visible: false, color: up, lineWidth: 2, priceFormat })
    close.setData(bars.map((b) => ({ time: b.time, value: b.close })))
    const priceSeries = () => (candle.options().visible ? candle : close)
    const layer = createDrawingLayer(chart, priceSeries, { default: theme === 'light' ? '#326fbb' : '#77a9ff', up, down, fib: theme === 'light' ? '#955e0d' : '#e9b558' })
    const pane = chart.panes()[0]
    pane.attachPrimitive(layer)
    const watermark = createTextWatermark(pane, { lines: [{ text: ticker, color: token('--pt-watermark'), fontSize: 62, fontStyle: 'bold' }] })
    chart.subscribeCrosshairMove((e) => setHover(e.logical == null ? null : bars[Math.round(e.logical)] || null))
    chart.timeScale().fitContent()
    api.current = { chart, candle, close, layer, token, studies: new Map() }
    return () => { api.current = null; watermark.detach(); pane.detachPrimitive(layer); chart.remove() }
  }, [bars, ticker, interval, theme])

  useEffect(() => {
    const view = api.current
    if (!view || !addOverlay) return undefined
    const remove = addOverlay(view.chart, bars, view.token)
    return () => { if (view === api.current) remove() }
  }, [bars, ticker, interval, theme, addOverlay])

  useEffect(() => {
    const view = api.current
    if (!view || !bars.length) return undefined
    const lastBarTime = bars[bars.length - 1]?.time
    const visibleMarkers = (strategyMarkers || []).filter((m) => !replayCount || m.time <= lastBarTime)
    if (!visibleMarkers.length) return undefined
    const plugin = createSeriesMarkers(line ? view.close : view.candle, visibleMarkers)
    return () => { if (view === api.current) plugin.detach() }
  }, [bars, ticker, interval, theme, line, strategyMarkers, replayCount])

  useEffect(() => {
    const view = api.current; if (!view) return
    view.candle.applyOptions({ visible: !line }); view.close.applyOptions({ visible: line })
    view.chart.applyOptions({ crosshair: { mode: tool === 'pointer' ? CrosshairMode.Hidden : CrosshairMode.Normal } })
  }, [bars, ticker, interval, theme, line, tool])

  useEffect(() => {
    const view = api.current; if (!view) return
    view.layer.setDrawings(shapes); view.layer.setDraft(start && tool !== 'text' ? { kind: tool, start } : null)
  }, [bars, ticker, interval, theme, shapes, start, tool])

  useEffect(() => {
    const view = api.current; if (!view) return
    for (const [id, remove] of view.studies) if (!active.includes(id)) { remove(); view.studies.delete(id) }
    for (const id of active) if (!view.studies.has(id)) view.studies.set(id, addStudy(view.chart, bars, id, view.token))
  }, [bars, ticker, interval, theme, active])

  useEffect(() => {
    const view = api.current; if (!view) return
    const series = line ? view.close : view.candle
    const levels = new Map()
    for (const o of pending || []) if (o.symbol === ticker) levels.set(o.side + o.limit_price, [o.limit_price, o.side === 'BUY' ? 'LO mua' : 'LO bán', o.side === 'BUY' ? '#26a69a' : '#ef5350'])
    const lines = [...levels.values(), [basis, 'Giá vốn', '#429bb6'], [draftLimit, 'LO dự kiến', '#d9a14a']]
      .filter(([v]) => Number.isFinite(v) && v > 0).map(([price, title, color]) => series.createPriceLine({ price, title, color, lineWidth: 1, lineStyle: 2 }))
    return () => { if (view === api.current) lines.forEach((l) => series.removePriceLine(l)) }
  }, [bars, ticker, interval, theme, line, basis, draftLimit, pending])

  useEffect(() => {
    if (!focusTrade || !api.current) return
    const start = bars.findIndex(b => b.time === (focusTrade.entrySignal || focusTrade.entryDate))
    const end = bars.findIndex(b => b.time === focusTrade.exitDate)
    if (start >= 0 && end >= start) api.current.chart.timeScale().setVisibleLogicalRange({ from:start-4, to:end+4 })
  }, [bars, theme, focusTrade])

  function pointAt(event) {
    const view = api.current; if (!view) return null
    const bounds = host.current.getBoundingClientRect()
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top
    const pane = view.chart.paneSize(0)
    if (x < 0 || x >= pane.width || y < 0 || y >= pane.height) return null
    const logical = view.chart.timeScale().coordinateToLogical(x)
    const bar = logical === null ? null : bars[Math.round(logical)]
    const price = (line ? view.close : view.candle).coordinateToPrice(y)
    return bar && price > 0 ? { time: bar.time, price: Math.round(price) } : null
  }
  const beginStroke = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    const pt = pointAt(e); if (!pt) return
    e.currentTarget.setPointerCapture(e.pointerId)
    press.current = { point: pt, x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  const moveStroke = (e) => {
    if (!e.isPrimary || !drawing.pair) return
    const first = start || press.current?.point
    if (first) api.current?.layer.setDraft({ kind: tool, start: first, end: pointAt(e) })
  }
  const endStroke = (e) => {
    const initial = press.current; if (!initial || initial.id !== e.pointerId) return
    press.current = null
    const pt = pointAt(e); if (!pt) { api.current?.layer.setDraft(start ? { kind: tool, start } : null); return }
    if (drawing.pair && !start && Math.hypot(e.clientX - initial.x, e.clientY - initial.y) > 6) drawing.segment(initial.point, pt)
    else drawing.click(pt)
  }
  const zoom = (f) => { const a = api.current?.chart.timeScale(), r = a?.getVisibleLogicalRange(); if (r) a.setVisibleLogicalRange({ from: r.to - Math.max(6, (r.to - r.from) * f), to: r.to }) }
  const toggleReplay = () => {
    if (replayCount != null) { setReplay((r) => ({ ...r, key: '', count: null, playing: false })); return }
    if (rawBars.length > 25) setReplay((r) => ({ ...r, key: seriesKey, count: Math.max(20, Math.round(rawBars.length * 0.7)), playing: false }))
  }

  const bar = hover && bars.includes(hover) ? hover : bars.at(-1)
  return (
    <>
      <PaperChartControls {...drawing} canPickLimit={Boolean(onPickLimit)} active={active} toggle={toggleStudy} line={line} toggleLine={() => setLine(!line)}
        fit={() => api.current?.chart.timeScale().fitContent()} replayActive={replayCount != null} onToggleReplay={onTrade && rawBars.length > 25 ? toggleReplay : null}
        replayBarSlot={replayCount != null && (
          <PaperReplayBar totalBars={rawBars.length} replayIndex={replayCount} isPlaying={replayPlaying} speed={replaySpeed} bar={bars.at(-1)}
            onTogglePlay={() => setReplay((r) => ({ ...r, playing: !r.playing }))}
            onStep={(d) => setReplay((r) => ({ ...r, playing: false, count: Math.min(rawBars.length, Math.max(20, (r.count ?? rawBars.length) + d)) }))}
            onSeek={(v) => setReplay((r) => ({ ...r, playing: false, count: v }))}
            onSpeed={() => setReplay((r) => ({ ...r, speed: r.speed === 1 ? 2 : r.speed === 2 ? 4 : 1 }))}
            onResetCut={() => setReplay((r) => ({ ...r, playing: false, count: Math.max(20, Math.round(rawBars.length * 0.7)) }))}
            onExit={toggleReplay} />
        )} />
      <div className="pt-plot-wrap">
        <div className="pt-draw-rail" role="toolbar" aria-label="Công cụ biểu đồ">
          <ChartTool icon={MousePointer2} label="Con trỏ" pressed={tool === 'pointer'} onClick={() => drawing.choose('pointer')} />
          <ChartTool icon={Crosshair} label="Chữ thập" pressed={tool === 'cross'} onClick={() => drawing.choose('cross')} />
          <i />{drawingTools.map(({ id, label }) => <ChartTool key={id} icon={toolIcons[id]} label={label} pressed={tool === id} onClick={() => drawing.choose(id)} />)}
          <i />{onPickLimit && <ChartTool icon={ScanLine} label="Chọn giá LO trên biểu đồ" pressed={tool === 'limit'} onClick={() => drawing.choose('limit')} />}
          <ChartTool icon={Plus} label="Phóng to biểu đồ" onClick={() => zoom(0.72)} />
          <ChartTool icon={Minus} label="Thu nhỏ biểu đồ" onClick={() => zoom(1.4)} />
        </div>
        <div className="pt-canvas-region">
          <div className="pt-canvas" ref={host} aria-label={'Biểu đồ giá ' + ticker} />
          {drawing.hint && !(tool === 'text' && start) && <div className="pt-drawing-surface" aria-label="Vùng vẽ trên nến" onPointerDown={beginStroke} onPointerMove={moveStroke} onPointerUp={endStroke}
            onPointerCancel={() => { press.current = null; api.current?.layer.setDraft(start ? { kind: tool, start } : null) }} />}
          <div className="pt-legend">
            <b><span className="pt-symbol-dot" />{ticker} <small>· Việt Nam · {intervalNames[interval]}</small></b>
            {bar && <div className={'pt-ohlc ' + (bar.close >= bar.open ? 'up' : 'down')}>{[['O', bar.open], ['H', bar.high], ['L', bar.low], ['C', bar.close]].map(([k, v]) => <span key={k}>{k} <em>{formatVnd(v)}</em></span>)}</div>}
            {bar && <div className="pt-bar-date">{new Date(typeof bar.time === 'number' ? bar.time * 1000 : bar.time).toLocaleDateString('vi-VN')} · KL {formatVnd(bar.volume)} · {feed.source}</div>}
            {onTrade && <div className="pt-quick-orders"><button type="button" onClick={() => onTrade('SELL')}>Bán <b>{formatVnd(quote)}</b></button><button type="button" onClick={() => onTrade('BUY')}>Mua <b>{formatVnd(quote)}</b></button></div>}
            {children}
            {active.length > 0 && <small className="pt-study-legend">{studies.filter((s) => active.includes(s.id)).map((s) => s.label).join(' · ')}</small>}
          </div>
          {!bars.length && <div className="pt-chart-state" role="status">{chartError || 'Đang tải nến…'}</div>}
          {tool === 'text' && start ? <form className="pt-note-editor" onSubmit={drawing.submitNote}>
            <input autoFocus aria-label="Nội dung ghi chú" placeholder="Ghi chú trên biểu đồ" maxLength={100} value={drawing.note} onChange={(e) => drawing.setNote(e.target.value)} />
            <button type="submit" disabled={!drawing.note.trim()}>Lưu</button><ChartTool icon={X} label="Hủy ghi chú" onClick={() => drawing.choose('cross')} />
          </form> : drawing.hint && <div className="pt-pick-hint"><span role="status">{drawing.hint}</span><ChartTool icon={X} label="Hủy vẽ" onClick={() => drawing.choose('cross')} /></div>}
          {drawing.saveFailed && <span className="pt-storage-error" role="status">Trình duyệt chưa lưu được hình vẽ.</span>}
        </div>
      </div>
    </>
  )
}
