import { formatChange, formatPrice } from '../../utils/terminalFormatters'
import { VnSidebarOrderBook } from './VnSidebarOrderBook'

export default function VnTickerStatsRail({
  todayLow, todayHigh, todayPct,
  has52WeekRange, low52, high52, pct52,
  chg1w, chg1m, chg1y, foreignRoomVal,
  refPriceVal, openPriceVal, volumeVal, valueVal, marketCapText,
  quote, price, chgPct, onOpenDomTab,
}) {
  return (
    <aside className="gt-ticker-left-rail">
      <div className="gt-detail-card">
        <h3>Vùng giá hôm nay</h3>
        <div className="gt-slider-track-container">
          <span className="num">{formatPrice(todayLow)}</span>
          <div className="gt-slider-progress-bar">
            <i style={{ left: `${Math.min(100, Math.max(0, todayPct))}%` }} />
          </div>
          <span className="num">{formatPrice(todayHigh)}</span>
        </div>
      </div>

      {has52WeekRange ? (
        <div className="gt-detail-card">
          <h3>Vùng 52 tuần</h3>
          <div className="gt-slider-track-container">
            <span className="num">{formatPrice(low52)}</span>
            <div className="gt-slider-progress-bar">
              <i style={{ left: `${Math.min(100, Math.max(0, pct52))}%` }} />
            </div>
            <span className="num">{formatPrice(high52)}</span>
          </div>
        </div>
      ) : null}

      <div className="gt-detail-card">
        <h3>Biến động giá</h3>
        <div className="gt-stat-list">
          <div className="gt-stat-row">
            <span>% 1 tuần</span>
            <span className={`num ${chg1w === null ? '' : chg1w >= 0 ? 'is-pos' : 'is-neg'}`}>{formatChange(chg1w)}</span>
          </div>
          <div className="gt-stat-row">
            <span>% 1 tháng</span>
            <span className={`num ${chg1m === null ? '' : chg1m >= 0 ? 'is-pos' : 'is-neg'}`}>{formatChange(chg1m)}</span>
          </div>
          <div className="gt-stat-row">
            <span>% 1 năm</span>
            <span className={`num ${chg1y === null ? '' : chg1y >= 0 ? 'is-pos' : 'is-neg'}`}>{formatChange(chg1y)}</span>
          </div>
          <div className="gt-stat-row">
            <span>Room ngoại còn lại</span>
            <span className="num">{foreignRoomVal !== null ? `${foreignRoomVal.toFixed(1)}%` : '—'}</span>
          </div>
        </div>
      </div>

      <div className="gt-detail-card">
        <h3>Chỉ số cơ bản</h3>
        <div className="gt-stat-list">
          <div className="gt-stat-row">
            <span>Tham chiếu</span>
            <span className="num">{formatPrice(refPriceVal)}</span>
          </div>
          <div className="gt-stat-row">
            <span>Mở cửa</span>
            <span className="num">{formatPrice(openPriceVal)}</span>
          </div>
          <div className="gt-stat-row">
            <span>Khối lượng</span>
            <span className="num">{volumeVal !== null ? volumeVal.toLocaleString('en-US') : '—'}</span>
          </div>
          <div className="gt-stat-row">
            <span>Giá trị (tỷ)</span>
            <span className="num">
              {valueVal !== null
                ? (valueVal / 1e9).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
                : '—'}
            </span>
          </div>
          <div className="gt-stat-row">
            <span>Vốn hóa (tỷ)</span>
            <span className="num">{marketCapText}</span>
          </div>
        </div>
      </div>

      <VnSidebarOrderBook quote={quote} price={price} chgPct={chgPct} onOpenDomTab={onOpenDomTab} />
    </aside>
  )
}

