import { useCallback, useEffect, useState } from 'react'
import CompactSearchBar from '../components/terminal/CompactSearchBar'
import GlobalIndicesWorkspace from '../components/terminal/GlobalIndicesWorkspace'
import IndicesMarketBoard from '../components/terminal/IndicesMarketBoard'
import StatusBar from '../components/terminal/StatusBar'
import TerminalLoadingState from '../components/terminal/TerminalLoadingState'
import { VnDetailedTickerPage } from '../components/terminal/VnDetailedTickerPage'
import VnMarketWorkspace from '../components/terminal/VnMarketWorkspace'
import { VnSidebarOrderBook } from '../components/terminal/VnSidebarOrderBook'
import {
  DEFAULT_PRESET_ID,
  DEFAULT_TABS,
  GLOBAL_SYMBOL_VIEWS,
  MARKET_FAVORITES_KEY,
  TAB_MAP,
} from '../constants/terminalConfig'
import { useTerminalFeeds } from '../hooks/useTerminalFeeds'
import { useTerminalFullscreen } from '../hooks/useTerminalFullscreen'
import { deriveTerminalMetrics } from '../utils/terminalStatusHelpers'
import './global-terminal.css'

export { VnDetailedTickerPage, VnSidebarOrderBook }

const VN_INDEX_SYMBOLS = ['VNINDEX', 'VN30', 'HNXINDEX', 'HNX30', 'UPCOMINDEX']

