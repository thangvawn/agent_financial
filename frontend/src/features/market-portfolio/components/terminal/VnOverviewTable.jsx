import { Star } from 'lucide-react'
import {
  formatChange,
  formatVnMarketCap,
  formatVnStockChange,
  formatVnStockPrice,
  getStockMetadata,
} from '../../utils/terminalFormatters'
import { priceClass } from '../../utils/terminalWatchlistHelpers'
import { InstrumentSparkline } from '../PriceSparkline'

export default function VnOverviewTable({ items, selectedSymbol, onSelect, total, loading, error, favoriteSymbols, onToggleFavorite, sort = 'market_cap_desc' }) {
  return (
    <section className="gt-priceboard" aria-label={`Bảng giá cổ phiếu Việt Nam, ${total || items.length} mã`} aria-busy={loading}>
      {error ? (
        <div className="gt-priceboard__empty">Snapshot lỗi: {error}</div>
      ) : items.length === 0 ? (
        <div className="gt-priceboard__empty">
          {loading ? 'Đang tải bảng giá…' : 'Không có mã phù hợp filter hiện tại.'}
        </div>
      ) : (
        <div className="gt-priceboard__scroll">
          <table className="gt-priceboard__table gt-priceboard__table--simple">
            <caption className="sr-only">Danh sách cổ phiếu Việt Nam, sắp xếp theo bộ lọc đã chọn</caption>
            <thead>
              <tr>
                <th scope="col" className="gt-priceboard__rank-head">#</th>
                <th scope="col" className="gt-priceboard__sym-head" aria-sort={sort === 'symbol_asc' ? 'ascending' : undefined}>Mã CK</th>
                <th scope="col">Giá</th>
                <th scope="col">+/-</th>
                <th scope="col" aria-sort={sort === 'change_desc' ? 'descending' : sort === 'change_asc' ? 'ascending' : undefined}>%</th>
                <th scope="col" aria-sort={sort === 'market_cap_desc' ? 'descending' : undefined}>Vốn hóa (tỷ)</th>
                <th scope="col">GT (tỷ)</th>
                <th scope="col" aria-sort={sort === 'volume_desc' ? 'descending' : undefined}>Tổng KL</th>
                <th scope="col" aria-sort={sort === 'foreign_net_buy_desc' ? 'descending' : undefined}>GT NN mua ròng (triệu)</th>
                <th scope="col" className="gt-priceboard__chart-head">Giá · 1 tháng</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row, idx) => (
                <VnOverviewRow
                  key={row.symbol}
                  idx={idx + 1}
                  row={row}
                  selected={row.symbol === selectedSymbol}
                  onSelect={onSelect}
                  favorite={favoriteSymbols.includes(row.symbol)}
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function VnOverviewRow({ idx, row, selected, onSelect, favorite, onToggleFavorite }) {
  const meta = getStockMetadata(row.symbol, row.price, row)
  const cls = priceClass(row.price, row)
  const valBillion = ((Number(row.price || 0) * Number(row.volume || 0)) / 1e9).toLocaleString('vi-VN', {
    minimumFractionDigits: 1, maximumFractionDigits: 1,
  })
  const isCeiling = cls.includes('gt-px-ce') || cls.includes('is-ceiling')
  const isFloor = cls.includes('gt-px-fl') || cls.includes('is-floor')
  const chg = Number(row.change_pct ?? row.changePct ?? row.change ?? 0)
  const isUp = isCeiling || chg > 0 || (row.price != null && row.ref_price != null && row.price > row.ref_price)
  const isDown = isFloor || chg < 0 || (row.price != null && row.ref_price != null && row.price < row.ref_price)
  const toneClass = isCeiling
    ? 'gt-px-ce is-ceiling'
    : isFloor
      ? 'gt-px-fl is-floor'
      : isUp
        ? 'is-pos gt-px-up'
        : isDown
          ? 'is-neg gt-px-dn'
          : 'is-ref gt-px-tc'

  return (
    <tr
      className={`gt-priceboard__row ${selected ? 'is-selected' : ''}`}
      onClick={() => onSelect(row.symbol)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(row.symbol)
        }
      }}
      tabIndex={0}
    >
      <td className="gt-priceboard__rank">{idx}</td>
      <td className="gt-priceboard__sym">
        <div className="gt-overview-sym-layout">
          <div className="gt-overview-sym-col">
            <div className="gt-overview-sym-row">
              <strong className={toneClass}>{row.symbol}</strong>
            </div>
            <small className="gt-overview-name">{meta.name}</small>
          </div>
          <button
            type="button"
            className={`gt-favorite-button ${favorite ? 'is-active' : ''}`}
            onClick={(event) => {
              event.stopPropagation()
              onToggleFavorite(row.symbol)
            }}
            aria-label={favorite ? `Bỏ ${row.symbol} khỏi watchlist` : `Thêm ${row.symbol} vào watchlist`}
            aria-pressed={favorite}
          >
            <Star size={16} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        </div>
      </td>
      <td className={`num gt-priceboard__last ${toneClass}`}>{formatVnStockPrice(row.price)}</td>
      <td className={`num ${toneClass}`}>{formatVnStockChange(row.change)}</td>
      <td className={`num gt-priceboard__percent ${toneClass}`}>{formatChange(row.change_pct ?? row.changePct)}</td>
      <td className="num">{formatVnMarketCap(meta.cap)}</td>
      <td className="num">{valBillion}</td>
      <td className="num">{Number(row.volume || 0).toLocaleString('en-US')}</td>
      <td className={`num ${meta.netBuy == null ? '' : meta.netBuy >= 0 ? 'is-pos' : 'is-neg'}`}>
        {meta.netBuy == null ? '—' : Number(meta.netBuy).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </td>
      <td className="gt-priceboard__chart-cell">
        <InstrumentSparkline symbol={row.symbol} width={120} height={36} unit="đ" />
      </td>
    </tr>
  )
}

