import { PRIORITY, TAB_CATEGORY } from '../constants/terminalConfig'

export function buildWatchlist(widgets, activeView) {
  const category = TAB_CATEGORY[activeView] || 'dashboard'
  if (category === 'indices') return sortByPriority([...(widgets.global_indices || []), ...(widgets.global_snapshot || [])])
  if (activeView === 'crypto') return sortByPriority(widgets.crypto || [])
  if (activeView === 'commodities') return sortByPriority(widgets.commodities || [])
  if (activeView === 'fx') return sortByPriority(widgets.fx_majors || [])
  return sortByPriority([...(widgets.global_indices || []), ...(widgets.global_snapshot || [])])
}

export function watchlistTitle(activeView) {
  const category = TAB_CATEGORY[activeView] || 'dashboard'
  if (category === 'indices') return 'Indices'
  if (activeView === 'crypto') return 'Crypto'
  if (activeView === 'commodities') return 'Commodities'
  if (activeView === 'fx') return 'FX majors'
  return 'Watchlist'
}

export function sortByPriority(items) {
  const seen = new Set()
  const deduped = items.filter((item) => {
    if (!item?.symbol || seen.has(item.symbol)) return false
    seen.add(item.symbol)
    return true
  })
  return [...deduped].sort((a, b) => {
    const left = PRIORITY.indexOf(a.symbol)
    const right = PRIORITY.indexOf(b.symbol)
    if (left === -1 && right === -1) return 0
    if (left === -1) return 1
    if (right === -1) return -1
    return left - right
  })
}

export function findQuote(widgets, symbol) {
  return [
    ...(widgets.global_indices || []),
    ...(widgets.fx_majors || []),
    ...(widgets.commodities || []),
    ...(widgets.crypto || []),
    ...(widgets.global_snapshot || []),
  ].find((item) => item.symbol === symbol)
}

export function priceClass(price, row) {
  if (price == null || row?.ref_price == null) {
    const chg = Number(row?.change_pct ?? row?.changePct ?? row?.change ?? 0)
    if (chg > 0) return 'gt-px-up is-pos'
    if (chg < 0) return 'gt-px-dn is-neg'
    return 'gt-px-tc is-ref'
  }
  if (row.ceiling != null && price >= row.ceiling) return 'gt-px-ce is-ceiling'
  if (row.floor != null && price <= row.floor) return 'gt-px-fl is-floor'
  if (price > row.ref_price) return 'gt-px-up is-pos'
  if (price < row.ref_price) return 'gt-px-dn is-neg'
  return 'gt-px-tc is-ref'
}

