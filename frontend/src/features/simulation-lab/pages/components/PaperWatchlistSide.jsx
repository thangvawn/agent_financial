import { POPULAR_TICKERS } from '../../content/simulationTickers'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'

export default function PaperWatchlistSide({ ticker, feed, quote, position, onChoose }) {
  const bars = feed?.bars || []
  const last = bars.at(-1)
  const prev = bars.at(-2)
  const diff = last && prev ? last.close - prev.close : 0
  const pct = prev?.close ? (diff / prev.close) * 100 : 0
  const low30 = bars.length ? Math.min(...bars.slice(-30).map((b) => b.low)) : null
  const high30 = bars.length ? Math.max(...bars.slice(-30).map((b) => b.high)) : null

  return (
    <div className="pt-watch-side">
      <div className="pt-watch-summary">
        <div className="pt-ticket-symbol">
          <strong>{ticker} · HOSE</strong>
          <small>{feed?.source?.toUpperCase() || 'VNSTOCK'}</small>
        </div>
        <div className="pt-watch-price-row">
          <strong>{formatVnd(quote?.price ?? last?.close)} ₫</strong>
          {last && (
            <span className={diff >= 0 ? 'is-up' : 'is-dn'}>
              {diff >= 0 ? '+' : ''}{formatVnd(diff)} ({pct >= 0 ? '+' : ''}{pct.toFixed(2)}%)
            </span>
          )}
        </div>
        <dl className="pt-watch-dl">
          <div><dt>Mở cửa</dt><dd>{formatVnd(last?.open)}</dd></div>
          <div><dt>Cao nhất</dt><dd>{formatVnd(last?.high)}</dd></div>
          <div><dt>Thấp nhất</dt><dd>{formatVnd(last?.low)}</dd></div>
          <div><dt>Khối lượng</dt><dd>{formatVnd(last?.volume)}</dd></div>
          <div><dt>Biên 30 phiên</dt><dd>{low30 ? `${formatVnd(low30)}–${formatVnd(high30)}` : '—'}</dd></div>
          <div><dt>Đang nắm</dt><dd>{position ? `${position.quantity} cp` : '0 cp'}</dd></div>
        </dl>
      </div>

      <div className="pt-watch-list-head">Danh sách VN30 nhanh</div>
      <div className="pt-watch-list">
        {POPULAR_TICKERS.map((sym) => (
          <button
            key={sym}
            type="button"
            className="pt-watch-item"
            aria-pressed={sym === ticker}
            onClick={() => onChoose(sym)}
          >
            <strong>{sym}</strong>
            <span>{sym === 'VNINDEX' ? 'Chỉ số' : 'HOSE'}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
