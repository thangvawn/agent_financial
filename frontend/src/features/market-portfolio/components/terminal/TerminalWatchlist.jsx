import { formatChange, formatPrice, formatTimestamp } from '../../utils/terminalFormatters'

export default function TerminalWatchlist({ title, items, selectedSymbol, onSelect, vnControls }) {
  return (
    <section className="gt-card">
      <div className="gt-card__head">
        <h2 className="gt-card__title">{title}</h2>
        <span className="gt-card__action" aria-hidden="true">
          {vnControls ? `${items.length}/${vnControls.total ?? '—'}` : items.length}
        </span>
      </div>
      {vnControls ? <VnWatchlistControls {...vnControls} /> : null}
      <div className="gt-watchlist__scroll">
        {items.length ? (
          items.map((item) => {
            const change = Number(item.change_pct || 0)
            const positive = change > 0
            const negative = change < 0
            const toneClass = positive ? 'is-pos gt-px-up' : negative ? 'is-neg gt-px-dn' : 'is-ref gt-px-tc'
            return (
              <button
                type="button"
                key={item.symbol}
                className={`gt-watchlist__row ${item.symbol === selectedSymbol ? 'is-selected' : ''}`}
                aria-pressed={item.symbol === selectedSymbol}
                onClick={() => onSelect(item.symbol)}
              >
                <div className="gt-watchlist__sym">
                  <strong className={toneClass}>{item.symbol}</strong>
                  <small>{item.name || item.focus || '—'}</small>
                </div>
                <div className={`gt-watchlist__chg num ${toneClass}`}>{formatPrice(item.price)}</div>
                <div className={`gt-watchlist__chg ${toneClass}`}>{formatChange(item.change_pct)}</div>
              </button>
            )
          })
        ) : (
          <p className="gt-watchlist__empty">
            {vnControls?.loading
              ? 'Đang tải VN snapshot…'
              : vnControls?.error
                ? `Snapshot lỗi: ${vnControls.error}`
                : 'Live feed chưa có dữ liệu cho tab này.'}
          </p>
        )}
      </div>
      {vnControls?.asOf ? (
        <div className="gt-watchlist__foot">
          <span className={`gt-trust__topic-dot ${vnControls.freshness || 'stale'}`} />
          <span>{vnControls.freshness === 'fresh' ? 'Live' : 'Cache'} · {formatTimestamp(vnControls.asOf)}</span>
        </div>
      ) : null}
    </section>
  )
}

function VnWatchlistControls({ sort, onSortChange, exchange, onExchangeChange, search, onSearchChange }) {
  return (
    <div className="gt-vn-controls">
      <input
        className="gt-vn-controls__search"
        type="search"
        value={search}
        onChange={(event) => onSearchChange(event.target.value.toUpperCase())}
        placeholder="Tìm mã (FPT, VIC, …)"
        aria-label="Tìm ticker VN"
      />
      <div className="gt-vn-controls__chips">
        {['', 'HOSE', 'HNX', 'UPCOM'].map((ex) => (
          <button
            type="button"
            key={ex || 'all'}
            className={`gt-vn-controls__chip ${exchange === ex ? 'is-active' : ''}`}
            aria-pressed={exchange === ex}
            onClick={() => onExchangeChange(ex)}
          >
            {ex || 'Tất cả'}
          </button>
        ))}
      </div>
      <select
        className="gt-vn-controls__sort"
        value={sort}
        onChange={(event) => onSortChange(event.target.value)}
        aria-label="Sắp xếp"
      >
        <option value="market_cap_desc">Vốn hóa lớn nhất</option>
        <option value="change_desc">Tăng nhiều nhất</option>
        <option value="change_asc">Giảm nhiều nhất</option>
        <option value="volume_desc">Volume cao nhất</option>
        <option value="value_desc">Value cao nhất</option>
        <option value="symbol_asc">Theo tên A→Z</option>
      </select>
    </div>
  )
}

