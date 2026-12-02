import { ChevronDown, SlidersHorizontal, Search, Sparkles } from 'lucide-react'
import { POPULAR_TICKERS } from '../../content/simulationTickers'

export default function SimLabHeader({ ticker, onChoose, interval, onInterval, quantOpen, onToggleQuant, onDesign, children }) {
  const symbols = POPULAR_TICKERS.includes(ticker) ? POPULAR_TICKERS : [ticker, ...POPULAR_TICKERS]
  return (
    <header className="pt-toolbar" aria-label="Thanh điều khiển Simulation Lab">
      <button type="button" className="pt-quant-toggle" aria-label="Mở hoặc đóng Quant" aria-pressed={quantOpen} onClick={onToggleQuant}>
        <Sparkles size={13} /> Quant
      </button>
      <label className="pt-symbol-select">
        <Search size={15} />
        <select id="ticker-select" aria-label="Mã cổ phiếu" value={ticker} onChange={(e) => onChoose(e.target.value)}>
          {symbols.map(symbol => <option key={symbol}>{symbol}</option>)}
        </select>
        <ChevronDown size={12} />
      </label>
      <select id="interval-select" aria-label="Khung nến" value={interval} onChange={(e) => onInterval(e.target.value)}>
        <option value="1h">1H</option><option value="1d">1D</option><option value="1wk">1W</option>
      </select>
      <span className="pt-toolbar-gap" />
      <div className="pt-header-actions">
        <button type="button" className="pt-design-entry" onClick={onDesign}><SlidersHorizontal size={14}/> Thiết kế backtest</button>
        {children}
      </div>
    </header>
  )
}
