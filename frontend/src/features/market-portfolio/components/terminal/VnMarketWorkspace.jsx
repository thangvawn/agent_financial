import { IndexCardsBar } from '../IndexCardsBar'
import MarketOverviewTab from '../MarketOverviewTab'
import FilterChipsBar from './FilterChipsBar'
import { VnDetailedTickerPage } from './VnDetailedTickerPage'
import VnOverviewTable from './VnOverviewTable'
import VnPriceBoard from './VnPriceBoard'

export default function VnMarketWorkspace({
  activeDetailSymbol,
  onClearDetail,
  isMarketOverview,
  indexItems,
  vnSnapshot,
  selectedSymbol,
  selectedQuote,
  onSelectRow,
  history,
  historyLoading,
  historyError,
  presetId,
  onPresetChange,
  onRetryHistory,
  isTabFullscreen,
  onToggleFullscreen,
  vnSort,
  onVnSortChange,
  vnExchange,
  onVnExchangeChange,
  vnPageSize,
  onVnPageSizeChange,
  studentSector,
  onStudentSectorChange,
  vnOffset,
  onVnOffsetChange,
  vnError,
  boardLoading,
  filteredVnItems,
  boardTotal,
  vnPage,
  nextOffset,
  detailedMode,
  favoriteSymbols,
  onToggleFavorite,
}) {
  if (activeDetailSymbol) {
    return (
      <VnDetailedTickerPage
        symbol={activeDetailSymbol}
        onBack={onClearDetail}
        quote={selectedQuote}
        history={history}
        historyLoading={historyLoading}
        historyError={historyError}
        presetId={presetId}
        onPresetChange={onPresetChange}
        onRetryHistory={onRetryHistory}
        isFullscreen={isTabFullscreen}
        onToggleFullscreen={onToggleFullscreen}
      />
    )
  }

  if (isMarketOverview) {
    return (
      <MarketOverviewTab
        indexItems={indexItems}
        selectedSymbol={selectedSymbol}
        onSelectSymbol={onSelectRow}
      />
    )
  }

  return (
    <div className="gt-full-workspace">
      <IndexCardsBar
        indexItems={indexItems}
        vnItems={vnSnapshot?.items || []}
        marketSummary={vnSnapshot?.summary || {}}
        selectedSymbol={selectedSymbol}
        onSelect={onSelectRow}
      />
      <FilterChipsBar
        sort={vnSort}
        onSortChange={onVnSortChange}
        exchange={vnExchange}
        onExchangeChange={onVnExchangeChange}
        pageSize={vnPageSize}
        onPageSizeChange={onVnPageSizeChange}
        sectorOptions={vnSnapshot?.industry_options || []}
        unclassifiedCount={vnSnapshot?.industry_coverage?.unclassified || 0}
        selectedSector={studentSector}
        onSelectSector={onStudentSectorChange}
      />
      <div className="gt-board-status" role="status">
        <span>{boardLoading ? 'Đang tải bảng giá…' : `Hiển thị ${filteredVnItems.length} / ${boardTotal} mã.`}</span>
        {(vnPage > 1 || nextOffset != null) && (
          <nav aria-label="Phân trang bảng giá">
            <button
              type="button"
              className="gt-chip"
              onClick={() => onVnOffsetChange(Math.max(0, vnOffset - vnPageSize))}
              disabled={vnPage <= 1 || boardLoading}
            >
              Trước
            </button>
            <span>Trang {vnPage}</span>
            <button
              type="button"
              className="gt-chip"
              onClick={() => onVnOffsetChange(nextOffset)}
              disabled={nextOffset == null || boardLoading}
            >
              Tiếp
            </button>
          </nav>
        )}
      </div>
      <div style={{ marginTop: '10px' }}>
        {detailedMode ? (
          <VnPriceBoard
            items={filteredVnItems}
            selectedSymbol={selectedSymbol}
            onSelect={onSelectRow}
            total={boardTotal}
            loading={boardLoading}
            error={vnError}
          />
        ) : (
          <VnOverviewTable
            items={filteredVnItems}
            selectedSymbol={selectedSymbol}
            onSelect={onSelectRow}
            total={boardTotal}
            loading={boardLoading}
            error={vnError}
            favoriteSymbols={favoriteSymbols}
            onToggleFavorite={onToggleFavorite}
            sort={vnSort}
          />
        )}
      </div>
    </div>
  )
}

