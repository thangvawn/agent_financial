import { useCallback } from 'react'
import { HistogramSeries, LineSeries } from 'lightweight-charts'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'

export const strategyPlotColors = {
  cyan: '#24a6ba',
  amber: '#cc9137',
  purple: '#aa77bb',
  teal: '#16a895',
  blue: '#4e92d4',
  lime: '#50b272',
}

// Strategy samples are emitted in feed order, but a sparse plot can skip bars.
function bound(values, time, inclusive) {
  let low = 0, high = values.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (values[mid].time < time || (inclusive && values[mid].time === time)) low = mid + 1
    else high = mid
  }
  return low
}

export function useStrategyPlotOverlay(plots) {
  return useCallback((chart, token) => {
    const extra = new Map()
    chart.panes()[0].setStretchFactor(5)
    const entries = plots.map(plot => {
      if (plot.pane !== 'main' && !extra.has(plot.pane)) {
        const pane = chart.addPane(true)
        pane.setStretchFactor(1)
        extra.set(plot.pane, pane)
      }
      const series = chart.addSeries(plot.kind === 'hist' ? HistogramSeries : LineSeries, {
        title: plot.title, color: strategyPlotColors[plot.color] || token('--pt-average'),
        lineWidth: 1, lastValueVisible: false, priceLineVisible: false,
        priceFormat: { type: 'custom', minMove: 1, formatter: formatVnd },
      }, extra.get(plot.pane)?.paneIndex() ?? 0)
      return { plot, series, first: 0, end: 0 }
    })
    let previousTheme
    return {
      sync(bars, count, theme) {
        for (const entry of entries) {
          const { plot, series } = entry
          if (theme !== previousTheme && !strategyPlotColors[plot.color]) {
            series.applyOptions({ color: token('--pt-average') })
          }
          const first = count ? bound(plot.values, bars[0].time, false) : 0
          const end = count ? bound(plot.values, bars[count - 1].time, true) : 0
          if (entry.first === first && entry.end === end) continue
          if (entry.first === first && entry.end + 1 === end) series.update({ ...plot.values[end - 1] })
          else series.setData(plot.values.slice(first, end).map(point => ({ ...point })))
          entry.first = first
          entry.end = end
        }
        previousTheme = theme
      },
      remove() {
        for (const { series } of entries) chart.removeSeries(series)
        for (const pane of [...extra.values()].reverse()) chart.removePane(pane.paneIndex())
      },
    }
  }, [plots])
}
