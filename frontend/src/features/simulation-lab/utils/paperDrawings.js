// Anchors use candle times and VND prices so zooming and resizing preserve the drawing.
export const drawingTools = [
  { id:'trend', label:'Đường xu hướng', pair:true },
  { id:'horizontal', label:'Đường ngang' },
  { id:'box', label:'Hình chữ nhật', pair:true },
  { id:'fib', label:'Fibonacci thoái lui', pair:true },
  { id:'up', label:'Mũi tên lên' },
  { id:'down', label:'Mũi tên xuống' },
  { id:'text', label:'Ghi chú' },
]

const validPoint = point => point && (typeof point.time === 'string' || Number.isFinite(point.time)) && Number.isFinite(point.price)

export function readDrawings(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (!Array.isArray(saved)) return []
    return saved.filter(item => drawingTools.some(tool => tool.id === item?.kind && validPoint(item.start) && (!tool.pair || validPoint(item.end))))
  } catch { return [] }
}

function stroke(ctx, x1, y1, x2, y2) {
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

function paint(ctx, kind, a, b, text, width, color, preview) {
  const [x,y] = a
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 1.6
  ctx.globalAlpha = preview ? 0.7 : 1
  ctx.setLineDash(preview ? [4,3] : [])
  if (kind === 'horizontal') return stroke(ctx,0,y,width,y)
  if (kind === 'text') {
    ctx.font = '600 13px system-ui'
    ctx.fillText(text,x+5,y-4)
    return
  }
  if (kind === 'up' || kind === 'down') {
    const sign = kind === 'up' ? 1 : -1
    ctx.beginPath()
    for (const [dx,dy] of [[0,0],[7,9],[3,9],[3,18],[-3,18],[-3,9],[-7,9]]) ctx.lineTo(x+dx,y+sign*dy)
    ctx.closePath()
    ctx.fill()
    return
  }
  if (!b) {
    ctx.beginPath()
    ctx.arc(x,y,3,0,2*Math.PI)
    ctx.fill()
    return
  }
  const [x2,y2] = b
  if (kind === 'trend') return stroke(ctx,x,y,x2,y2)
  if (kind === 'box') {
    ctx.fillStyle = color + '22'
    ctx.fillRect(x,y,x2-x,y2-y)
    ctx.strokeRect(x,y,x2-x,y2-y)
    return
  }
  ctx.font = '11px system-ui'
  for (const ratio of [0,.236,.382,.5,.618,.786,1]) {
    const level = y2+(y-y2)*ratio
    stroke(ctx,x,level,x2,level)
    ctx.fillText((ratio*100).toFixed(1)+'%', Math.min(x,x2)+3, level-3)
  }
}

export function createDrawingLayer(chart, getSeries, colors) {
  let shapes = [], draft = null, refresh
  const locate = point => {
    if (!point) return null
    const x = chart.timeScale().timeToCoordinate(point.time)
    const y = getSeries().priceToCoordinate(point.price)
    return x === null || y === null ? null : [x,y]
  }
  const renderer = {draw(target) {
    target.useMediaCoordinateSpace(({context:ctx,mediaSize}) => {
      ctx.save()
      for (const shape of draft ? [...shapes,draft] : shapes) {
        const start = locate(shape.start), end = locate(shape.end)
        if (!start || (shape.end && !end)) continue
        const color = colors[shape.kind] || colors.default
        paint(ctx,shape.kind,start,end,shape.text,mediaSize.width,color,shape===draft)
      }
      ctx.restore()
    })
  }}
  const views = [{zOrder:()=>'top',renderer:()=>renderer}]
  return {
    attached(params) { refresh=params.requestUpdate },
    detached() { refresh=null },
    paneViews:()=>views,
    setDrawings(next) { shapes=next; refresh?.() },
    setDraft(next) { draft=next; refresh?.() },
  }
}
