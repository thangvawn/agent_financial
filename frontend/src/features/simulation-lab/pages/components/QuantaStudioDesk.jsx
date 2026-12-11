import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { CandlestickChart, ChartNoAxesCombined, Code2, Columns2, FolderOpen, Play, Rows2, Save, SlidersHorizontal, X } from 'lucide-react'
import SimLabHeader from './SimLabHeader'
import SimLabRangeFooter from './SimLabRangeFooter'
import SimLabMultiChart from './SimLabMultiChart'
import SimLabTearsheet from './SimLabTearsheet'
import SimLabTodaySignalBanner from './SimLabTodaySignalBanner'
import QuantaWorkshopEditor from './QuantaWorkshopEditor'
import QuantaParamSliders from './QuantaParamSliders'
import PaperQuantPanel from './PaperQuantPanel'
import { ChartTool } from './PaperPriceChart'
import { DeskDivider, DeskReset, useDeskLayout } from './DeskLayout'
import '../styles/studio-layout.css'

const panels = [
  { id: 'editor', label: 'Mã chiến lược', icon: Code2 },
  { id: 'parameters', label: 'Tham số', icon: SlidersHorizontal },
  { id: 'report', label: 'Báo cáo', icon: ChartNoAxesCombined },
]
const percent = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' })
const mobileQuery = '(max-width: 760px)'
const isMobile = () => window.matchMedia(mobileQuery).matches
function listenViewport(notify) {
  const query = window.matchMedia(mobileQuery)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

export default function QuantaStudioDesk({
  accountId, sessionId, ticker, interval, period, feed, result, error, isRunning, code, setCode,
  onChoose, onInterval, onPeriod, onMode, onRun, onSaved, onApplyStrategy, startEditing, fixedRange, versionLabel, onDesign, manualRun, startReport, onShare, shareCopied,
}) {
  const desk = useDeskLayout(accountId, 'studio')
  const { layout, update } = desk
  const terminal = useRef(null)
  const center = useRef(null)
  const mobile = useSyncExternalStore(listenViewport, isMobile, () => false)
  const [mobilePane, setMobilePane] = useState(startReport ? 'report' : startEditing ? 'editor' : '')
  const [canPlaceBeside, setCanPlaceBeside] = useState(false)
  const [focusTrade, setFocusTrade] = useState(null)

  useEffect(() => {
    if (isMobile()) return
    if (startReport) update({ reportOpen: true })
    else if (startEditing) update({ sidePanel: 'editor' })
  }, [startEditing, startReport, update])

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setCanPlaceBeside(entry.contentRect.width >= 660))
    observer.observe(center.current)
    return () => observer.disconnect()
  }, [])

  const sidePanel = mobile ? mobilePane : layout.sidePanel
  const editing = sidePanel === 'editor' || sidePanel === 'parameters'
  const quantOpen = mobile ? mobilePane === 'quant' : layout.chatOpen
  const reportOpen = mobile ? mobilePane === 'report' : layout.reportOpen
  const beside = !mobile && canPlaceBeside && layout.reportSide
  const title = versionLabel || code.match(/^\s*strategy\s+"([^"]+)"/m)?.[1] || 'Chiến lược Quanta'
  const performance = result?.metrics?.totalReturnPct
  const running = manualRun?.status === 'pending' || (interval !== '1d' && isRunning)

  function showSide(id) {
    if (mobile) setMobilePane(id)
    else update({ sidePanel: id })
  }
  function showQuant(open) {
    if (mobile) setMobilePane(open ? 'quant' : '')
    else update({ chatOpen: open })
  }
  const showReport = useCallback(open => {
    if (mobile) setMobilePane(open ? 'report' : '')
    else update({ reportOpen: open })
  }, [mobile, update])
  function toggle(id) {
    if (id === 'report') showReport(!reportOpen)
    else showSide(sidePanel === id ? '' : id)
  }
  const runAndReport = useCallback(() => {
    if (running) return
    showReport(true)
    onRun()
  }, [onRun, running, showReport])
  useEffect(() => {
    const runWithF5 = event => {
      if (event.key === 'F5' && !document.querySelector('dialog[open]')) {
        event.preventDefault()
        if (!event.repeat) runAndReport()
      }
    }
    window.addEventListener('keydown', runWithF5)
    return () => window.removeEventListener('keydown', runWithF5)
  }, [runAndReport])

  return (
    <section ref={terminal} className="pt-terminal pt-studio" aria-label="Quanta Studio"
      data-pane={editing ? sidePanel : 'none'} data-ledger={reportOpen} data-quant={quantOpen}
      data-report-beside={beside && reportOpen} data-sheet={mobile && Boolean(mobilePane)}
      style={{ '--studio-side': editing ? layout.sidePct + '%' : '0px', '--studio-bottom': layout.bottomPct + '%',
        '--studio-report-width': layout.reportPct + '%', '--studio-sheet': layout.mobilePct + '%' }}>
      <SimLabHeader onDesign={onDesign} ticker={ticker} onChoose={onChoose} interval={interval} onInterval={onInterval}
        quantOpen={quantOpen} onToggleQuant={() => showQuant(!quantOpen)} onShare={onShare} shareCopied={shareCopied}>
        <button type="button" className="pt-btn-ghost" onClick={onSaved} title={fixedRange || 'Lưu phiên bản & kích hoạt chạy giấy'}>
          <Save size={14} aria-hidden="true" /> {fixedRange ? 'Khóa ngày' : 'Lưu & Chạy giấy'}
        </button>
        <button type="button" className="pt-trade-top pt-run-btn" disabled={running} onClick={runAndReport} title="Chạy backtest (F5)">
          <Play size={14} aria-hidden="true" /> {running ? 'Đang chạy…' : 'Chạy backtest'}
        </button>
      </SimLabHeader>
      {quantOpen && (
        <PaperQuantPanel key={sessionId + ticker + interval} desk={desk} sessionId={sessionId} ticker={ticker} interval={interval} feed={feed} currentCode={code}
          metrics={result?.metrics} onClose={() => showQuant(false)} onApplyStrategy={dsl => { onApplyStrategy(dsl); showSide('editor') }} onApplyOrderIdea={() => onMode('paper')} />
      )}
      <div ref={center} className="pt-center">
        <div className="studio-chart-pane">
          {error && feed && !reportOpen && <p className="pt-error-strip" role="alert">{error}</p>}
          <SimLabMultiChart accountId={accountId} ticker={ticker} interval={interval} feed={feed} result={result} focusTrade={focusTrade} error={error} />
          <SimLabRangeFooter period={fixedRange ? 'custom' : period} onPeriod={onPeriod}>
            <button type="button" className="pt-studio-perf-pill" aria-expanded={reportOpen} onClick={() => toggle('report')} title="Mở báo cáo & nhật ký lệnh">
              <ChartNoAxesCombined size={13} aria-hidden="true" />
              <span className="pt-studio-perf-name">{title}</span>
              {performance != null && <b className={performance < 0 ? 'loss-text' : 'profit-text'}>{percent.format(performance)}%</b>}
              {result && <small>{result.metrics.totalTrades} lệnh</small>}
              {!result && <small>{isRunning ? 'Đang chạy…' : 'Báo cáo'}</small>}
            </button>
          </SimLabRangeFooter>
        </div>
        {reportOpen && !mobile && <DeskDivider axis={beside ? 'x' : 'y'} containerRef={center} reverse
          label={beside ? 'Độ rộng báo cáo backtest' : 'Chiều cao báo cáo backtest'}
          value={beside ? layout.reportPct : layout.bottomPct} min={beside ? 25 : 22} max={65} defaultValue={beside ? 42 : 36}
          onChange={value => update(beside ? { reportPct: value } : { bottomPct: value })} />}
        {reportOpen && <section className="pt-journal studio-report" aria-label="Báo cáo backtest">
          <header className="pt-panel-head">
            <b><ChartNoAxesCombined size={15}/> Kết quả backtest</b>
            <div className="studio-report-actions">
              {!mobile && canPlaceBeside && <ChartTool icon={beside ? Rows2 : Columns2}
                label={beside ? 'Đặt báo cáo dưới biểu đồ' : 'Đặt báo cáo cạnh biểu đồ'} onClick={() => update({ reportSide: !beside })}/>}
              <ChartTool icon={X} label="Đóng báo cáo" onClick={() => showReport(false)} />
            </div>
          </header>
          <div className="studio-report-scroll">
            {running ? <p role="status">Đang chạy backtest {ticker}…</p>
              : manualRun?.status === 'error' || error ? <div role="alert"><p className="paper-loss">{manualRun?.message || error}</p><button type="button" onClick={onDesign}>Điều chỉnh cấu hình</button></div>
              : <>
                {manualRun?.status === 'done' && <p role="status">Đã chạy {manualRun.name} · {ticker} · {manualRun.manifest.start} — {manualRun.manifest.end} · {manualRun.manifest.bar_count} nến</p>}
                {manualRun?.status === 'preview' && <p role="status">Đã chạy trên {feed?.count} nến · {ticker} · {interval}</p>}
                <SimLabTearsheet result={result} onSelectTrade={trade => { setFocusTrade({ ...trade }); if (mobile) setMobilePane('') }} />
                <SimLabTodaySignalBanner ticker={ticker} todaySignal={result?.todaySignal} />
                <p className="pt-range-note">{interval === '1d' && result?.assumptions?.dailyV2 ? 'Bán từ mở cửa T+3' : 'T+2'} · Lô 100 cp · Phí mua 0,15%, bán + thuế 0,25% · Khớp mở cửa phiên kế tiếp</p>
              </>}
          </div>
        </section>}
      </div>
      {editing && !mobile && <DeskDivider axis="x" containerRef={terminal} reverse className="studio-side-divider"
        label="Độ rộng bảng chiến lược" value={layout.sidePct} min={18} max={40} defaultValue={27} onChange={sidePct => update({ sidePct })} />}
      {editing && <aside className="pt-side studio-editor-side" aria-label="Công cụ chiến lược">
        <header className="pt-panel-head"><b><Code2 size={15}/> Chiến lược</b><ChartTool icon={X} label="Đóng bảng chiến lược" onClick={() => showSide('')}/></header>
        <nav className="studio-side-tabs" aria-label="Chỉnh sửa chiến lược">
          {panels.slice(0, 2).map(({ id, label }) => <button type="button" key={id} aria-pressed={sidePanel === id} onClick={() => showSide(id)}>{label}</button>)}
        </nav>
        {sidePanel === 'editor'
          ? <QuantaWorkshopEditor code={code} onChange={setCode} hasFeed={Boolean(feed)} previewReady={Boolean(result)} previewError={error} onApplyPreset={preset => setCode(preset.code)} onRunBacktest={runAndReport}/>
          : <QuantaParamSliders code={code} onChangeCode={setCode}/>}
      </aside>}
      <nav className="pt-dock" aria-label="Công cụ Quanta Studio">
        {panels.map(({ id, label, icon }) => <ChartTool key={id} icon={icon} label={label} pressed={id === 'report' ? reportOpen : sidePanel === id} onClick={() => toggle(id)}/>)}
        <i/><ChartTool icon={FolderOpen} label="Bản lưu" onClick={onSaved}/>
        <DeskReset onReset={desk.reset}/>
      </nav>
      {mobile && mobilePane && <DeskDivider axis="y" containerRef={terminal} reverse className="studio-sheet-divider" label="Chiều cao bảng di động"
        value={layout.mobilePct} min={26} max={70} defaultValue={48} onChange={mobilePct => update({ mobilePct })}/>}
      <nav className="pt-mobilebar" aria-label="Công cụ Studio di động">
        <ChartTool icon={CandlestickChart} label="Biểu đồ giá" pressed={!mobilePane} onClick={() => setMobilePane('')} />
        <ChartTool icon={Code2} label="Mã chiến lược" pressed={sidePanel === 'editor'} onClick={() => toggle('editor')}/>
        <ChartTool icon={SlidersHorizontal} label="Tham số" pressed={sidePanel === 'parameters'} onClick={() => toggle('parameters')}/>
        <button type="button" className="pt-mobile-trade" disabled={running} onClick={runAndReport}><Play size={14}/> {running ? 'Đang chạy…' : 'Chạy backtest'}</button>
        <ChartTool icon={ChartNoAxesCombined} label="Báo cáo" pressed={reportOpen} onClick={() => toggle('report')}/>
        <ChartTool icon={FolderOpen} label="Bản lưu" onClick={onSaved}/>
        <DeskReset onReset={desk.reset}/>
      </nav>
    </section>
  )
}
