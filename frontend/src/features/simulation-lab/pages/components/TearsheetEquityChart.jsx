import { useEffect, useRef, useState } from 'react'
import {
  AreaSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  CrosshairMode,
  LineSeries,
  LineStyle,
} from 'lightweight-charts'
import { useTheme } from '../../../../shared/theme/appTheme'
import { number, pct, periodDate, vnd } from '../../utils/backtestReport'

const inMillions = (value) => number(value / 1e6) + ' tr'
export default function TearsheetEquityChart({ equityCurve, drawdown, capital = equityCurve[0]?.equity }) {
  const host = useRef(null)
  const readout = useRef(null)
  const { theme } = useTheme()
  const [showBenchmark, setShowBenchmark] = useState(true)
  const [relative, setRelative] = useState(false)
  useEffect(() => {
    if (!host.current || equityCurve.length < 2) return undefined
    const css = getComputedStyle(host.current)
    const color = (key) => css.getPropertyValue('--pt-' + key).trim()
    const chart = createChart(host.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: color('chart') },
        textColor: color('muted'),
        fontSize: 11,
        attributionLogo: false,
        panes: { separatorColor: color('rule'), separatorHoverColor: color('muted') },
      },
      grid: { vertLines: { color: color('grid') }, horzLines: { color: color('grid') } },
      rightPriceScale: { borderColor: color('rule'), minimumWidth: 62 },
      timeScale: {
        borderColor: color('rule'),
        minBarSpacing: 0.01,
        rightOffset: 2,
        timeVisible: typeof equityCurve[0].time === 'number',
        secondsVisible: false,
      },
      localization: { locale: 'vi-VN' },
      crosshair: { mode: CrosshairMode.Normal },
    })
    const asPct = relative && capital > 0
    const convert = (v) => (asPct ? 100 * (v / capital - 1) : v)
    const priceFormat = {
      type: 'custom',
      minMove: asPct ? 0.01 : 1,
      formatter: asPct ? (v) => pct(v) : inMillions,
    }
    const equity = chart.addSeries(AreaSeries, {
      lineColor: color('up'),
      lineWidth: 2,
      topColor: theme === 'light' ? '#00816e24' : '#13ad912b',
      bottomColor: 'transparent',
      priceLineVisible: false,
      lastValueVisible: false,
      priceFormat,
    })
    equity.setData(equityCurve.map((p) => ({ time: p.time, value: convert(p.equity) })))
    const benchmark = chart.addSeries(LineSeries, {
      visible: showBenchmark,
      color: color('average'),
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
      lastValueVisible: false,
      priceFormat,
    })
    benchmark.setData(
      equityCurve
        .filter((p) => Number.isFinite(p.benchmark))
        .map((p) => ({ time: p.time, value: convert(p.benchmark) })),
    )
    if (drawdown) {
      const pane = chart.addPane()
      chart.panes()[0].setStretchFactor(2.6)
      pane.setStretchFactor(1)
      const under = chart.addSeries(
        AreaSeries,
        {
          lineWidth: 1,
          lineColor: color('down'),
          topColor: '#d6475a35',
          bottomColor: '#d6475a15',
          invertFilledArea: true,
          priceLineVisible: false,
          lastValueVisible: false,
          priceFormat: { type: 'custom', minMove: 0.01, formatter: (v) => pct(v) },
        },
        pane.paneIndex(),
      )
      under.setData(drawdown.series)
      under.createPriceLine({
        price: 0,
        color: color('muted'),
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: false,
      })
      if (drawdown.worst > 0)
        createSeriesMarkers(under, [
          { time: drawdown.trough, position: 'belowBar', shape: 'circle', color: color('down'), text: 'MDD' },
        ])
    }
    const rows = new Map(equityCurve.map((p, i) => [p.time, { ...p, depth: drawdown?.series[i]?.value }]))
    const display = (p) => {
      if (!p || !readout.current) return
      const val = (v) => (asPct ? pct(convert(v), true) : vnd(v))
      readout.current.textContent = [
        periodDate(p.time),
        'Vốn ' + val(p.equity),
        showBenchmark && Number.isFinite(p.benchmark) && 'Mua & giữ ' + val(p.benchmark),
        drawdown && 'Sụt giảm ' + pct(p.depth),
      ]
        .filter(Boolean)
        .join('  ·  ')
    }
    const last = rows.get(equityCurve.at(-1).time)
    display(last)
    chart.subscribeCrosshairMove((e) => display(rows.get(e.time) || last))
    chart.timeScale().fitContent()
    return () => chart.remove()
  }, [equityCurve, drawdown, capital, relative, theme, showBenchmark])

  if (equityCurve.length < 2) return <p className="tearsheet-empty">Cần ít nhất hai mốc vốn để vẽ biểu đồ.</p>
  return (
    <figure className="equity-figure">
      <div className="equity-figure-head">
        <div>
          <h4>Đường cong vốn</h4>
          <div className="performance-legend">
            <span className="legend-equity">Chiến lược</span>
            <button
              type="button"
              className="legend-hold"
              aria-label="Hiện đường mua và giữ"
              aria-pressed={showBenchmark}
              title="Hiện hoặc ẩn đường mua và giữ"
              onClick={() => setShowBenchmark((v) => !v)}
            >
              Mua &amp; giữ
            </button>
            {drawdown && <span className="legend-depth">Sụt giảm (%)</span>}
          </div>
        </div>
        {drawdown && (
          <div className="equity-unit" role="group" aria-label="Đơn vị đường vốn">
            <button type="button" aria-pressed={!relative} onClick={() => setRelative(false)}>
              VND
            </button>
            <button
              type="button"
              aria-label="Lợi suất phần trăm"
              aria-pressed={relative}
              onClick={() => setRelative(true)}
            >
              %
            </button>
          </div>
        )}
      </div>
      <div
        ref={host}
        className={'equity-chart-host' + (drawdown ? ' with-depth' : '')}
        role="img"
        aria-label={
          drawdown
            ? 'Đường vốn chiến lược và mua giữ, phía dưới là sụt giảm theo thời gian'
            : 'Đường vốn chiến lược và mua giữ theo thời gian'
        }
      />
      <figcaption ref={readout} className="equity-readout" />
    </figure>
  )
}
