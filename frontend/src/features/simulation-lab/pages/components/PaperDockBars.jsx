import { ArrowLeftRight, BookOpen, ChartCandlestick, Code2, List, Maximize2, PanelLeft, PanelRightClose, RefreshCw, Wallet } from 'lucide-react'
import { DeskReset } from './DeskLayout'
import { ChartTool } from './PaperPriceChart'

export default function PaperDockBars({
  onReset, pane, quant, ledger, refreshing, busy,
  showPane, toggleQuant, toggleLedger, onReload, onFullscreen, onChartFocus,
}) {
  return (
    <>
      <nav className="pt-dock" aria-label="Panel giao dịch">
        <ChartTool icon={PanelRightClose} label="Phiếu lệnh" pressed={pane === 'order'} onClick={() => showPane(pane === 'order' ? '' : 'order')} />
        <ChartTool icon={Wallet} label="Tài khoản" pressed={pane === 'account'} onClick={() => showPane(pane === 'account' ? '' : 'account')} />
        <ChartTool icon={List} label="Bảng giá VN30" pressed={pane === 'watchlist'} onClick={() => showPane(pane === 'watchlist' ? '' : 'watchlist')} />
        <ChartTool icon={Code2} label="Quanta Script" pressed={pane === 'script'} onClick={() => showPane(pane === 'script' ? '' : 'script')} />
        <i /><ChartTool icon={RefreshCw} label="Cập nhật bảng giá" onClick={onReload} disabled={refreshing || busy} />
        <span /><DeskReset onReset={onReset} /><ChartTool icon={Maximize2} label="Toàn màn hình" onClick={onFullscreen} />
      </nav>
      <nav className="pt-mobilebar" aria-label="Thanh giao dịch di động">
        <button type="button" onClick={toggleQuant} aria-pressed={quant}><PanelLeft size={15} /> AI Quant</button>
        <button type="button" aria-label="Xem biểu đồ" onClick={onChartFocus}><ChartCandlestick size={17} /></button>
        <button type="button" className="pt-mobile-trade" onClick={() => showPane(pane === 'order' ? '' : 'order')}><ArrowLeftRight size={16} /> Giao dịch</button>
        <ChartTool icon={Code2} label="Quanta Script" pressed={pane === 'script'} onClick={() => showPane(pane === 'script' ? '' : 'script')} />
        <ChartTool icon={BookOpen} label="Sổ lệnh" pressed={ledger} onClick={toggleLedger} />
        <ChartTool icon={List} label="Bảng giá" pressed={pane === 'watchlist'} onClick={() => showPane(pane === 'watchlist' ? '' : 'watchlist')} />
        <DeskReset onReset={onReset} />
      </nav>
    </>
  )
}
