import { useCallback, useEffect, useRef, useState } from 'react'
import { cancelMpOrder, checkPaperLimits, fetchPaperDesk, placeMpOrder, recheckMpOrder } from '../../../market-portfolio/services/marketPortfolioApi'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'
import { ArrowLeftRight, BookOpen, RefreshCw, X } from 'lucide-react'
import PaperPriceChart, { ChartTool } from './PaperPriceChart'
import SimLabCompareChart from './SimLabCompareChart'
import PaperQuantPanel from './PaperQuantPanel'
import PaperOrderSide from './PaperOrderSide'
import PaperDockBars from './PaperDockBars'
import SimLabHeader from './SimLabHeader'
import SimLabRangeFooter from './SimLabRangeFooter'
import { runDeterministicBacktest } from '../../utils/quantaBacktestSimulator'
import { parseQuantaParams } from '../../utils/quantaParamParser'
import PaperLedger from './PaperLedger'
import { paperStatus } from '../../utils/paperStatus'
import '../styles/paper-terminal.css'

const BUY_FEE_RATE = 0.0015
const SELL_FEE_RATE = 0.0025

function errorText(reason) {
  if (reason.message.includes('Insufficient paper cash')) return 'Tiền mặt mô phỏng không đủ để khớp lệnh (gồm phí).'
  if (reason.message.includes('Insufficient holdings')) return 'Số cổ phiếu có thể bán không đủ để khớp lệnh.'
  return reason.message
}

export default function SimLabPaperWorkspace(props) {
  const [studies, setStudies] = useState(() => props.initialStudies || [])
  const [pane, setPane] = useState('')
  const [ledger, setLedger] = useState(false)
  const [splitView, setSplitView] = useState(false)
  useEffect(() => {
    const mobile = window.matchMedia('(max-width:760px)')
    const change = () => { props.setQuant(false); setLedger(false); setPane('') }
    mobile.addEventListener('change', change)
    return () => mobile.removeEventListener('change', change)
  }, [props])
  return <SimLabPaperDesk key={props.ticker} {...props} studies={studies} setStudies={setStudies} pane={pane} setPane={setPane} ledger={ledger} setLedger={setLedger} splitView={splitView} setSplitView={setSplitView} />
}

