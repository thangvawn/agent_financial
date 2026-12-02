import { useCallback, useMemo, useState } from 'react'
import { HistogramSeries, LineSeries } from 'lightweight-charts'
import PaperPriceChart from './PaperPriceChart'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'

const colors = {
  cyan: '#24a6ba',
  amber: '#cc9137',
  purple: '#aa77bb',
  teal: '#16a895',
  blue: '#4e92d4',
  lime: '#50b272',
}
const empty = []
const showDate = (time) => (typeof time === 'number' ? new Date(time * 1000).toLocaleString('vi-VN') : time)

export default function SimLabMultiChart({ accountId, ticker, interval, feed, result, focusTrade, error }) {
  const [studies, setStudies] = useState([])
  const plots = result?.plots || empty
  const focused = result?.trades?.find(
    (t) =>
      focusTrade &&
      t.id === focusTrade.id &&
      t.entryDate === focusTrade.entryDate &&
      t.exitDate === focusTrade.exitDate,
  )
  const markers = useMemo(() => {
    const list = result?.markers.map((marker) => ({ ...marker, text: '' })) ?? []
    if (focused?.entrySignal)
      list.push({
        time: focused.entrySignal,
        position: 'belowBar',
        shape: 'circle',
        color: '#ddad55',
        text: 'Tín hiệu',
      })
    if (focused?.exitSignal)
      list.push({
        time: focused.exitSignal,
        position: 'aboveBar',
        shape: 'circle',
        color: '#ddad55',
        text: 'Báo thoát',
      })
    return list.sort((a, b) => (a.time > b.time ? 1 : a.time < b.time ? -1 : 0))
  }, [result, focused])
  const addOverlay = useCallback(
    (chart, bars, token) => {
      const extra = new Map(),
        series = []
      chart.panes()[0].setStretchFactor(5)
      for (const plot of plots) {
        if (plot.pane !== 'main' && !extra.has(plot.pane)) {
          const pane = chart.addPane(true)
          pane.setStretchFactor(1)
          extra.set(plot.pane, pane)
        }
        const line = chart.addSeries(
          plot.kind === 'hist' ? HistogramSeries : LineSeries,
          {
            title: plot.title,
            color: colors[plot.color] || token('--pt-average'),
            lineWidth: 1,
            lastValueVisible: false,
            priceLineVisible: false,
            priceFormat: { type: 'custom', minMove: 1, formatter: formatVnd },
          },
          extra.get(plot.pane)?.paneIndex() ?? 0,
        )
        line.setData(plot.values)
        series.push(line)
      }
      return () => {
        series.forEach((s) => chart.removeSeries(s))
        for (const pane of [...extra.values()].reverse()) chart.removePane(pane.paneIndex())
      }
    },
    [plots],
  )

  return (
    <PaperPriceChart
      key={JSON.stringify([accountId, ticker, interval])}
      accountId={accountId}
      ticker={ticker}
      interval={interval}
      feed={feed}
      chartError={error}
      active={studies}
      toggleStudy={(id) =>
        setStudies((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]))
      }
      strategyMarkers={markers}
      addOverlay={plots.length ? addOverlay : undefined}
      focusTrade={focused && focusTrade}
    >
      {result && (
        <div className="studio-line-key">
          {plots.map((p) => (
            <small key={p.pane + p.title} style={{ color: colors[p.color] }}>
              {p.title}
            </small>
          ))}
          <small>▲ Mua · ▼ Thoát</small>
          <small>{feed?.count} nến</small>
        </div>
      )}
      {focused && (
        <small>
          {focused.id} · Tín hiệu {showDate(focused.entrySignal)} · Khớp {showDate(focused.entryDate)} ·{' '}
          {formatVnd(focused.entryPrice)} ₫
        </small>
      )}
    </PaperPriceChart>
  )
}
