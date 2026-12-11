import { createElement, useEffect, useMemo, useRef, useState } from 'react'
import { Crosshair, Minus, MousePointer2, Plus, ScanLine, X } from 'lucide-react'
import { accountStorageKey } from '../../../../shared/auth/accountContext'
import { useTheme } from '../../../../shared/theme/appTheme'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'
import { drawingTools } from '../../utils/paperDrawings'
import { studies } from '../../utils/paperStudies'
import { toolIcons } from '../../utils/paperToolIcons'
import PaperChartControls from './PaperChartControls'
import PaperReplayBar from './PaperReplayBar'
import { usePaperDrawing } from './usePaperDrawing'
import { useChartPreferences } from './useChartPreferences'
import { createPaperChart } from './paperChartEngine'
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
  const { preferences, updatePreferences, resetPreferences, reduceMotion } = useChartPreferences(accountId)
  const line = preferences.style === 'line'
  const [hoverTime, setHoverTime] = useState(null)
  const internalReplay = useState({ key: '', count: null, playing: false, speed: 1 })
  const rawBars = feed?.bars ?? empty
  const [replay,setReplay] = replayControl || internalReplay
  const context = [ticker, interval, feed?.period].join(':')
  const seriesKey = replayKey || context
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

  const count = hasReplay ? Math.max(0, Math.min(rawBars.length, replayCount)) : rawBars.length
  const indices = useMemo(() => new Map(rawBars.map((b, i) => [b.time, i])), [rawBars])
  const latest = rawBars[count - 1]
  const drawing = usePaperDrawing(accountStorageKey(accountId, 'paper-drawings.v1.' + ticker + '.' + interval), onPickLimit)
  const { tool, shapes, start } = drawing

  useEffect(() => {
    const view = createPaperChart(host.current, setHoverTime)
    api.current = view
    return () => { api.current = null; view.destroy() }
  }, [])

  useEffect(() => {
    api.current.applyAppearance({ theme, ticker, interval, tool, preferences, reduceMotion })
  }, [theme, ticker, interval, tool, preferences, reduceMotion])

  const { openView } = preferences
  useEffect(() => {
    api.current.sync({ bars: rawBars, count, indices, context, openView, replay: hasReplay, active, addOverlay, theme, strategyMarkers })
  }, [rawBars, count, indices, context, openView, hasReplay, active, addOverlay, theme, strategyMarkers, line])

  useEffect(() => {
    const { layer } = api.current
    layer.setDrawings(shapes)
    layer.setDraft(start && tool !== 'text' ? { kind: tool, start } : null)
  }, [shapes, start, tool])

  useEffect(() => {
    const view = api.current; if (!view) return
    const series = line ? view.close : view.candle
    const levels = new Map()
    for (const o of pending || []) if (o.symbol === ticker) levels.set(o.side + o.limit_price, [o.limit_price, o.side === 'BUY' ? 'LO mua' : 'LO bán', o.side === 'BUY' ? '#26a69a' : '#ef5350'])
    const lines = [...levels.values(), [basis, 'Giá vốn', '#429bb6'], [draftLimit, 'LO dự kiến', '#d9a14a']]
      .filter(([v]) => Number.isFinite(v) && v > 0).map(([price, title, color]) => series.createPriceLine({ price, title, color, lineWidth: 1, lineStyle: 2 }))
    return () => { if (view === api.current) lines.forEach((l) => series.removePriceLine(l)) }
  }, [ticker, line, basis, draftLimit, pending])

  const focusStart = indices.get(focusTrade?.entrySignal || focusTrade?.entryDate)
  const focusEnd = indices.get(focusTrade?.exitDate)
  const canFocus = focusStart != null && focusEnd >= focusStart && focusEnd < count
  useEffect(() => {
    if (!canFocus) return
    const { navigator, chart } = api.current
    navigator.cancel()
    chart.timeScale().setVisibleLogicalRange({ from: focusStart - 4, to: focusEnd + 4 })
  }, [focusTrade, canFocus, focusStart, focusEnd])

  function pointAt(event) {
    const view = api.current; if (!view) return null
    const bounds = host.current.getBoundingClientRect()
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top
    const pane = view.chart.paneSize(0)
    if (x < 0 || x >= pane.width || y < 0 || y >= pane.height) return null
    const index = indices.get(view.chart.timeScale().coordinateToTime(x))
    const bar = index < count ? rawBars[index] : null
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
  const animate = preferences.smoothZoom && !reduceMotion
  const zoom = factor => api.current?.navigator.zoom(factor, animate)
  const toggleReplay = () => {
    if (replayCount != null) { setReplay((r) => ({ ...r, key: '', count: null, playing: false })); return }
    if (rawBars.length > 25) setReplay((r) => ({ ...r, key: seriesKey, count: Math.max(20, Math.round(rawBars.length * 0.7)), playing: false }))
  }

  const hoverIndex = indices.get(hoverTime)
  const bar = hoverIndex < count ? rawBars[hoverIndex] : latest
  return (
    <>
      <PaperChartControls {...drawing} canPickLimit={Boolean(onPickLimit)} active={active} toggle={toggleStudy} line={line} toggleLine={() => updatePreferences({ style: line ? 'candles' : 'line' })}
        preferences={preferences} updatePreferences={updatePreferences} resetPreferences={resetPreferences}
        fit={() => api.current?.navigator.fit(animate)} replayActive={replayCount != null} onToggleReplay={onTrade && rawBars.length > 25 ? toggleReplay : null}
        replayBarSlot={replayCount != null && (
          <PaperReplayBar totalBars={rawBars.length} replayIndex={replayCount} isPlaying={replayPlaying} speed={replaySpeed} bar={latest}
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
          {!count && <div className="pt-chart-state" role="status">{chartError || 'Đang tải nến…'}</div>}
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
