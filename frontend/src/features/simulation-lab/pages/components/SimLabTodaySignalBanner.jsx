import { useState } from 'react'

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
  const [isCollapsed, setIsCollapsed] = useState(false);

  if (!todaySignal) return null;

  const {

    actionLabel,
    color,
    asOfDate,
    currentPrice,
    stopLossPrice,
    takeProfitPrice,
    confidenceScore,
    rationale,
    liquidity,
  } = todaySignal;

  const bgClasses = {
    emerald: 'border-[var(--pos)] bg-[var(--surface-alt)] text-[var(--ink)]',
    rose: 'border-[var(--neg)] bg-[var(--surface-alt)] text-[var(--ink)]',
    amber: 'border-[var(--warn)] bg-[var(--surface-alt)] text-[var(--ink)]',
    slate: 'border-[var(--line-strong)] bg-[var(--surface-alt)] text-[var(--ink)]',
  }[color] || 'border-[var(--line-strong)] bg-[var(--surface-alt)] text-[var(--ink)]';

  const badgeBg = {
    emerald: 'bg-[var(--pos)] text-[var(--accent-ink)] font-bold',
    rose: 'bg-[var(--neg)] text-[var(--accent-ink)] font-bold',
    amber: 'bg-[var(--warn)] text-[var(--accent-ink)] font-bold',
    slate: 'border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] font-semibold',
  }[color] || 'border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] font-semibold';

  return (
    <div className={`mb-3 rounded-lg border p-3 transition-all ${bgClasses}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className={`rounded px-2 py-0.5 text-xs font-mono tracking-wide ${badgeBg}`}>
            {actionLabel}
          </span>
          <span className="font-mono text-xs text-[var(--ink)]">
            {ticker} @ {currentPrice?.toLocaleString('vi-VN')} đ
          </span>
          {asOfDate && (
            <span className="text-[11px] text-[var(--ink-muted)]">
              (Phiên {formatSignalDate(asOfDate)})
            </span>
          )}
          {confidenceScore !== null && <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--accent)] border border-[var(--line-strong)]">
            Độ tin cậy: {confidenceScore}%
          </span>}
          {!liquidity?.isSafe && (
            <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-[10px] text-[var(--warn)] border border-[var(--line-strong)]">
              ⚠ Thanh khoản thấp ({liquidity?.avgVolume?.toLocaleString()} cp/phiên)
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
        >
          {isCollapsed ? 'Mở rộng ▾' : 'Thu gọn ▴'}
        </button>
      </div>

      {!isCollapsed && (
        <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-[var(--line)] pt-2 text-xs text-[var(--ink-muted)] sm:grid-cols-3">
          <div className="flex items-center gap-1.5 font-mono">
            <span className="text-[var(--ink-muted)]">Cắt lỗ (SL):</span>
            <span className="text-[var(--neg)] font-bold">{stopLossPrice == null ? 'Chưa đặt' : `${stopLossPrice.toLocaleString('vi-VN')} đ`}</span>
          </div>
          <div className="flex items-center gap-1.5 font-mono">
            <span className="text-[var(--ink-muted)]">Chốt lời (TP):</span>
            <span className="text-[var(--pos)] font-bold">{takeProfitPrice == null ? 'Chưa đặt' : `${takeProfitPrice.toLocaleString('vi-VN')} đ`}</span>
          </div>
          <div className="text-[11px] text-[var(--ink-muted)] italic sm:col-span-1">
            {rationale}
          </div>
        </div>
      )}
    </div>
  );
}
