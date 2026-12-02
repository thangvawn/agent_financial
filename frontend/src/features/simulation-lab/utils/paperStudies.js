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

export function addStudy(chart, bars, id, token) {
  const series = []
  const closes = bars.map(b => b.close)
  const main = chart.panes()[0]
  const lower = ['rsi','macd','volume'].includes(id) ? chart.addPane(true) : null
  if (lower) {
    main.setStretchFactor(5)
    lower.setStretchFactor(1.35)
  }
  const pane = lower?.paneIndex() ?? 0
  function plot(values, title, color, type = LineSeries, barColors) {
    const s = chart.addSeries(type, {
      color, title, lineWidth:1, priceLineVisible:false, crosshairMarkerVisible:false,
      priceFormat:id==='volume' ? {type:'volume'} : {type:'custom',minMove:lower ? .01 : 1,formatter:n=>n.toLocaleString('vi-VN',{maximumFractionDigits:lower ? 2 : 0})},
    },pane)
    s.setData(bars.map((b,i) => Number.isFinite(values[i])
      ? {time:b.time,value:values[i],...(barColors && {color:barColors[i]})} : {time:b.time}))
    series.push(s)
    return s
  }
  if (id==='volume') {
    plot(bars.map(b=>b.volume),'KL',token('--pt-up'),HistogramSeries,bars.map(b=>token(b.close>=b.open?'--pt-vol-up':'--pt-vol-down')))
  } else if (id==='sma' || id==='ema') {
    const isSma = id==='sma'
    plot(isSma ? sma(closes,20) : ema(closes,21),isSma?'SMA 20':'EMA 21',isSma?'#529de3':token('--pt-average'))
  } else if (id==='bb') {
    const bands = indicator('bbands',[closes,[20],[2]])
    for (const key of ['upper','middle','lower']) plot(bands.map(b=>b[key]),key==='middle'?'BB 20':'',key==='middle'?'#a693de':'#8d78c5')
  } else if (id==='rsi') {
    const line = plot(rsi(closes,14),'RSI 14','#ac82d6')
    for (const price of [30,70]) line.createPriceLine({price,color:token('--pt-muted'),lineStyle:2,lineWidth:1,axisLabelVisible:false})
  } else if (id==='macd') {
    const fast=ema(closes,12), slow=ema(closes,26)
    const macd=fast.map((value,i)=>value-slow[i]), signal=ema(macd,9)
    const hist=macd.map((value,i)=>value-signal[i])
    plot(hist,'',token('--pt-up'),HistogramSeries,hist.map(v=>token(v>=0?'--pt-vol-up':'--pt-vol-down')))
    plot(macd,'MACD','#579deb')
    plot(signal,'Tín hiệu',token('--pt-average'))
  }
  return () => {
    for (const s of series) chart.removeSeries(s)
    if (lower) chart.removePane(lower.paneIndex())
  }
}
