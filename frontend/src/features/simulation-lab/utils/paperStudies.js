import { HistogramSeries, LineSeries } from 'lightweight-charts'
import { ema, sma, indicator, rsi } from './quantaIndicators'

export const studies = [
  {id:'sma',label:'SMA 20', detail:'Trung bình động đơn giản'},
  {id:'ema',label:'EMA 21', detail:'Trung bình động hàm mũ'},
  {id:'bb',label:'Bollinger (20, 2)', detail:'Dải biến động quanh SMA 20'},
  {id:'volume',label:'Khối lượng', detail:'Số cổ phiếu mỗi nến'},
  {id:'rsi',label:'RSI 14', detail:'Sức mạnh tương đối'},
  {id:'macd',label:'MACD (12, 26, 9)', detail:'MACD, tín hiệu và histogram'},
]

function studyPlots(id, bars, token) {
  const up = token('--pt-vol-up'), down = token('--pt-vol-down')
  if (id === 'volume') return [{
    title: 'KL', type: HistogramSeries, color: token('--pt-up'),
    values: bars.map(b => b.volume), colors: bars.map(b => b.close >= b.open ? up : down),
  }]
  const closes = bars.map(b => b.close)
  if (id === 'sma') return [{ title: 'SMA 20', color: '#529de3', values: sma(closes, 20) }]
  if (id === 'ema') return [{ title: 'EMA 21', color: token('--pt-average'), values: ema(closes, 21) }]
  if (id === 'rsi') return [{ title: 'RSI 14', color: '#ac82d6', values: rsi(closes, 14) }]
  if (id === 'bb') {
    const bands = indicator('bbands', [closes, [20], [2]])
    return ['upper', 'middle', 'lower'].map(key => ({
      title: key === 'middle' ? 'BB 20' : '', color: key === 'middle' ? '#a693de' : '#8d78c5',
      values: bands.map(b => b[key]),
    }))
  }
  const fast = ema(closes, 12), slow = ema(closes, 26)
  const macd = fast.map((value, i) => value - slow[i]), signal = ema(macd, 9)
  const hist = macd.map((value, i) => value - signal[i])
  return [
    { title: '', type: HistogramSeries, color: token('--pt-up'), values: hist, colors: hist.map(v => v >= 0 ? up : down) },
    { title: 'MACD', color: '#579deb', values: macd },
    { title: 'Tín hiệu', color: token('--pt-average'), values: signal },
  ]
}

export function addStudy(chart, id, token) {
  const lower = ['rsi', 'macd', 'volume'].includes(id) ? chart.addPane(true) : null
  if (lower) {
    chart.panes()[0].setStretchFactor(5)
    lower.setStretchFactor(1.35)
  }
  const series = [], levels = []
  let previousBars, previousTheme, previousCount = 0, plots
  function sync(bars, count, theme) {
    // All built-in studies are causal. Cache their values once per feed, and
    // publish only samples at or before the cursor to the chart's time scale.
    const refresh = previousBars !== bars || previousTheme !== theme
    if (!refresh && previousCount === count) return
    if (refresh) plots = studyPlots(id, bars, token)
    plots.forEach(({ title, color, type = LineSeries, values, colors }, index) => {
      if (!series[index]) {
        series[index] = chart.addSeries(type, {
          title, color, lineWidth: 1, priceLineVisible: false, crosshairMarkerVisible: false,
          priceFormat: id === 'volume' ? { type: 'volume' } : {
            type: 'custom', minMove: lower ? .01 : 1,
            formatter: n => n.toLocaleString('vi-VN', { maximumFractionDigits: lower ? 2 : 0 }),
          },
        }, lower?.paneIndex() ?? 0)
        if (id === 'rsi') {
          for (const price of [30, 70]) levels.push(series[index].createPriceLine({
            price, color: token('--pt-muted'), lineStyle: 2, lineWidth: 1, axisLabelVisible: false,
          }))
        }
      } else if (previousTheme !== theme) {
        series[index].applyOptions({ color })
        for (const level of levels) level.applyOptions({ color: token('--pt-muted') })
      }
      const point = (i) => Number.isFinite(values[i])
        ? { time: bars[i].time, value: values[i], ...(colors && { color: colors[i] }) }
        : { time: bars[i].time }
      if (!refresh && count === previousCount + 1) series[index].update(point(count - 1))
      else series[index].setData(Array.from({ length: count }, (_, i) => point(i)))
    })
    previousBars = bars
    previousTheme = theme
    previousCount = count
  }
  return { sync, remove() {
    for (const item of series) chart.removeSeries(item)
    if (lower) chart.removePane(lower.paneIndex())
  } }
}
