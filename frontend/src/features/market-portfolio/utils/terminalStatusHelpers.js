import { ageSecondsFrom } from './terminalFormatters'
import { buildWatchlist, findQuote, sortByPriority } from './terminalWatchlistHelpers'

export function deriveTerminalMetrics({
  isVnTab,
  activeView,
  selectedSymbol,
  widgets,
  vnSnapshot,
  payload,
  history,
}) {
  const vnItems = vnSnapshot?.items || []
  const watchlist = isVnTab
    ? vnItems.map((item) => ({
        symbol: item.symbol,
        name: item.name,
        price: item.price,
        market_cap: item.market_cap,
        shares_outstanding: item.shares_outstanding,
        change_pct: item.change_pct,
        change: item.change,
        focus: item.exchange ? `${item.exchange}${item.name ? ` · ${item.name}` : ''}` : item.name,
        volume: item.volume,
      }))
    : buildWatchlist(widgets, activeView)

  const indexItems = sortByPriority([
    ...(widgets.global_indices || []),
    ...(widgets.global_snapshot || []),
  ])
  const selectedQuote = isVnTab
    ? vnItems.find((item) => item.symbol === selectedSymbol)
    : findQuote(widgets, selectedSymbol)

  const effectiveTimestamp = isVnTab
    ? (vnSnapshot?.last_success_at || vnSnapshot?.as_of)
    : (selectedQuote?.updated_at || payload?.terminal?.as_of)

  const terminalFreshness = isVnTab
    ? (vnSnapshot?.freshness || 'degraded')
    : (payload?.terminal?.freshness || 'degraded')

  const selectedQuoteAge = ageSecondsFrom(selectedQuote?.updated_at)
  const quoteMaxAge = selectedQuote?.data_interval === 'spot'
    ? 5 * 60
    : selectedQuote?.data_interval === '5m'
      ? 20 * 60
      : null
  const quoteIsStale = Number.isFinite(selectedQuoteAge) && quoteMaxAge !== null && selectedQuoteAge > quoteMaxAge

  const effectiveFreshness = !isVnTab
    && terminalFreshness === 'fresh'
    && (selectedQuote?.data_interval === '1d' || quoteIsStale)
    ? 'stale'
    : terminalFreshness

  const effectiveAgeSeconds = isVnTab ? vnSnapshot?.age_seconds : ageSecondsFrom(effectiveTimestamp)
  const effectiveSource = isVnTab
    ? vnSnapshot?.source
    : (selectedQuote?.source
      || payload?.topics?.find((topic) => topic.topic === 'global:indices')?.source
      || history?.source)

  return {
    watchlist,
    indexItems,
    selectedQuote,
    effectiveTimestamp,
    effectiveFreshness,
    effectiveAgeSeconds,
    effectiveSource,
  }
}

