import { CHART_PRESETS } from '../constants/terminalConfig'

export function finiteNum(val) {
  if (val === null || val === undefined || val === '') return null
  const num = Number(val)
  return Number.isFinite(num) ? num : null
}

export function polar(cx, cy, r, angle) {
  return { x: cx + r * Math.cos(angle), y: cy - r * Math.sin(angle) }
}

export function formatPrice(value) {
  if (value === null || value === undefined || value === '') return '—'
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  const absolute = Math.abs(number)
  const digits =
    absolute >= 1000 ? 2 : absolute >= 1 ? 4 : absolute >= 0.01 ? 5 : absolute >= 0.0001 ? 6 : absolute >= 0.000001 ? 8 : 10
  return number.toLocaleString('en-US', { maximumFractionDigits: digits })
}

export function formatSigned(value) {
  if (value === null || value === undefined) return ''
  const number = Number(value)
  if (!Number.isFinite(number)) return ''
  return `${number >= 0 ? '+' : ''}${formatPrice(number)}`
}

export function formatChange(value) {
  if (value === null || value === undefined) return '—'
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  if (number === 0) return '0.00%'
  return `${number > 0 ? '+' : ''}${number.toFixed(2)}%`
}

export function formatTimestamp(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

export function ageSecondsFrom(value) {
  if (!value) return null
  const parsed = new Date(value).getTime()
  if (!Number.isFinite(parsed)) return null
  return Math.max(0, Math.floor((Date.now() - parsed) / 1000))
}

export function formatAge(value) {
  const seconds = Number(value)
  if (!Number.isFinite(seconds) || seconds < 0) return ''
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  return `${Math.floor(hours / 24)}d`
}

export function freshnessLabel(value) {
  if (value === 'fresh') return 'live'
  if (value === 'stale') return 'cache'
  return 'unavailable'
}

export function freshnessHelp(value) {
  if (value === 'fresh') return 'Snapshot mới nhất từ nguồn dữ liệu.'
  if (value === 'stale') return 'Nguồn live chưa trả dữ liệu mới; đang hiển thị snapshot thành công gần nhất.'
  return 'Nguồn dữ liệu chưa sẵn sàng.'
}

export function formatVnStockPrice(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  return (number / 1000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function formatVnStockChange(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  const normalized = number / 1000
  if (normalized === 0) return '0.00'
  return `${normalized > 0 ? '+' : ''}${normalized.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function formatVnPrice(value) {
  if (value == null) return '—'
  const n = Number(value)
  if (!Number.isFinite(n) || n === 0) return '—'
  return (n / 1000).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function formatVnVolume(value) {
  if (value == null) return '—'
  const n = Number(value)
  if (!Number.isFinite(n) || n === 0) return '—'
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`
  return n.toLocaleString('vi-VN', { maximumFractionDigits: 0 })
}

export function formatVnMarketCap(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  return Math.round(number).toLocaleString('vi-VN')
}

export function formatNewsTime(value) {
  if (!value) return '--:--'
  return new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export function formatShortDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function getStockMetadata(symbol, _price, row = {}) {
  return {
    name: row.name || `Công ty cổ phần ${symbol}`,
    cap: Number.isFinite(Number(row.market_cap)) ? Number(row.market_cap) : null,
    netBuy: Number.isFinite(Number(row.foreign_net_buy)) ? Number(row.foreign_net_buy) : null,
  }
}

export function computeOHLC(history) {
  const points = history?.points || []
  if (!points.length) return { hasData: false }
  const first = points[0]
  const last = points[points.length - 1]
  const open = Number(first.open ?? first.price ?? 0)
  const close = Number(last.close ?? last.price ?? 0)
  let high = -Infinity
  let low = Infinity
  for (const point of points) {
    const h = Number(point.high ?? point.price ?? 0)
    const l = Number(point.low ?? point.price ?? 0)
    if (h > high) high = h
    if (l < low) low = l
  }
  const changeAbs = close - open
  const changePct = open ? (changeAbs / open) * 100 : 0
  return { hasData: true, open, high, low, last: close, changeAbs, changePct }
}

export function explainStaleReason(reason) {
  if (reason === 'unknown_symbol') {
    return {
      title: 'Symbol chưa có trong DataHub',
      detail: 'Mã này chưa được map sang nguồn dữ liệu lịch sử. Hãy thử một symbol khác từ watchlist.',
    }
  }
  if (reason === 'history_live_feed_unavailable_no_cache') {
    return {
      title: 'Yahoo Finance không phản hồi',
      detail: 'Khung nến này chưa có cache trong DataHub và live feed đang lỗi. Thử lại sau hoặc chuyển khung 1D.',
    }
  }
  if (reason === 'history_live_feed_unavailable_using_cache') {
    return {
      title: 'Đang dùng cache cũ',
      detail: 'Live feed Yahoo đang lỗi. Số liệu hiển thị có thể chậm 15 phút – vài giờ.',
    }
  }
  return { title: 'Chưa có history', detail: 'Khung nến này chưa có dữ liệu cho symbol đang chọn.' }
}

export function describeInterval(presetId, source) {
  const preset = CHART_PRESETS.find((item) => item.id === presetId)
  const src = source || 'vnstock'
  if (!preset) return src
  return `Nến ${preset.label} · Tối đa lịch sử · ${src}`
}

