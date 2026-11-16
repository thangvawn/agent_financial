import { finiteNum } from '../../utils/terminalFormatters'

export function getDomPriceClass(val, refPrice, ceiling, floor) {
  const p = finiteNum(val)
  if (p === null || p === 0) return ''
  const r = refPrice ?? 0
  const c = ceiling ?? 0
  const f = floor ?? 0
  const tol = Math.max(0.05, r * 0.0005)
  if (c && Math.abs(p - c) <= tol) return 'gt-dom-ceiling'
  if (f && Math.abs(p - f) <= tol) return 'gt-dom-floor'
  if (r && Math.abs(p - r) <= tol) return 'gt-dom-ref'
  if (r && p > r + tol) return 'gt-dom-up'
  if (r && p < r - tol) return 'gt-dom-down'
  return ''
}

export function formatSidebarPrice(val) {
  const num = finiteNum(val)
  if (num === null || num === 0) return '—'
  if (num >= 1000) return num.toLocaleString('en-US', { maximumFractionDigits: 1 })
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function formatSidebarVol(val, preserveZero = false) {
  const num = finiteNum(val)
  if (num === null) return '—'
  if (num === 0) return preserveZero ? '0' : '—'
  if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`
  if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`
  return num.toLocaleString('en-US')
}

export function buildOrderBookDepth(quote, getPriceClass) {
  const bList = [1, 2, 3]
    .map((level) => ({
      level,
      label: `M${level}`,
      price: finiteNum(quote?.[`bid_${level}_price`]),
      vol: finiteNum(quote?.[`bid_${level}_volume`]),
    }))
    .filter((row) => row.price !== null || row.vol !== null)

  const aList = [1, 2, 3]
    .map((level) => ({
      level,
      label: `B${level}`,
      price: finiteNum(quote?.[`ask_${level}_price`]),
      vol: finiteNum(quote?.[`ask_${level}_volume`]),
    }))
    .filter((row) => row.price !== null || row.vol !== null)

  const allVols = [...bList.map((b) => b.vol ?? 0), ...aList.map((a) => a.vol ?? 0)]
  const mVol = Math.max(...allVols, 1)
  const tBid = bList.reduce((sum, b) => sum + (b.vol ?? 0), 0)
  const tAsk = aList.reduce((sum, a) => sum + (a.vol ?? 0), 0)
  const hasBidSide = bList.some((b) => b.vol !== null)
  const hasAskSide = aList.some((a) => a.vol !== null)
  const totalDepth = tBid + tAsk
  const canShowImbalance = hasBidSide && hasAskSide && totalDepth > 0
  const bidRatio = canShowImbalance ? Math.round((tBid / totalDepth) * 100) : 0

  return {
    bids: bList.map((b) => ({
      ...b,
      fillPct: b.vol ? Math.min(100, Math.max(6, Math.round((b.vol / mVol) * 100))) : 0,
      colorCls: getPriceClass(b.price),
    })),
    asks: aList.map((a) => ({
      ...a,
      fillPct: a.vol ? Math.min(100, Math.max(6, Math.round((a.vol / mVol) * 100))) : 0,
      colorCls: getPriceClass(a.price),
    })),
    hasDepth: bList.length > 0 || aList.length > 0,
    showImbalance: canShowImbalance,
    totalBidVol: hasBidSide ? tBid : null,
    totalAskVol: hasAskSide ? tAsk : null,
    bidRatio,
    askRatio: canShowImbalance ? 100 - bidRatio : 0,
  }
}

