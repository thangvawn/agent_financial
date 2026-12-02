import { RefreshCw, X } from 'lucide-react'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'
import PaperWatchlistSide from './PaperWatchlistSide'
import PaperScriptSide from './PaperScriptSide'

const PANE_TITLES = {
  order: 'Phiếu lệnh',
  account: 'Tài khoản mô phỏng',
  watchlist: 'Bảng giá & Chi tiết',
  script: 'Quanta Script trên biểu đồ',
}

export default function PaperOrderSide({
  onPaperLibrary, pane, ticker, desk, portfolio, position, held, quote, feed,
  side, setSide, type, setType, size, setSize, limit, setLimit,
  busy, refreshing, loadError, problem, validSize, price, notional,
  watch, setWatch, quantityInput, setNotice, onClose, onSubmit, onReload,
  onChoose, scriptCode, setScriptCode, scriptResult, scriptError, onRunOverlay, onClearOverlay, onOpenStudio,
}) {
  const accountLines = [
    ['Tiền mặt', portfolio?.cash_balance],
    ['Tổng tài sản', portfolio?.equity],
    ['Lãi/lỗ đã chốt', portfolio?.realized_pnl],
    ['Lãi/lỗ chưa chốt', portfolio?.unrealized_pnl],
    ['Tổng lãi/lỗ', portfolio?.total_pnl],
  ]

  function applyAllocation(pct) {
    if (side === 'SELL') {
      const target = Math.max(100, Math.floor((held * pct) / 100) * 100)
      setSize(String(Math.min(held || 100, target)))
      return
    }
    const refPrice = type === 'LO' ? Number(limit) : quote?.price
    if (!portfolio?.cash_balance || !refPrice || refPrice <= 0) return
    const lots = Math.floor((portfolio.cash_balance * pct) / (refPrice * 100))
    setSize(String(Math.max(100, lots * 100)))
  }

  return (
    <aside className="pt-side" aria-label={PANE_TITLES[pane] || 'Bảng bên'}>
      <header className="pt-panel-head">
        <b>{PANE_TITLES[pane] || 'Bảng bên'}</b>
        <button type="button" className="pt-tool" aria-label="Đóng bảng bên" onClick={onClose}>
          <X size={16} />
        </button>
      </header>

      <div className="pt-side-body">
        {pane === 'watchlist' && <PaperWatchlistSide ticker={ticker} feed={feed} quote={quote} position={position} onChoose={onChoose} />}
        {pane === 'script' && (
          <PaperScriptSide code={scriptCode} setCode={setScriptCode} result={scriptResult} error={scriptError}
            onRunOverlay={onRunOverlay} onClearOverlay={onClearOverlay} onOpenStudio={onOpenStudio} />
        )}
        {pane === 'account' && (
          <div className="pt-account">
            <h3>Tài khoản giấy · VND</h3>
            <button type="button" className="pt-btn-ghost" onClick={onPaperLibrary}>Chạy chiến lược đã lưu</button>
            <dl>{accountLines.map(([label, v]) => <div key={label}><dt>{label}</dt><dd>{formatVnd(v)}</dd></div>)}</dl>
            {portfolio?.valuation_status === 'incomplete' && <p>Thiếu giá cho {portfolio.missing_symbols.join(', ')}.</p>}
            <button type="button" disabled={busy || refreshing} onClick={onReload}><RefreshCw size={14} /> Cập nhật số dư</button>
          </div>
        )}
        {pane === 'order' && (
          <>
            <form id="paper-ticket-view" tabIndex={-1} className="paper-ticket" aria-label="Phiếu lệnh mô phỏng" onSubmit={onSubmit}>
              <div className="pt-ticket-symbol"><strong>{ticker}</strong><small>VND · Mô phỏng</small></div>
              <div className="paper-quote">
                <span>Giá bảng điện</span>
                <strong>{formatVnd(quote?.price)} <small>đồng/cp</small></strong>
                {quote?.as_of && <small>{quote.source || 'Bảng giá VN'} · {new Date(quote.as_of).toLocaleString('vi-VN')}</small>}
              </div>

              <fieldset disabled={busy}>
                <legend>Chiều lệnh</legend>
                <div className="paper-sides">
                  {[['BUY', 'Mua'], ['SELL', 'Bán']].map(([id, label]) => (
                    <button key={id} type="button" className={id === 'BUY' ? 'paper-buy' : 'paper-sell'} aria-pressed={side === id} onClick={() => { setSide(id); setNotice('') }}>{label}</button>
                  ))}
                </div>
                <label>Loại lệnh
                  <select aria-label="Loại lệnh" value={type} onChange={(e) => { setType(e.target.value); if (!limit && quote?.price) setLimit(String(quote.price)) }}>
                    <option value="MP">MP · Giá thị trường</option><option value="LO">LO · Giá giới hạn</option>
                  </select>
                </label>
                {type === 'LO' && <label>Giá giới hạn (đồng/cp)<input type="number" min="1" step="1" value={limit} onChange={(e) => setLimit(e.target.value)} /></label>}
                <label>Số lượng cổ phiếu<input ref={quantityInput} type="number" min="1" step="1" max="1000000" value={size} onChange={(e) => setSize(e.target.value)} /></label>
                <div className="pt-pct-row" role="group" aria-label="Chọn nhanh tỷ trọng lô">
                  {[0.25, 0.5, 0.75, 1].map((pct) => (
                    <button key={pct} type="button" onClick={() => applyAllocation(pct)}>{pct * 100}%</button>
                  ))}
                </div>
              </fieldset>

              <small>Đang giữ {portfolio ? held : '—'} cp · MP khớp theo giá bảng điện lúc gửi.</small>
              {type === 'LO' && <small>LO chưa đạt giá sẽ vào Lệnh chờ.</small>}
              {problem && <p className="paper-note" role="status">{problem}</p>}
            </form>

            {desk && ticker !== 'VNINDEX' && (
              <label className="pt-watch"><input type="checkbox" disabled={busy} checked={watch} onChange={(e) => setWatch(e.target.checked)} />
                Tự kiểm tra lệnh chờ {ticker} mỗi 30 giây khi đang xem mã này
              </label>
            )}
            <div className="pt-ticket-balance"><span>Tiền khả dụng</span><strong>{formatVnd(portfolio?.cash_balance)} ₫</strong></div>
          </>
        )}
      </div>

      {pane === 'order' && (
        <footer className="pt-execution">
          <div className="paper-estimate"><span>Giá trị ước tính</span><strong>{formatVnd(validSize && price > 0 ? notional : null)} ₫</strong></div>
          <button className={'paper-submit ' + (side === 'BUY' ? 'paper-buy' : 'paper-sell')} disabled={!desk || !!loadError || !!problem || busy} type="submit" form="paper-ticket-view">
            {busy ? 'Đang xử lý…' : side === 'BUY' ? 'Đặt mua mô phỏng' : 'Đặt bán mô phỏng'}
          </button>
        </footer>
      )}
    </aside>
  )
}
