import {
  CandlestickSeries, ColorType, CrosshairMode, LineSeries, createChart, createSeriesMarkers, createTextWatermark,
} from 'lightweight-charts'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'
import { createDrawingLayer } from '../../utils/paperDrawings'
import { addStudy } from '../../utils/paperStudies'
import { createChartNavigator } from './chartViewport'

function rightOf(range, head) {
  return head >= Math.floor(range.from) && head <= Math.ceil(range.to)
}

function restoreViewport(scale, range, old, current, seek) {
  if (!range || !old.count || !current.count) return
  const head = current.count - 1, oldHead = old.count - 1
  let shift = 0
  if (rightOf(range, oldHead)) shift = head - oldHead
  else if (seek && !rightOf(range, head)) shift = head + 3 - range.to
  else if (old.bars !== current.bars) {
    // Keep the same candle under the pointer when a refresh backfills older dates.
    const anchor = Math.max(0, Math.min(oldHead, Math.round((range.from + range.to) / 2)))
    const index = current.indices.get(old.bars[anchor].time)
    if (index !== undefined && index < current.count) shift = index - anchor
  }
  scale.setVisibleLogicalRange({ from: range.from + shift, to: range.to + shift })
}

export function createPaperChart(host, onHover) {
  const css = getComputedStyle(host)
  const token = name => css.getPropertyValue(name).trim()
  const chart = createChart(host, {
    autoSize: true, localization: { locale: 'vi-VN' },
    layout: { fontSize: 11 },
    rightPriceScale: { scaleMargins: { top: 0.18, bottom: 0.08 } },
    timeScale: { minBarSpacing: 0.1, rightOffset: 3, secondsVisible: false, lockVisibleTimeRangeOnResize: true },
  })
  const priceFormat = { type: 'custom', minMove: 1, formatter: formatVnd }
  const candle = chart.addSeries(CandlestickSeries, { borderVisible: false, priceFormat })
  const close = chart.addSeries(LineSeries, { visible: false, lineWidth: 2, priceFormat })
  let priceSeries = candle
  const colors = {}
  const layer = createDrawingLayer(chart, () => priceSeries, colors)
  const pane = chart.panes()[0]
  pane.attachPrimitive(layer)
  const watermark = createTextWatermark(pane, { lines: [] })
  let visibleCount = 0
  const navigator = createChartNavigator(chart, host, () => visibleCount)
  const scale = chart.timeScale()
  let hoverTime = null
  const hover = e => {
    const time = e.seriesData.get(priceSeries)?.time ?? null
    if (time !== hoverTime) {
      hoverTime = time
      onHover(time)
    }
  }
  chart.subscribeCrosshairMove(hover)
  let markers = createSeriesMarkers(priceSeries, [])
  let markerInputs
  const studies = new Map()
  let overlay, overlayFactory, last

  function applyAppearance({ theme, ticker, interval, tool, preferences, reduceMotion }) {
    const up = token('--pt-up'), down = token('--pt-down')
    const gridLine = { color: token('--pt-grid'), visible: preferences.grid }
    chart.applyOptions({
      layout: { background: { type: ColorType.Solid, color: token('--pt-chart') }, textColor: token('--pt-muted') },
      rightPriceScale: { borderColor: token('--pt-rule') },
      timeScale: { borderColor: token('--pt-rule'), timeVisible: interval === '1h' },
      grid: { vertLines: gridLine, horzLines: gridLine },
      kineticScroll: { mouse: preferences.momentum && !reduceMotion, touch: preferences.momentum && !reduceMotion },
      crosshair: { mode: tool === 'pointer' ? CrosshairMode.Hidden : preferences.crosshair === 'magnet' ? CrosshairMode.Magnet : CrosshairMode.Normal },
    })
    const line = preferences.style === 'line'
    const nextSeries = line ? close : candle
    if (priceSeries !== nextSeries) {
      markers.detach()
      markers = createSeriesMarkers(nextSeries, [])
      markerInputs = null
      priceSeries = nextSeries
    }
    candle.applyOptions({ visible: !line, upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, wickVisible: preferences.wicks })
    close.applyOptions({ visible: line, color: up })
    watermark.applyOptions({ visible: preferences.watermark, lines: [{ text: ticker, color: token('--pt-watermark'), fontSize: 62, fontStyle: 'bold' }] })
    Object.assign(colors, { default: theme === 'light' ? '#326fbb' : '#77a9ff', fib: theme === 'light' ? '#955e0d' : '#e9b558', up, down })
    navigator.setSmoothWheel(preferences.smoothZoom && !reduceMotion)
  }

  function sync(current) {
    const { bars, count, context, openView, replay, active, addOverlay, theme, strategyMarkers } = current
    visibleCount = count
    const fresh = !last || context !== last.context || (!last.count && count > 0)
    const dataChanged = fresh || last.bars !== bars || last.count !== count
    const range = dataChanged && !fresh ? scale.getVisibleLogicalRange() : null
    const seek = !fresh && (replay !== last.replay || (replay && Math.abs(count - last.count) > 1))
    if (fresh || seek) navigator.cancel()
    if (dataChanged) {
      const step = !fresh && bars === last.bars && count === last.count + 1
      if (step) {
        const b = bars[count - 1]
        // LWC's update normalizes string dates in-place. Keep the feed immutable.
        candle.update({ ...b })
        close.update({ time: b.time, value: b.close })
      } else {
        const visible = bars.slice(0, count)
        candle.setData(visible)
        close.setData(visible.map(b => ({ time: b.time, value: b.close })))
      }
    }
    if (overlayFactory !== addOverlay) {
      overlay?.remove()
      overlayFactory = addOverlay
      overlay = addOverlay?.(chart, token)
    }
    overlay?.sync(bars, count, theme)
    for (const [id, study] of studies) {
      if (!active.includes(id)) { study.remove(); studies.delete(id) }
    }
    for (const id of active) {
      if (!studies.has(id)) studies.set(id, addStudy(chart, id, token))
      studies.get(id).sync(bars, count, theme)
    }
    const first = count ? bars[0].time : null, end = count ? bars[count - 1].time : null
    if (!markerInputs || markerInputs.markers !== strategyMarkers || markerInputs.first !== first || markerInputs.end !== end) {
      markers.setMarkers(count ? strategyMarkers.filter(m => m.time >= first && m.time <= end) : [])
      markerInputs = { markers: strategyMarkers, first, end }
    }
    if (count && (fresh || last.openView !== openView)) {
      if (openView === 'all') navigator.fit(false)
      else navigator.recent(false)
    } else if (range) {
      restoreViewport(scale, range, last, current, seek)
    }
    last = current
  }

  return { chart, candle, close, layer, navigator, applyAppearance, sync,
    destroy() {
      navigator.destroy()
      chart.unsubscribeCrosshairMove(hover)
      markers.detach()
      watermark.detach()
      pane.detachPrimitive(layer)
      chart.remove()
    },
  }
}
