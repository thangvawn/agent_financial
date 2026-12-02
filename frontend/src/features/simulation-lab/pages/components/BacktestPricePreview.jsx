import { useEffect, useMemo, useRef, useState } from 'react'
import { AreaSeries, ColorType, createChart } from 'lightweight-charts'
import { useTheme } from '../../../../shared/theme/appTheme'
import { loadQuantaMarketBars } from '../../services/quantaMarketDataService'
import { pct, periodDate, vnd } from '../../utils/backtestReport'

// Preview the underlying instrument over the requested dates, before strategy execution.
export default function BacktestPricePreview({ symbol, start, end, feed }) {
  const shared = feed?.ticker === symbol && feed.interval === '1d' && feed.period === 'max' ? feed : null
  const [loaded, setLoaded] = useState(null)
  useEffect(() => {
    if (shared) return undefined
    let active = true
    loadQuantaMarketBars(symbol, 'max', '1d').then(
      data => { if (active) setLoaded({ symbol, data }) },
      () => { if (active) setLoaded({ symbol, data: null }) },
    )
    return () => { active = false }
  }, [shared, symbol])
  const response = loaded?.symbol === symbol ? loaded : null
  const data = shared || response?.data
  const bars = useMemo(() => data?.isReal && data.source !== 'offline'
    ? data.bars.filter(b => b.time >= start && b.time <= end) : [], [data, start, end])
  const host = useRef(null)
  const { theme } = useTheme()
  const last = bars.at(-1)
  const change = last ? (last.close / bars[0].close - 1) * 100 : null
  useEffect(() => {
    if (!host.current || bars.length < 2) return undefined
    const css = getComputedStyle(host.current)
    const color = key => css.getPropertyValue('--pt-' + key).trim()
    const chart = createChart(host.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: color('chart') }, textColor: color('muted'), attributionLogo: false, fontSize: 10 },
      grid: { vertLines: { visible: false }, horzLines: { color: color('grid') } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: .15, bottom: .1 } },
      timeScale: { visible: false, minBarSpacing: .01 },
      handleScale: false, handleScroll: false, localization: { locale: 'vi-VN' },
    })
    const line = chart.addSeries(AreaSeries, {
      lineWidth: 2, lineColor: color('up'), topColor: '#13ad9138', bottomColor: 'transparent',
      priceLineVisible: false, lastValueVisible: false,
      priceFormat: { type: 'custom', minMove: 1, formatter: value => Math.round(value).toLocaleString('vi-VN') },
    })
    line.setData(bars.map(b => ({ time: b.time, value: b.close })))
    chart.timeScale().fitContent()
    return () => chart.remove()
  }, [bars, theme])

  const state = !data && !response ? 'Đang tải lịch sử giá…' : !data?.isReal || data.source === 'offline'
    ? 'Chưa có nguồn giá để xem trước.' : 'Chưa đủ hai nến trong khoảng đã chọn.'
  return <figure className="bt-market-preview" aria-label={'Lịch sử giá ' + symbol}>
    <figcaption><span>Giá đóng cửa · {symbol}</span>{last && <span>{periodDate(last.time)}</span>}</figcaption>
    {last && <div className="bt-price"><strong>{vnd(last.close)}</strong>
      {bars.length > 1 && <span className={change < 0 ? 'negative' : 'positive'} title="Thay đổi giá trong khoảng đã chọn">{pct(change, true)}</span>}
    </div>}
    {bars.length > 1 ? <>
      <div className="bt-price-chart" ref={host} />
      <div className="bt-price-range"><span>{periodDate(bars[0].time)}</span><span>{bars.length} nến · {data.source}</span></div>
    </> : <div className="bt-chart-status" role="status">{state}</div>}
  </figure>
}
