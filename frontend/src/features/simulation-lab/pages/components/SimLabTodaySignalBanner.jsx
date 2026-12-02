import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'

function formatSignalDate(asOfDate) {
  if (typeof asOfDate !== 'number') return asOfDate
  const date = new Date(asOfDate * 1000)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Ho_Chi_Minh',
  })
}

export default function SimLabTodaySignalBanner({ todaySignal, ticker }) {
  const [isCollapsed, setIsCollapsed] = useState(true)
  if (!todaySignal) return null

  const { actionLabel, color, asOfDate, currentPrice, stopLossPrice, takeProfitPrice, confidenceScore, rationale, liquidity } = todaySignal

  return (
    <div className="simlab-signal-strip">
      <div className="simlab-signal-top">
        <div className="simlab-signal-main">
          <span className={`simlab-signal-badge is-${color || 'slate'}`}>{actionLabel}</span>
          <strong className="simlab-signal-price">{ticker} @ {currentPrice?.toLocaleString('vi-VN')} ₫</strong>
          {asOfDate && <span className="simlab-signal-meta">Phiên {formatSignalDate(asOfDate)}</span>}
          {confidenceScore !== null && <span className="simlab-signal-tag">Tin cậy {confidenceScore}%</span>}
          {!liquidity?.isSafe && (
            <span className="simlab-signal-tag is-warn">
              Thanh khoản thấp ({liquidity?.avgVolume?.toLocaleString()} cp/phiên)
            </span>
          )}
        </div>

        <button type="button" aria-label="Chi tiết tín hiệu" aria-expanded={!isCollapsed} onClick={() => setIsCollapsed((v) => !v)} className="simlab-signal-toggle">
          {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
      </div>

      {!isCollapsed && (
        <div className="simlab-signal-levels">
          <span>
            Cắt lỗ (SL):
            <strong className="is-sl">{stopLossPrice == null ? 'Chưa đặt' : `${stopLossPrice.toLocaleString('vi-VN')} ₫`}</strong>
          </span>
          <span>
            Chốt lời (TP):
            <strong className="is-tp">{takeProfitPrice == null ? 'Chưa đặt' : `${takeProfitPrice.toLocaleString('vi-VN')} ₫`}</strong>
          </span>
          <span>{rationale}</span>
        </div>
      )}
    </div>
  )
}