function loadFavoriteSymbols() {
  if (typeof window === 'undefined') return []
  try {
    const stored = JSON.parse(window.localStorage.getItem(MARKET_FAVORITES_KEY) || '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}

export default function GlobalTerminalPage({ activeTab = 'dashboard', onOpenNews }) {
  const mappedView = TAB_MAP[activeTab]?.view || 'dashboard'
  const defaultTabSymbol = TAB_MAP[activeTab]?.default_symbol || 'VNINDEX'
  const [viewOverride, setViewOverride] = useState(() => ({ tab: activeTab, view: mappedView }))
  const [symbolOverride, setSymbolOverride] = useState(() => ({ tab: activeTab, symbol: defaultTabSymbol }))
  const [detailOverride, setDetailOverride] = useState(() => ({ tab: activeTab, symbol: null }))
  const [command, setCommand] = useState('')
  const [presetId, setPresetId] = useState(DEFAULT_PRESET_ID)
  const [vnSort, setVnSort] = useState('market_cap_desc')
  const [vnPageSize, setVnPageSize] = useState(50)
  const [vnExchange, setVnExchange] = useState('')
  const [studentSector, setStudentSector] = useState('')
  const [vnNavigation, setVnNavigation] = useState({ selection: '', offset: 0 })
  const [detailedMode] = useState(false)
  const [favoriteSymbols, setFavoriteSymbols] = useState(loadFavoriteSymbols)

  const activeView = viewOverride.tab === activeTab ? viewOverride.view : mappedView
  const selectedSymbol = symbolOverride.tab === activeTab ? symbolOverride.symbol : defaultTabSymbol
  const activeDetailSymbol = detailOverride.tab === activeTab ? detailOverride.symbol : null

  const setActiveView = (view) => setViewOverride({ tab: activeTab, view })
  const setActiveDetailSymbol = (symbol) => setDetailOverride({ tab: activeTab, symbol })
  const setSelectedSymbol = useCallback((nextOrFn) => {
    setSymbolOverride((current) => {
      const base = current.tab === activeTab ? current.symbol : defaultTabSymbol
      const resolved = typeof nextOrFn === 'function' ? nextOrFn(base) : nextOrFn
      return { tab: activeTab, symbol: resolved }
    })
  }, [activeTab, defaultTabSymbol])

  const vnSelection = JSON.stringify([vnSort, vnExchange, studentSector, vnPageSize])
  const vnOffset = vnNavigation.selection === vnSelection ? vnNavigation.offset : 0
  const vnQueryKey = JSON.stringify([vnSelection, vnOffset])
  const overviewOnly = activeTab === 'market_overview' && activeView === 'vn_stocks' && !activeDetailSymbol
  const { isTabFullscreen, toggleTabFullscreen, commandInputRef } = useTerminalFullscreen()
  const {
    payload, error, loading, vnSnapshot, vnLoading, vnError,
    history, historyError, historyLoading,
    triggerRetryTerminal, triggerRetryHistory, handleRefreshAll,
  } = useTerminalFeeds({
    activeView, overviewOnly, selectedSymbol, setSelectedSymbol, presetId,
    vnSort, vnExchange, studentSector, vnOffset, vnPageSize, vnQueryKey,
  })

  const isVnTab = activeView === 'vn_stocks'
  const isMarketOverview = activeTab === 'market_overview'

  function handleTab(nextView) {
    setActiveView(nextView)
    const tabDefault = payload?.navigation?.tabs?.find((tab) => tab.id === nextView)?.default_symbol
      || DEFAULT_TABS.find((tab) => tab.id === nextView)?.default_symbol
    if (tabDefault) setSelectedSymbol(tabDefault)
    setActiveDetailSymbol(null)
  }

  function handleCommandSubmit(event) {
    event.preventDefault()
    const raw = command.trim()
    if (!raw) return
    const normalized = raw.toLowerCase().replace(/\s+/g, '_')
    const tab = (payload?.navigation?.tabs || DEFAULT_TABS).find(
      (item) => item.id === normalized || item.label.toLowerCase() === raw.toLowerCase(),
    )
    if (tab) {
      handleTab(tab.id)
    } else {
      const sym = raw.toUpperCase()
      const globalView = GLOBAL_SYMBOL_VIEWS[sym]
      if (globalView) {
        setActiveView(globalView)
        setSelectedSymbol(sym)
        setActiveDetailSymbol(null)
        setCommand('')
        return
      }
      setSelectedSymbol(sym)
      if (isVnTab) setActiveDetailSymbol(sym)
    }
    setCommand('')
  }

  function handleSelectRow(sym) {
    setSelectedSymbol(sym)
    setActiveDetailSymbol(!VN_INDEX_SYMBOLS.includes(sym) && isVnTab ? sym : null)
  }

  useEffect(() => {
    try { window.localStorage.setItem(MARKET_FAVORITES_KEY, JSON.stringify(favoriteSymbols)) } catch { /* ignore storage errors */ }
  }, [favoriteSymbols])

  function handleToggleFavorite(symbol) {
    setFavoriteSymbols((current) => (
      current.includes(symbol) ? current.filter((item) => item !== symbol) : [...current, symbol]
    ))
  }

  if (!overviewOnly && loading && !payload) return <TerminalLoadingState />
  if (!overviewOnly && error && !payload) {
    return (
      <section className="global-terminal global-terminal--error" role="alert">
        <h2>Dữ liệu thị trường chưa sẵn sàng</h2>
        <p>Không thể kết nối nguồn dữ liệu lúc này. Hãy thử lại sau ít phút.</p>
        <button type="button" className="gt-error__retry" onClick={triggerRetryTerminal}>Thử lại</button>
      </section>
    )
  }

  const widgets = payload?.widgets || {}
  const currentVnSnapshot = vnSnapshot?.queryKey === vnQueryKey ? vnSnapshot : null
  const filteredVnItems = currentVnSnapshot?.items || []
  const metrics = deriveTerminalMetrics({
    isVnTab, activeView, selectedSymbol, widgets, vnSnapshot, payload, history,
  })

  return (
    <section className={`global-terminal ${isTabFullscreen ? 'is-fullscreen' : ''}`}>
      {overviewOnly && error && <p role="status">Chưa cập nhật được chỉ số. <button type="button" onClick={triggerRetryTerminal}>Thử lại</button></p>}
      {!isVnTab || activeDetailSymbol ? (
        <CompactSearchBar
          inputRef={commandInputRef} command={command} onCommandChange={setCommand} onCommandSubmit={handleCommandSubmit}
          timestamp={metrics.effectiveTimestamp} freshness={metrics.effectiveFreshness} ageSeconds={metrics.effectiveAgeSeconds}
          syncing={loading || vnLoading || historyLoading} onRefresh={handleRefreshAll}
          isFullscreen={isTabFullscreen} onToggleFullscreen={toggleTabFullscreen}
        />
      ) : null}

      {isVnTab ? (
        <VnMarketWorkspace
          activeDetailSymbol={activeDetailSymbol} onClearDetail={() => setActiveDetailSymbol(null)}
          isMarketOverview={isMarketOverview} indexItems={metrics.indexItems} vnSnapshot={vnSnapshot}
          selectedSymbol={selectedSymbol} selectedQuote={metrics.selectedQuote} onSelectRow={handleSelectRow}
          history={history} historyLoading={historyLoading} historyError={historyError}
          presetId={presetId} onPresetChange={setPresetId} onRetryHistory={triggerRetryHistory}
          isTabFullscreen={isTabFullscreen} onToggleFullscreen={toggleTabFullscreen}
          vnSort={vnSort} onVnSortChange={setVnSort} vnExchange={vnExchange} onVnExchangeChange={setVnExchange}
          vnPageSize={vnPageSize} onVnPageSizeChange={setVnPageSize}
          studentSector={studentSector} onStudentSectorChange={setStudentSector}
          vnOffset={vnOffset} onVnOffsetChange={(offset) => setVnNavigation({ selection: vnSelection, offset })}
          vnError={vnError} boardLoading={vnLoading || (!currentVnSnapshot && !vnError)}
          filteredVnItems={filteredVnItems} boardTotal={currentVnSnapshot?.total || 0}
          vnPage={Math.floor(vnOffset / vnPageSize) + 1} nextOffset={currentVnSnapshot?.next_offset}
          detailedMode={detailedMode} favoriteSymbols={favoriteSymbols} onToggleFavorite={handleToggleFavorite}
        />
      ) : activeView === 'indices' ? (
        <IndicesMarketBoard items={metrics.indexItems} selectedSymbol={selectedSymbol} onSelect={handleSelectRow} />
      ) : (
        <GlobalIndicesWorkspace
          activeView={activeView} watchlist={metrics.watchlist} selectedSymbol={selectedSymbol}
          onSelectSymbol={setSelectedSymbol} selectedQuote={metrics.selectedQuote}
          history={history} historyLoading={historyLoading} historyError={historyError}
          presetId={presetId} onPresetChange={setPresetId} onRetryHistory={triggerRetryHistory}
          widgets={widgets} payload={payload} onOpenNews={onOpenNews}
        />
      )}

      {!isMarketOverview && (
        <StatusBar
          topics={payload?.topics || []} timestamp={metrics.effectiveTimestamp}
          source={metrics.effectiveSource} freshness={metrics.effectiveFreshness} ageSeconds={metrics.effectiveAgeSeconds}
        />
      )}
    </section>
  )
}
