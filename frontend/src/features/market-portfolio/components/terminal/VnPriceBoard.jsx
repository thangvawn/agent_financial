import { memo } from 'react'
import { formatChange, formatVnPrice, formatVnVolume } from '../../utils/terminalFormatters'
import { priceClass } from '../../utils/terminalWatchlistHelpers'

export default function VnPriceBoard({ items, selectedSymbol, onSelect, loading, error }) {
  return (
    <section className="gt-priceboard">
      <div className="gt-priceboard__legend">
        <span className="gt-px-ce">■ Trần</span>
        <span className="gt-px-up">■ Tăng</span>
        <span className="gt-px-tc">■ Tham chiếu</span>
        <span className="gt-px-dn">■ Giảm</span>
        <span className="gt-px-fl">■ Sàn</span>
      </div>

      {error ? (
        <div className="gt-priceboard__empty">Snapshot lỗi: {error}</div>
      ) : items.length === 0 ? (
        <div className="gt-priceboard__empty">
          {loading ? 'Đang tải bảng giá…' : 'Không có mã phù hợp filter hiện tại.'}
        </div>
      ) : (
        <div className="gt-priceboard__scroll">
          <table className="gt-priceboard__table">
            <thead>
              <tr>
                <th className="gt-priceboard__sym-head" rowSpan={2}>CK</th>
                <th rowSpan={2}>TC</th>
                <th rowSpan={2}>Trần</th>
                <th rowSpan={2}>Sàn</th>
                <th colSpan={3} className="gt-priceboard__group">Bên mua</th>
                <th colSpan={3} className="gt-priceboard__group gt-priceboard__group--match">Khớp lệnh</th>
                <th colSpan={3} className="gt-priceboard__group">Bên bán</th>
                <th rowSpan={2}>Tổng KL</th>
                <th rowSpan={2}>Mở</th>
                <th rowSpan={2}>Cao</th>
                <th rowSpan={2}>Thấp</th>
                <th rowSpan={2}>NN Mua</th>
                <th rowSpan={2}>NN Bán</th>
              </tr>
              <tr>
                <th>Giá 3</th><th>Giá 2</th><th>Giá 1</th>
                <th>Giá</th><th>KL</th><th>+/-</th>
                <th>Giá 1</th><th>Giá 2</th><th>Giá 3</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <VnPriceBoardRow key={row.symbol} row={row} selected={row.symbol === selectedSymbol} onSelect={onSelect} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

const VnPriceBoardRow = memo(function VnPriceBoardRow({ row, selected, onSelect }) {
  const matchCls = priceClass(row.price, row)
  const changeCls = row.change_pct == null
    ? '' : row.change_pct > 0 ? 'gt-px-up' : row.change_pct < 0 ? 'gt-px-dn' : 'gt-px-tc'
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
      aria-selected={selected}
      aria-label={`${row.symbol} ${row.name || ''}, giá ${formatVnPrice(row.price)}, ${formatChange(row.change_pct)}`}
    >
      <td className="gt-priceboard__sym">
        <strong className={matchCls}>{row.symbol}</strong>
        <small>{row.exchange || ''}</small>
      </td>
      <td className="gt-px-tc">{formatVnPrice(row.ref_price)}</td>
      <td className="gt-px-ce">{formatVnPrice(row.ceiling)}</td>
      <td className="gt-px-fl">{formatVnPrice(row.floor)}</td>
      <BidAskCell price={row.bid_3_price} vol={row.bid_3_volume} cls={priceClass(row.bid_3_price, row)} />
      <BidAskCell price={row.bid_2_price} vol={row.bid_2_volume} cls={priceClass(row.bid_2_price, row)} />
      <BidAskCell price={row.bid_1_price} vol={row.bid_1_volume} cls={priceClass(row.bid_1_price, row)} />
      <td className={matchCls}><strong>{formatVnPrice(row.price)}</strong></td>
      <td className="gt-priceboard__match-vol">{formatVnVolume(row.match_vol)}</td>
      <td className={changeCls}>{row.change_pct == null ? '—' : `${row.change_pct > 0 ? '+' : ''}${row.change_pct.toFixed(2)}%`}</td>
      <BidAskCell price={row.ask_1_price} vol={row.ask_1_volume} cls={priceClass(row.ask_1_price, row)} />
      <BidAskCell price={row.ask_2_price} vol={row.ask_2_volume} cls={priceClass(row.ask_2_price, row)} />
      <BidAskCell price={row.ask_3_price} vol={row.ask_3_volume} cls={priceClass(row.ask_3_price, row)} />
      <td className="gt-priceboard__vol">{formatVnVolume(row.volume)}</td>
      <td className={priceClass(row.open, row)}>{formatVnPrice(row.open)}</td>
      <td className={priceClass(row.high, row)}>{formatVnPrice(row.high)}</td>
      <td className={priceClass(row.low, row)}>{formatVnPrice(row.low)}</td>
      <td className="gt-px-up">{formatVnVolume(row.foreign_buy_volume)}</td>
      <td className="gt-px-dn">{formatVnVolume(row.foreign_sell_volume)}</td>
    </tr>
  )
})

const BidAskCell = memo(function BidAskCell({ price, vol, cls }) {
  if (price == null) return <td className="gt-priceboard__ba">—</td>
  return (
    <td className={`gt-priceboard__ba ${cls}`}>
      <span className="gt-priceboard__ba-price">{formatVnPrice(price)}</span>
      <span className="gt-priceboard__ba-vol">{formatVnVolume(vol)}</span>
    </td>
  )
})

