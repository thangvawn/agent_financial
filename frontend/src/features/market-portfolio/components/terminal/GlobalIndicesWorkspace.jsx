import InstrumentChart from './InstrumentChart'
import InstrumentHero from './InstrumentHero'
import InstrumentNews from './InstrumentNews'
import MarketPulseCard from './MarketPulseCard'
import TerminalWatchlist from './TerminalWatchlist'
import TrustFeedCard from './TrustFeedCard'
import { watchlistTitle } from '../../utils/terminalWatchlistHelpers'

export default function GlobalIndicesWorkspace({
  activeView,
  watchlist,
  selectedSymbol,
  onSelectSymbol,
  selectedQuote,
  history,
  historyLoading,
  historyError,
  presetId,
  onPresetChange,
  onRetryHistory,
  widgets,
  payload,
  onOpenNews,
}) {
  return (
    <div className="gt-full-workspace gt-full-workspace--indices">
      <aside className="gt-indices-rail">
        <TerminalWatchlist
          title={watchlistTitle(activeView)}
          items={watchlist}
          selectedSymbol={selectedSymbol}
          onSelect={onSelectSymbol}
          vnControls={null}
        />
      </aside>
      <main className="gt-indices-main">
        <InstrumentHero quote={selectedQuote} history={history} symbol={selectedSymbol} />
        <InstrumentChart
          symbol={selectedSymbol}
          history={history}
          loading={historyLoading}
          error={historyError}
          presetId={presetId}
          onPresetChange={onPresetChange}
          onRetry={onRetryHistory}
        />
        <InstrumentNews items={widgets.market_news || []} onOpenNews={onOpenNews} />
      </main>
      <aside className="gt-indices-sidebar">
        <MarketPulseCard pulse={widgets.market_pulse || {}} />
        <TrustFeedCard trust={payload?.trust} topics={payload?.topics || []} />
      </aside>
    </div>
  )
}