function SimLabPaperDesk({ ticker, studies, setStudies, accountId, sessionId, feed, chartError, onChoose, interval, period, onInterval, onPeriod, onMode, onPaperLibrary, quant, setQuant, pane, setPane, ledger, setLedger, quantaCode, setQuantaCode, splitView, setSplitView, onShare, shareCopied }) {
  const [desk, setDesk] = useState(null); const [scriptResult, setScriptResult] = useState(null); const [scriptError, setScriptError] = useState('')
  const terminal = useRef(null)
  const [side, setSide] = useState('BUY'); const [type, setType] = useState('MP'); const [size, setSize] = useState('100')
  const [limit, setLimit] = useState(''); const [notice, setNotice] = useState(''); const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false); const [refreshing, setRefreshing] = useState(false); const [watch, setWatch] = useState(false)
  const alive = useRef(false); const inFlight = useRef(false); const version = useRef(0); const submission = useRef(null); const quantityInput = useRef(null)

  const reload = useCallback(async () => {
    if (!alive.current) return
    const request = ++version.current
    setRefreshing(true)
    try { const data = await fetchPaperDesk(sessionId, ticker); if (alive.current && request === version.current) { setDesk(data); setLoadError('') } }
    catch (reason) { if (alive.current && request === version.current) setLoadError(errorText(reason)) }
    finally { if (alive.current && request === version.current) setRefreshing(false) }
  }, [sessionId, ticker])

  useEffect(() => { alive.current = true; reload(); return () => { alive.current = false } }, [reload])
  useEffect(() => {
    const controller = new AbortController(); let checking = false
    async function tick() {
      if (document.hidden || inFlight.current || checking) return
      checking = true
      try {
        if (watch) {
          const result = await checkPaperLimits(sessionId, ticker, controller.signal)
          if (!controller.signal.aborted && (result.filled || result.blocked)) setNotice(`${ticker}: khớp ${result.filled} lệnh, ${result.blocked} lệnh không thể khớp.`)
        }
      } catch (reason) { if (!controller.signal.aborted) setNotice(errorText(reason)) }
      finally { if (!controller.signal.aborted) await reload(); checking = false }
    }
    if (watch) tick()
    const timer = window.setInterval(tick, 30000)
    return () => { controller.abort(); window.clearInterval(timer) }
  }, [watch, sessionId, ticker, reload])

  const portfolio = desk?.portfolio
  const position = portfolio?.positions.find((item) => item.symbol === ticker)
  const held = position?.quantity ?? 0; const quote = desk?.quote; const quantity = Number(size)
  const price = type === 'LO' ? Number(limit) : quote?.price; const notional = quantity * price
  const estFee = Number.isFinite(notional) && notional > 0 ? Math.round(notional * (side === 'BUY' ? BUY_FEE_RATE : SELL_FEE_RATE)) : 0
  const validSize = Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 1000000
  let problem = ''
  if (ticker === 'VNINDEX') problem = 'Chọn một cổ phiếu để đặt lệnh. VNINDEX là chỉ số.'
  else if (desk && !quote?.price) problem = 'Chưa có giá bảng điện cho mã này.'
  else if (!validSize) problem = 'Nhập từ 1 đến 1.000.000 cổ phiếu nguyên.'
  else if (type === 'LO' && !(price > 0 && Number.isSafeInteger(price))) problem = 'Nhập giá giới hạn bằng đồng/cp.'
  else if (portfolio && side === 'BUY' && (notional + estFee) > portfolio.cash_balance) problem = 'Giá trị lệnh + phí (0,15%) vượt tiền mặt mô phỏng.'
  else if (portfolio && side === 'SELL' && quantity > held) problem = 'Số lượng bán vượt vị thế đang giữ.'

  async function act(operation, pendingLabel = '') {
    if (inFlight.current) return
    inFlight.current = true; setBusy(true); setNotice(pendingLabel)
    try {
      const order = await operation()
      const fill = order.status === 'FILLED' ? ' tại ' + formatVnd(order.filled_price) + ' đồng/cp' : ''
      setNotice(`${paperStatus(order.status)}: ${order.side === 'BUY' ? 'mua' : 'bán'} ${order.quantity} ${order.symbol}${fill}.`)
    } catch (reason) { setNotice(errorText(reason)) }
    finally { await reload(); inFlight.current = false; setBusy(false) }
  }
  function submit(event) {
    event.preventDefault()
    if (!desk || problem || loadError || busy) return
    const signature = JSON.stringify([ticker, side, type, quantity, type === 'LO' ? Number(limit) : null])
    if (submission.current?.signature !== signature) submission.current = { signature, id: crypto.randomUUID() }
    const pendingLabel = `Đang gửi lệnh ${side === 'BUY' ? 'mua' : 'bán'} ${quantity} ${ticker}…`
    act(async () => { const order = await placeMpOrder(sessionId, { symbol: ticker, side, orderType: type, quantity, limitPrice: limit, clientOrderId: submission.current.id }); submission.current = null; return order }, pendingLabel)
  }

  const isMobile = () => window.matchMedia('(max-width:760px)').matches
  const showPane = (next) => { if (isMobile()) { setQuant(false); setLedger(false) } setPane(next) }
  const openSide = (next) => { showPane('order'); setSide(next); setNotice('') }
  const toggleQuant = () => { if (isMobile()) { setPane(''); setLedger(false) } setQuant(!quant) }
  const toggleLedger = () => { if (isMobile()) { setPane(''); setQuant(false) } setLedger(!ledger) }
  const currentFeed = feed?.ticker === ticker ? feed : null
  const replayControl = useState({ key: '', count: null, speed: 1, playing: false })
  const replayKey = [ticker, interval, period, currentFeed?.bars.length || 0].join(':')
  const cursor = replayControl[0].key === replayKey ? replayControl[0].count : null
  const quantFeed = cursor == null ? currentFeed : { ...currentFeed, bars: currentFeed.bars.slice(0, cursor) }

  const runOverlayWithCode = (nextCode = quantaCode) => {
    setScriptError('')
    try {
      const res = runDeterministicBacktest(nextCode, parseQuantaParams(nextCode), quantFeed?.bars || [], { interval })
      setScriptResult(res); setNotice(`Chiến lược chạy trên ${ticker}: ${res.metrics.totalReturnPct >= 0 ? '+' : ''}${res.metrics.totalReturnPct.toFixed(2)}% (${res.trades.length} lệnh).`)
    } catch (reason) { setScriptError(reason.message) }
  }

  const applyStudiesFromQuant = (ids) => {
    setStudies((cur) => [...new Set([...cur, ...ids])])
    setNotice('Đã bật chỉ báo trên biểu đồ: ' + ids.map((id) => id.toUpperCase()).join(', '))
  }

  const ledgerCount = (portfolio?.positions?.length || 0) + (desk?.pending?.length || 0)
  const primaryChart = (
    <PaperPriceChart replayControl={replayControl} replayKey={replayKey} active={studies} toggleStudy={(id) => setStudies((c) => c.includes(id) ? c.filter((s) => s !== id) : [...c, id])} key={interval} accountId={accountId} ticker={ticker} interval={interval} feed={currentFeed} chartError={chartError} quote={quote?.price}
      pending={desk?.pending} basis={position?.avg_cost} draftLimit={type === 'LO' ? Number(limit) : null} strategyMarkers={scriptResult?.markers}
      onTrade={openSide} onPickLimit={(p) => { setType('LO'); setLimit(String(p)); showPane('order') }} />
  )

  return (
    <section className="pt-terminal" ref={terminal} aria-label="Paper Trading" data-quant={quant} data-pane={pane || 'none'} data-ledger={ledger}>
      {quant && (
        <PaperQuantPanel key={sessionId + ticker + interval + (cursor == null ? 'live' : 'replay' + quantFeed.bars.at(-1)?.time)} replaying={cursor != null} sessionId={sessionId} ticker={ticker} interval={interval} feed={quantFeed} position={cursor == null ? position : null} cashBalance={cursor == null ? portfolio?.cash_balance : null}
          currentCode={quantaCode} metrics={cursor == null ? scriptResult?.metrics : null} onClose={() => setQuant(false)}
          onApplyStudies={applyStudiesFromQuant}
          onApplyStrategy={(dsl) => { setQuantaCode(dsl); showPane('script'); runOverlayWithCode(dsl) }}
          onApplyOrderIdea={cursor != null ? undefined : (idea) => { showPane('order'); setSide(idea.side === 'SELL' ? 'SELL' : 'BUY'); setType(idea.orderType || 'LO'); if (idea.limitPrice) setLimit(String(idea.limitPrice)) }} />
      )}
      <div className="pt-center">
        <SimLabHeader ticker={ticker} onChoose={onChoose} interval={interval} onInterval={onInterval} quantOpen={quant} onToggleQuant={toggleQuant}
          splitView={splitView} onToggleSplit={() => setSplitView((v) => !v)} onShare={onShare ? () => onShare({ studies }) : undefined} shareCopied={shareCopied}>
          <button type="button" className="pt-trade-top" onClick={() => showPane(pane === 'order' ? '' : 'order')} aria-expanded={pane === 'order'}><ArrowLeftRight size={14} /> Giao dịch</button>
        </SimLabHeader>
        {splitView ? (
          <div className="pt-split-charts">
            <div className="pt-primary-pane">{primaryChart}</div>
            <SimLabCompareChart primaryTicker={ticker} primaryInterval={interval} period={period} onClose={() => setSplitView(false)} />
          </div>
        ) : primaryChart}
        <SimLabRangeFooter period={period} onPeriod={onPeriod}>
          <button type="button" className="pt-journal-toggle" aria-expanded={ledger} onClick={toggleLedger}><BookOpen size={14} /> Sổ giao dịch{ledgerCount ? ` (${ledgerCount})` : ''}</button>
        </SimLabRangeFooter>
        {ledger && (
          <section className="pt-journal"><header className="pt-panel-head"><b>Sổ giao dịch</b><ChartTool icon={X} label="Đóng sổ giao dịch" onClick={() => setLedger(false)} /></header>
            {desk ? <PaperLedger desk={desk} ticker={ticker} onChoose={onChoose} onSell={(amt) => { showPane('order'); setSide('SELL'); setType('MP'); setSize(String(amt)); setNotice(''); requestAnimationFrame(() => quantityInput.current?.focus()) }} busy={busy}
              onOrderAction={(order, action) => act(() => (action === 'cancel' ? cancelMpOrder : recheckMpOrder)(sessionId, order.order_id))} /> : <p>Đang tải tài khoản…</p>}
          </section>
        )}
      </div>
      {pane && <PaperOrderSide onPaperLibrary={onPaperLibrary} pane={pane} ticker={ticker} desk={desk} portfolio={portfolio} position={position} held={held} quote={quote} feed={currentFeed}
        side={side} setSide={setSide} type={type} setType={setType} size={size} setSize={setSize} limit={limit} setLimit={setLimit}
        busy={busy} refreshing={refreshing} loadError={loadError} problem={problem} validSize={validSize} price={price} notional={notional} estFee={estFee}
        watch={watch} setWatch={setWatch} quantityInput={quantityInput} setNotice={setNotice} onClose={() => setPane('')} onSubmit={submit} onReload={reload}
        onChoose={onChoose} scriptCode={quantaCode} setScriptCode={setQuantaCode} scriptResult={scriptResult} scriptError={scriptError}
        onRunOverlay={() => runOverlayWithCode(quantaCode)} onClearOverlay={() => { setScriptResult(null); setScriptError('') }} onOpenStudio={() => onMode('studio')} />}
      <PaperDockBars pane={pane} quant={quant} ledger={ledger} refreshing={refreshing} busy={busy}
        showPane={showPane} toggleQuant={toggleQuant} toggleLedger={toggleLedger} onReload={reload}
        onFullscreen={async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await terminal.current.requestFullscreen() } catch { setNotice('Trình duyệt chưa hỗ trợ toàn màn hình.') } }}
        onChartFocus={() => { setPane(''); setQuant(false); setLedger(false) }} />
      {(loadError || notice) && <div className="pt-toast" role={loadError ? 'alert' : 'status'}>{loadError || notice}
        <button type="button" aria-label={loadError ? 'Tải lại tài khoản' : 'Đóng thông báo'} onClick={loadError ? reload : () => setNotice('')}>{loadError ? <RefreshCw size={14} /> : <X size={14} />}</button></div>}
    </section>
  )
}
