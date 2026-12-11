import { useEffect, useRef } from 'react'
import { createChart, LineSeries, ColorType, LineStyle } from 'lightweight-charts'
import { useTheme } from '../../../../shared/theme/appTheme'
import { periodDate, pct } from '../../utils/backtestReport'

const labels = { ema: 'EMA', ema_volume: 'EMA + khối lượng', rsi: 'RSI' }
const colors = { ema: '#399bed', ema_volume: '#11a68e', rsi: '#ab74cf' }

const marketLabel = 'Mua giữ 100% vốn trước phí'
const additionalColors = Object.values(colors)
const seriesLabel = f => labels[f.family] || f.name.split(' · ')[0]
const seriesColor = (f, i) => colors[f.family] || additionalColors[i % additionalColors.length]

export default function ResearchComparisonChart({ report, capital }) {
  const host = useRef(null), readout = useRef(null)
  const { theme } = useTheme()
  useEffect(() => {
    const el = host.current
    const css = getComputedStyle(el), color = id => css.getPropertyValue('--pt-' + id).trim()
    const chart = createChart(el, {
      autoSize: true, layout: { background: {type: ColorType.Solid, color: color('chart')}, textColor: color('muted'), attributionLogo: false },
      grid: { vertLines: {visible:false}, horzLines: {color:color('grid')} },
      rightPriceScale: {borderVisible:false}, timeScale: {borderVisible:false,minBarSpacing:0.01},
      localization: {locale:'vi-VN'},
    })
    const lines = report.finalists.map((f,i) => [seriesLabel(f), seriesColor(f,i), f.equity])
    lines.push([marketLabel, color('average'), report.benchmark])
    for (const [name, shade, values] of lines) {
      const series = chart.addSeries(LineSeries, { color:shade, lineWidth:2,
        lineStyle:name===marketLabel?LineStyle.Dashed:LineStyle.Solid, lastValueVisible:false,
        priceLineVisible:false, priceFormat:{type:'custom',minMove:0.01,formatter:v=>pct(v)} })
      series.setData(report.dates.map((time,i)=>({time,value:(values[i]/capital-1)*100})))
    }
    const indices = new Map(report.dates.map((d,i)=>[d,i]))
    const display = i => { readout.current.textContent = [periodDate(report.dates[i]), ...lines.map(([label,,v])=>label+' '+pct((v[i]/capital-1)*100,true))].join(' · ') }
    display(report.dates.length-1)
    chart.subscribeCrosshairMove(e=>display(indices.get(e.time) ?? report.dates.length-1))
    chart.timeScale().fitContent()
    return ()=>chart.remove()
  },[report,capital,theme])
  return <figure className="aq-figure">
    <figcaption><h3>Đường vốn ngoài mẫu</h3><div className="aq-legend">
      {report.finalists.map((f,i)=><span key={f.family}><i style={{background:seriesColor(f,i)}}/>{seriesLabel(f)}</span>)}
      <span><i className="aq-benchmark"/>{marketLabel}</span>
    </div></figcaption>
    <div className="aq-chart" ref={host} aria-label="Lợi suất theo ngày, tính từ vốn đầu kỳ"/>
    <div className="aq-readout" ref={readout}/>
  </figure>
}
