import { useEffect, useState } from 'react'
import { ChartNoAxesCombined, ChevronRight, Code2, FolderOpen, Play, SlidersHorizontal, X } from 'lucide-react'
import SimLabHeader from './SimLabHeader'
import SimLabRangeFooter from './SimLabRangeFooter'
import SimLabMultiChart from './SimLabMultiChart'
import SimLabTearsheet from './SimLabTearsheet'
import SimLabTodaySignalBanner from './SimLabTodaySignalBanner'
import QuantaWorkshopEditor from './QuantaWorkshopEditor'
import QuantaParamSliders from './QuantaParamSliders'
import QuantChatEntry from './QuantChatEntry'
import PaperQuantPanel from './PaperQuantPanel'
import { ChartTool } from './PaperPriceChart'

const panels = [
  { id: 'editor', label: 'Mã chiến lược', icon: Code2 },
  { id: 'parameters', label: 'Tham số', icon: SlidersHorizontal },
  { id: 'report', label: 'Báo cáo', icon: ChartNoAxesCombined },
]
const percent = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' })

export default function QuantaStudioDesk({
  accountId, sessionId, ticker, interval, period, feed, result, error, isRunning, code, setCode,
  onChoose, onInterval, onPeriod, onMode, onRun, onSaved, quantOpen, setQuantOpen, onApplyStrategy, startEditing, fixedRange, versionLabel, onDesign, manualRun, startReport,
}) {
  const [focusTrade, setFocusTrade] = useState(null)
  const [panel, setPanel] = useState(startReport ? 'report' : startEditing ? 'editor' : '')
  const toggle = id => { setQuantOpen(false); setPanel(current => current === id ? '' : id) }
  const [floatingQuant, setFloatingQuant] = useState(false)
  const toggleQuant = (fromBubble = false) => {
    setFloatingQuant(fromBubble === true)
    setPanel('')
    setQuantOpen(current => !current)
  }
  const editing = panel === 'editor' || panel === 'parameters'
  const title = versionLabel || code.match(/^\s*strategy\s+"([^"]+)"/m)?.[1] || 'Chiến lược Quanta'
  const performance = result?.metrics?.totalReturnPct

  const running = manualRun?.status === 'pending' || (interval !== '1d' && isRunning)
  function runAndReport() {
    if (running) return
    setQuantOpen(false); setPanel('report'); onRun()
  }
  useEffect(() => {
    const runWithF5 = event => {
      if (event.key === 'F5' && !document.querySelector('dialog[open]')) {
        event.preventDefault()
        if (!running) { setQuantOpen(false); setPanel('report'); onRun() }
      }
    }
    window.addEventListener('keydown',runWithF5)
    return () => window.removeEventListener('keydown',runWithF5)
  },[onRun,running,setQuantOpen])

  return (
    <section className="pt-terminal pt-studio" aria-label="Quanta Studio"
      data-pane={editing ? panel : 'none'} data-ledger={panel === 'report'} data-quant={quantOpen && !floatingQuant}>
      <QuantChatEntry open={quantOpen} floating={floatingQuant} panelsOpen={Boolean(panel)} onToggle={()=>toggleQuant(true)}>
        <PaperQuantPanel key={sessionId + ticker + interval} sessionId={sessionId} ticker={ticker} interval={interval} feed={feed} currentCode={code}
        metrics={result?.metrics} onClose={() => setQuantOpen(false)} onApplyStrategy={dsl => { onApplyStrategy(dsl); setQuantOpen(false); setPanel('editor') }} onApplyOrderIdea={() => onMode('paper')} />
      </QuantChatEntry>
      <div className="pt-center">
        <SimLabHeader onDesign={onDesign} ticker={ticker} onChoose={onChoose} interval={interval} onInterval={onInterval}
          quantOpen={quantOpen} onToggleQuant={toggleQuant}>
          <button type="button" className="pt-trade-top pt-run-btn" disabled={running} onClick={runAndReport} title="Chạy backtest (F5)"><Play size={14} /> {running?'Đang chạy…':'Chạy backtest'}</button>
        </SimLabHeader>
        {error && feed && panel !== 'report' && <p className="pt-error-strip" role="alert">{error}</p>}
        <SimLabMultiChart accountId={accountId} ticker={ticker} interval={interval} feed={feed} result={result} focusTrade={focusTrade} error={error} />
        <div className="studio-summary">
          <button type="button" className="studio-strategy-name" onClick={() => toggle('editor')} aria-expanded={panel === 'editor'} title={'Chỉnh sửa ' + title}><Code2 size={14} /><strong>{title}</strong><ChevronRight size={12}/></button>
          <button type="button" className="studio-paper-launch" onClick={onSaved}>{fixedRange || 'Lưu & chạy paper'}</button>
          <button type="button" className="studio-result-summary" onClick={() => toggle('report')} aria-expanded={panel === 'report'} title="Xem kết quả backtest">
            {performance != null && <><span>Hiệu suất</span><b className={performance < 0 ? 'loss-text' : 'profit-text'}>{percent.format(performance)}%</b></>}
            {result && <small>{result.metrics.totalTrades} lệnh</small>}
            {!result && <span>{isRunning ? 'Đang chạy…' : 'Kết quả'}</span>}
          </button>
        </div>
        <SimLabRangeFooter period={fixedRange ? 'custom' : period} onPeriod={onPeriod}>
          <button type="button" className="pt-journal-toggle" aria-expanded={panel === 'report'} onClick={() => toggle('report')}><ChartNoAxesCombined size={14}/> Báo cáo</button>
        </SimLabRangeFooter>
        {panel === 'report' && <section className="pt-journal studio-report" aria-label="Báo cáo backtest">
          <header className="pt-panel-head"><b><ChartNoAxesCombined size={15}/> Kết quả backtest</b><ChartTool icon={X} label="Đóng báo cáo" onClick={() => setPanel('')} /></header>
          <div className="studio-report-scroll">
            {running ? <p role="status">Đang chạy backtest {ticker}…</p>
              : manualRun?.status === 'error' || error ? <div role="alert"><p className="paper-loss">{manualRun?.message || error}</p><button type="button" onClick={onDesign}>Điều chỉnh cấu hình</button></div>
              : <>
                {manualRun?.status === 'done' && <p role="status">Đã chạy {manualRun.name} · {ticker} · {manualRun.manifest.start} — {manualRun.manifest.end} · {manualRun.manifest.bar_count} nến</p>}
                {manualRun?.status === 'preview' && <p role="status">Đã chạy trên {feed?.count} nến · {ticker} · {interval}</p>}
            <SimLabTearsheet result={result} onSelectTrade={trade=>{setFocusTrade({...trade});setPanel('')}}/>
            <SimLabTodaySignalBanner ticker={ticker} todaySignal={result?.todaySignal}/>
            <p className="pt-range-note">{interval === '1d' && result?.assumptions?.dailyV2 ? 'Bán từ mở cửa T+3' : 'T+2'} · Lô 100 cp · Phí mua 0,15%, bán + thuế 0,25% · Khớp mở cửa phiên kế tiếp</p>
              </>}
          </div>
        </section>}
      </div>
      {editing && <aside className="pt-side studio-editor-side" aria-label="Công cụ chiến lược">
        <header className="pt-panel-head"><b><Code2 size={15}/> Chiến lược</b><ChartTool icon={X} label="Đóng bảng chiến lược" onClick={() => setPanel('')}/></header>
        <nav className="studio-side-tabs" aria-label="Chỉnh sửa chiến lược">
          {panels.slice(0, 2).map(({id,label}) => <button type="button" key={id} aria-pressed={panel === id} onClick={() => setPanel(id)}>{label}</button>)}
        </nav>
        {panel === 'editor'
          ? <QuantaWorkshopEditor code={code} onChange={setCode} onApplyPreset={preset => setCode(preset.code)} onRunBacktest={runAndReport}/>
          : <QuantaParamSliders code={code} onChangeCode={setCode}/>}
      </aside>}
      <nav className="pt-dock" aria-label="Công cụ Quanta Studio">
        {panels.map(({id,label,icon}) => <ChartTool key={id} icon={icon} label={label} pressed={panel === id} onClick={() => toggle(id)}/>)}
        <i/><ChartTool icon={FolderOpen} label="Bản lưu" onClick={onSaved}/>
      </nav>
      <nav className="pt-mobilebar" aria-label="Công cụ Studio di động">
        <ChartTool icon={Code2} label="Mã chiến lược" pressed={panel === 'editor'} onClick={() => toggle('editor')}/>
        <ChartTool icon={SlidersHorizontal} label="Tham số" pressed={panel === 'parameters'} onClick={() => toggle('parameters')}/>
        <button type="button" className="pt-mobile-trade" disabled={running} onClick={runAndReport}><Play size={14}/> {running?'Đang chạy…':'Chạy backtest'}</button>
        <ChartTool icon={ChartNoAxesCombined} label="Báo cáo" pressed={panel === 'report'} onClick={() => toggle('report')}/>
        <ChartTool icon={FolderOpen} label="Bản lưu" onClick={onSaved}/>
      </nav>
    </section>
  )
}
