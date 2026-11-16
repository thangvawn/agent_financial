import { memo } from 'react'
import { ArrowDown, ArrowUp, BarChart2 } from 'lucide-react'

function finiteNum(val) {
  if (val === null || val === undefined || val === '') return null
  const num = Number(val)
  return Number.isFinite(num) ? num : null
}

function formatVnPrice(val) {
  const num = finiteNum(val)
  if (num === null) return '—'
  // VN stock quotes are typically in thousands of VND (e.g. 115.5 for 115,500 VND) or raw VND
  if (num > 1000) {
    return (num / 1000).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }
  return num.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatVnVol(val) {
  const num = finiteNum(val)
  if (num === null) return '—'
  return num.toLocaleString('vi-VN', { maximumFractionDigits: 0 })
}

function OrderBookSideColumn({ side, title, rows, totalVol, maxVol, emptyLabel, getPriceClass }) {
  const isBid = side === 'bid'
  return (
    <div className={`vn-orderbook__column ${isBid ? 'is-bids' : 'is-asks'}`}>
      <div className="vn-orderbook__col-head">
        <span className={`col-side ${isBid ? 'is-up' : 'is-down'}`}>{title}</span>
        <span className="col-side-vol">Tổng: {formatVnVol(totalVol)}</span>
      </div>
      <div className="vn-orderbook__list">
        {rows.map((row) => {
          const fillPct = Math.min(100, Math.round(((finiteNum(row.vol) || 0) / maxVol) * 100))
          return (
            <div key={`${side}-${row.level}`} className={`vn-orderbook__step ${isBid ? 'is-bid' : 'is-ask'}`}>
              <div className={`vn-orderbook__fill ${isBid ? 'is-bid' : 'is-ask'}`} style={{ width: `${fillPct}%` }} />
              <span className="step-tag">Giá {row.level}</span>
              <span className={`step-price ${getPriceClass(row.price)}`}>{formatVnPrice(row.price)}</span>
              <span className="step-vol">{formatVnVol(row.vol)}</span>
            </div>
          )
        })}
        {!rows.length && <div className="vn-orderbook__empty">{emptyLabel}</div>}
      </div>
    </div>
  )
}

export function VnOrderBookWidget({ quote = {}, symbol = '' }) {
  const refPrice = finiteNum(quote?.ref_price ?? quote?.tc)
  const ceiling = finiteNum(quote?.ceiling ?? quote?.tran)
  const floor = finiteNum(quote?.floor ?? quote?.san)
  const matchPrice = finiteNum(quote?.price ?? quote?.match_price) ?? refPrice
  const matchVol = finiteNum(quote?.match_vol ?? quote?.volume)
  const changePct = finiteNum(quote?.change_pct ?? quote?.changePct)
  const changeVal = finiteNum(quote?.change)

  const getPriceClass = (price) => {
    const p = finiteNum(price)
    if (p === null) return ''
    if (ceiling !== null && Math.abs(p - ceiling) < 0.05) return 'is-ceiling'
    if (floor !== null && Math.abs(p - floor) < 0.05) return 'is-floor'
    if (refPrice !== null && Math.abs(p - refPrice) < 0.05) return 'is-ref'
    if (refPrice !== null && p > refPrice) return 'is-up'
    if (refPrice !== null && p < refPrice) return 'is-down'
    return ''
  }

  const levels = [1, 2, 3]
  const bids = levels
    .map((level) => ({ level, price: quote?.[`bid_${level}_price`], vol: quote?.[`bid_${level}_volume`] }))
    .filter((b) => finiteNum(b.price) !== null || finiteNum(b.vol) !== null)
  const asks = levels
    .map((level) => ({ level, price: quote?.[`ask_${level}_price`], vol: quote?.[`ask_${level}_volume`] }))
    .filter((a) => finiteNum(a.price) !== null || finiteNum(a.vol) !== null)

  const tBid = bids.reduce((sum, b) => sum + (finiteNum(b.vol) || 0), 0)
  const tAsk = asks.reduce((sum, a) => sum + (finiteNum(a.vol) || 0), 0)
  const maxVol = Math.max(...bids.map((b) => finiteNum(b.vol) || 0), ...asks.map((a) => finiteNum(a.vol) || 0), 1)
  const hasImbalance = bids.length > 0 && asks.length > 0 && tBid + tAsk > 0
  const totalBidVol = bids.length ? tBid : null
  const totalAskVol = asks.length ? tAsk : null
  const bidRatio = hasImbalance ? Math.round((tBid / (tBid + tAsk)) * 100) : null
  const askRatio = bidRatio !== null ? 100 - bidRatio : null

  const foreignBuy = finiteNum(quote?.foreign_buy_volume ?? quote?.foreign_buy)
  const foreignSell = finiteNum(quote?.foreign_sell_volume ?? quote?.foreign_sell)
  const foreignNet = foreignBuy !== null && foreignSell !== null ? foreignBuy - foreignSell : null

  return (
    <div className="vn-orderbook-container">
      <div className="vn-orderbook__header">
        <div className="vn-orderbook__title">
          <BarChart2 size={16} className="text-accent" />
          <span>SỔ LỆNH ĐỘ SÂU THỊ TRƯỜNG (DOM) · {symbol || quote?.symbol || 'CP'}</span>
        </div>
        <div className="vn-orderbook__limits-info">
          <span className="vn-pill is-ceiling">Trần: {formatVnPrice(ceiling)}</span>
          <span className="vn-pill is-ref">TC: {formatVnPrice(refPrice)}</span>
          <span className="vn-pill is-floor">Sàn: {formatVnPrice(floor)}</span>
        </div>
      </div>

      <div className="vn-orderbook__grid">
        <OrderBookSideColumn
          side="bid"
          title="BÊN MUA (BIDS)"
          rows={bids}
          totalVol={totalBidVol}
          maxVol={maxVol}
          emptyLabel="Không có lệnh dư mua"
          getPriceClass={getPriceClass}
        />

        <div className="vn-orderbook__center-match">
          <span className="match-label">KHỚP LỆNH</span>
          <div className={`match-price ${getPriceClass(matchPrice)}`}>{formatVnPrice(matchPrice)}</div>
          <div className={`match-chg ${changePct !== null ? (changePct >= 0 ? 'is-up' : 'is-down') : ''}`}>
            {changePct !== null ? (
              <>
                {changePct >= 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                <span>{changePct >= 0 ? '+' : ''}{changePct.toFixed(2)}%</span>
                {changeVal !== null ? <small>({changeVal >= 0 ? '+' : ''}{changeVal.toFixed(2)})</small> : null}
              </>
            ) : (
              <span>—</span>
            )}
          </div>
          <div className="match-vol">
            <span>KL Khớp:</span>
            <strong>{formatVnVol(matchVol)}</strong>
          </div>
        </div>

        <OrderBookSideColumn
          side="ask"
          title="BÊN BÁN (ASKS)"
          rows={asks}
          totalVol={totalAskVol}
          maxVol={maxVol}
          emptyLabel="Không có lệnh dư bán"
          getPriceClass={getPriceClass}
        />
      </div>

      {/* Order Imbalance Ratio Bar (Cung / Cầu 3 bước giá) */}
      <div className="vn-orderbook__imbalance">
        {hasImbalance ? (
          <>
            <div className="imbalance-labels">
              <span className="is-up">Tổng Dư Mua: {formatVnVol(totalBidVol)} ({bidRatio}%)</span>
              <span className="is-down">Tổng Dư Bán: {formatVnVol(totalAskVol)} ({askRatio}%)</span>
            </div>
            <div className="imbalance-bar">
              <div className="imbalance-fill is-bid" style={{ width: `${bidRatio}%` }} />
              <div className="imbalance-fill is-ask" style={{ width: `${askRatio}%` }} />
            </div>
          </>
        ) : (
          <div className="imbalance-labels">
            <span>Tổng Dư Mua: {formatVnVol(totalBidVol)}</span>
            <span>Chưa đủ dữ liệu cung/cầu 3 bước giá</span>
            <span>Tổng Dư Bán: {formatVnVol(totalAskVol)}</span>
          </div>
        )}
      </div>

      {/* Foreign Investors Flow Box (Giao dịch khối ngoại) */}
      <div className="vn-orderbook__foreign-box">
        <div className="foreign-item">
          <span>Khối ngoại mua:</span>
          <strong className={foreignBuy !== null ? 'is-up' : ''}>{formatVnVol(foreignBuy)}</strong>
        </div>
        <div className="foreign-item">
          <span>Khối ngoại bán:</span>
          <strong className={foreignSell !== null ? 'is-down' : ''}>{formatVnVol(foreignSell)}</strong>
        </div>
        <div className="foreign-item">
          <span>Mua ròng:</span>
          <strong className={foreignNet !== null ? (foreignNet >= 0 ? 'is-up' : 'is-down') : ''}>
            {foreignNet !== null ? `${foreignNet >= 0 ? '+' : ''}${formatVnVol(foreignNet)}` : '—'}
          </strong>
        </div>
      </div>
    </div>
  )
}

export default memo(VnOrderBookWidget)
