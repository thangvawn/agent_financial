import { useEffect, useRef, useState } from 'react'
import { X, Play, SlidersHorizontal, Library, ChartNoAxesCombined, CandlestickChart, Workflow, Save, ArrowUpRight, History } from 'lucide-react'
import SimLabTearsheet from './SimLabTearsheet'
import BacktestPricePreview from './BacktestPricePreview'
import { periodDate } from '../../utils/backtestReport'
import '../styles/backtest-desk.css'
import SimLabVisualBuilder from './SimLabVisualBuilder'
import { DEFAULT_RULES, VISUAL_MODELS, visualBacktestCode } from '../../utils/visualBacktest'
import { POPULAR_TICKERS } from '../../content/simulationTickers'
import {
  workspaceRequest,
  money,
  backtestDates,
  workspaceRequestId,
} from '../../services/strategyWorkspaceApi'

export default function StrategyVersionDialog({
  onResearch,
  initialLibrary,
  design,
  startVisual,
  onReport,
  sessionId,
  code,
  ticker,
  interval,
  feed,
  baseVersion,
  savedTest,
  onLoad,
  onLoadVersion,
  onClose,
  onLegacy,
  onActivate,
}) {
  const title = code.match(/^\s*strategy\s+"([^"]+)"/m)?.[1] || 'Chiến lược mới'
  const [tab, setTab] = useState(initialLibrary ? 'library' : 'run')
  const [model, setModel] = useState(startVisual ? 'ema_cross' : 'current')
  const [rules, setRules] = useState(DEFAULT_RULES)
  const [draftCode, setDraftCode] = useState(code)
  const [symbol, setSymbol] = useState(ticker)
  const [name, setName] = useState(startVisual ? VISUAL_MODELS.ema_cross : baseVersion?.name || title)
  const changeModel = (value) => {
    if (name === (VISUAL_MODELS[model] || baseVersion?.name || title))
      setName(VISUAL_MODELS[value] || baseVersion?.name || title)
    setModel(value)
  }
  const strategyCode = () => (model === 'current' ? draftCode : visualBacktestCode(model, rules))

  const [start, setStart] = useState(() => backtestDates(feed, savedTest?.manifest).start)
  const [end, setEnd] = useState(() => backtestDates(feed, savedTest?.manifest).end)
  const [capital, setCapital] = useState(savedTest?.manifest.capital || 100000000)
  const [slip, setSlip] = useState(savedTest?.manifest.assumptions.slippageBps ?? 0)
  const [newFamily, setNewFamily] = useState(Boolean(startVisual && baseVersion))
  const [library, setLibrary] = useState(null)
  const [libraryError, setLibraryError] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(
    !design && savedTest?.version.code === code && savedTest.version.ticker === ticker && interval === '1d'
      ? savedTest
      : null,
  )
  const [paperCapital, setPaperCapital] = useState(savedTest?.manifest.capital || 100000000)
  const requests = useRef({})
  const running = useRef(false)
  const controller = useRef(null)
  const dialog = useRef(null)
  const setupForm = useRef(null)
  const heading = useRef(null)
  useEffect(() => {
    const body = dialog.current?.querySelector('.pt-modal-body')
    if (body) body.scrollTop = 0
    if (selected && tab === 'run') heading.current?.focus({ preventScroll: true })
  }, [selected, tab])
  useEffect(() => {
    const el = dialog.current
    const opener = document.activeElement
    el.showModal()
    const abort = new AbortController()
    controller.current = abort
    workspaceRequest(sessionId, 'library', undefined, abort.signal)
      .then(setLibrary)
      .catch((e) => {
        if (!abort.signal.aborted) setLibraryError(e.message)
      })
    return () => {
      abort.abort()
      el.close()
      if (opener?.isConnected) opener.focus()
    }
  }, [sessionId])
  async function perform(task) {
    if (running.current) return
    running.current = true
    setPending(true)
    setError('')
    try {
      await task(controller.current.signal)
    } catch (e) {
      if (!controller.current.signal.aborted) setError(e.message)
    } finally {
      running.current = false
      setPending(false)
    }
  }
  function requestId(payload) {
    const signature = JSON.stringify(payload)
    return (requests.current[signature] ||= workspaceRequestId())
  }
  function openTest(data, fromLibrary = false) {
    setSymbol(data.version.ticker)
    setDraftCode(data.version.code)
    if (fromLibrary) setModel('current')
    setName(data.version.name)
    setStart(data.manifest.requested_start)
    setEnd(data.manifest.requested_end)
    setCapital(data.manifest.capital)
    setSlip(data.manifest.assumptions.slippageBps)
    setSelected(data)
    setPaperCapital(data.manifest.capital)
    setTab('run')
    onLoad(data)
  }
  function selectMonths(months) {
    if (!end) return
    const first = new Date(end + 'T00:00:00Z')
    const day = first.getUTCDate()
    // Clamp Mar 31 minus one month to the last day of February.
    first.setUTCDate(1)
    first.setUTCMonth(first.getUTCMonth() - months + 1, 0)
    first.setUTCDate(Math.min(day, first.getUTCDate()))
    setStart(first.toISOString().slice(0, 10))
    setError('')
  }
  function save(event) {
    event.preventDefault()
    perform(async (signal) => {
      const payload = {
        name: name.trim(),
        ticker: symbol,
        code: strategyCode(),
        start,
        end,
        capital: Number(capital),
        slippage_bps: Number(slip),
        base_version: newFamily ? null : baseVersion?.id || null,
      }
      const data = await workspaceRequest(
        sessionId,
        'backtests',
        { ...payload, request_id: requestId(payload) },
        signal,
      )
      openTest(data)
      setNewFamily(false)
      setLibrary(await workspaceRequest(sessionId, 'library', undefined, signal))
    })
  }
  function saveOnly() {
    perform(async (signal) => {
      const payload = {
        name: name.trim(),
        ticker: symbol,
        code: strategyCode(),
        base_version: newFamily ? null : baseVersion?.id || null,
      }
      const version = await workspaceRequest(
        sessionId,
        'versions',
        { ...payload, request_id: requestId(payload) },
        signal,
      )
      onLoadVersion(version)
      setNewFamily(false)
      setLibrary(await workspaceRequest(sessionId, 'library', undefined, signal))
      setTab('library')
    })
  }
  function activate(event) {
    event.preventDefault()
    perform(async (signal) => {
      const payload = { backtest_id: selected.id, capital: Number(paperCapital) }
      const item = await workspaceRequest(
        sessionId,
        'sessions',
        { ...payload, request_id: requestId(payload) },
        signal,
      )
      onActivate(item.id)
    })
  }
  return (
    <dialog
      className={'pt-modal strategy-dialog bt-desk' + (selected && tab === 'run' ? ' strategy-results' : '')}
      ref={dialog}
      aria-labelledby="backtest-dialog-title"
      onKeyDown={(e) => {
        if (e.key === 'F5' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
          e.preventDefault()
          if (!pending && !selected && tab === 'run') setupForm.current?.requestSubmit()
        }
      }}
      onCancel={(e) => {
        if (pending) e.preventDefault()
        else onClose()
      }}
    >
      <header className="pt-modal-head">
        <div className="bt-desk-title">
          <span className="bt-desk-icon" aria-hidden="true"><ChartNoAxesCombined size={23} /></span>
          <div><span className="bt-context">Simulation Lab</span><h3 id="backtest-dialog-title" tabIndex={-1} ref={heading}>
          {tab === 'library' ? 'Thư viện phiên bản' : selected ? 'Kết quả backtest' : 'Thiết kế backtest'}
        </h3></div></div>
        <button
          type="button"
          className="pt-modal-close"
          disabled={pending}
          onClick={onClose}
          aria-label="Đóng"
        >
          <X size={16} />
        </button>
      </header>
      <nav className="strategy-tabs" aria-label="Kho chiến lược">
        <button type="button" aria-pressed={tab === 'run'} disabled={pending} onClick={() => setTab('run')}>
          <SlidersHorizontal size={15} /> Chiến lược hiện tại
        </button>
        <button
          type="button"
          aria-pressed={tab === 'library'}
          disabled={pending}
          onClick={() => setTab('library')}
        >
          <Library size={15} /> Thư viện phiên bản
        </button>
      </nav>
      <div className="pt-modal-body">
        {error && !(tab === 'run' && !selected) && (
          <p role="alert" className="paper-loss">
            {error}
          </p>
        )}
        {tab === 'run' &&
          (selected ? (
            <>
              <header className="bt-result-title">
                <div><span className="bt-ticker">{selected.version.ticker} · 1D</span>
                  <h3>{selected.version.name} <small>v{selected.version.version}</small></h3>
                  <p>{periodDate(selected.manifest.start)} – {periodDate(selected.manifest.end)} · {selected.manifest.bar_count} nến · {selected.manifest.source}</p>
                </div>
                <button type="button" className="pt-btn-ghost" disabled={pending} onClick={() => setSelected(null)}>
                  <SlidersHorizontal size={14} /> Backtest khoảng khác
                </button>
              </header>
              {selected.manifest.research_id && <p className="performance-assumptions">AutoQuant · Kết quả ngoài mẫu. Chỉ báo dùng {selected.manifest.warmup_bar_count} nến trước kỳ để khởi tạo.</p>}
              <SimLabTearsheet key={selected.id} result={selected.result} capital={selected.manifest.capital}/>
              <details className="performance-assumptions"><summary>Giả định khớp lệnh</summary>
                <p>Vốn ban đầu {money(selected.manifest.capital)} ₫ · Phí mua 0,15% · Bán 0,25% · Trượt giá {selected.manifest.assumptions.slippageBps} bp · Khớp mở cửa · {selected.manifest.assumptions.dailyV2 ? 'Bán sớm nhất sáng T+3, cần có khối lượng' : 'T+2 theo bản lưu'}</p>
              </details>
              <div className="strategy-actions">
                <button type="button" className="pt-btn-ghost" disabled={pending} onClick={onResearch}>Mở AutoQuant</button>
                <button
                  className="pt-btn-ghost"
                  onClick={() => {
                    onLoad(selected)
                    onClose()
                  }}
                >
                  Mở trên biểu đồ
                </button>
                <button
                  type="button"
                  className="pt-btn-primary"
                  onClick={() => {
                    onReport(selected)
                    onClose()
                  }}
                >
                  Xem báo cáo backtest
                </button>
              </div>
              <form onSubmit={activate} className="strategy-form bt-paper-form">
                <label>
                  Vốn giấy riêng (đồng)
                  <input
                    type="number"
                    min="1"
                    max="10000000000000"
                    required
                    value={paperCapital}
                    onChange={(e) => setPaperCapital(e.target.value)}
                  />
                </label>
                <button className="pt-btn-primary" disabled={pending}>
                  Chạy paper phiên bản này
                </button>
              </form>
            </>
          ) : (
            <form id="bt-setup" ref={setupForm} className="strategy-form bt-setup" onSubmit={save} onChange={() => { if (error) setError('') }}>
              <fieldset className="bt-config-column" disabled={pending} aria-label="Chiến lược">
                <div className="bt-section-head"><h4 className="bt-section-title"><Workflow size={17}/> Quy tắc chiến lược</h4>
                  <button className="bt-market-jump" type="button" onClick={() => dialog.current?.querySelector('#bt-symbol')?.focus()}>Dữ liệu và vốn ↓</button>
                </div>
                <SimLabVisualBuilder model={model} onModel={changeModel} values={rules} onValues={setRules}
                  code={draftCode} onCode={setDraftCode}/>
                <label className="bt-strategy-name">Tên chiến lược
                  <input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
                </label>
              {baseVersion && (
                <label>
                  <input
                    type="checkbox"
                    checked={newFamily}
                    onChange={(e) => setNewFamily(e.target.checked)}
                  />{' '}
                  Lưu thành chiến lược độc lập
                </label>
              )}
              </fieldset>
              <fieldset className="bt-market-column" disabled={pending} aria-label="Dữ liệu và vốn">
                <h4 className="bt-section-title"><CandlestickChart size={17}/> Dữ liệu và vốn <small>Nến ngày · 1D</small></h4>
                <label>
                  Mã cổ phiếu
                  <select id="bt-symbol" value={symbol} onChange={(e) => setSymbol(e.target.value)}>
                    {[...new Set([symbol, ...POPULAR_TICKERS])]
                      .filter((t) => t !== 'VNINDEX' || t === symbol)
                      .map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                  </select>
                </label>
                <BacktestPricePreview symbol={symbol} start={start} end={end} feed={feed}/>
                <div className="bt-periods" role="group" aria-label="Chọn nhanh khoảng thời gian">
                  <span>Khoảng chạy</span>
                  {[[6, '6 tháng'], [12, '1 năm'], [24, '2 năm']].map(([months, label]) =>
                    <button key={months} type="button" disabled={!end} title={'Lấy ' + label + ' tính đến ngày kết thúc'} onClick={() => selectMonths(months)}>{label}</button>
                  )}
                </div>
              <div className="strategy-pair">
                <label>
                  Từ ngày
                  <input
                    type="date"
                    required
                    value={start}
                    max={end}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </label>
                <label>
                  Đến ngày
                  <input
                    type="date"
                    required
                    value={end}
                    min={start}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </label>
              </div>
              <div className="strategy-pair">
                <label>
                  Vốn backtest (đồng)
                  <input
                    type="number"
                    required
                    min="1"
                    max="10000000000000"
                    value={capital}
                    onChange={(e) => setCapital(e.target.value)}
                  />
                </label>
                <label>
                  Trượt giá mỗi chiều (bp)
                  <input
                    type="number"
                    required
                    min="0"
                    max="1000"
                    step="any"
                    value={slip}
                    onChange={(e) => setSlip(e.target.value)}
                  />
                </label>
              </div>
              </fieldset>
            </form>
          ))}
        {tab === 'library' && (
          <>
            {!library && (libraryError ? <p role="alert" className="bt-form-error">{libraryError}</p> : <p>Đang tải phiên bản…</p>)}
            {library?.versions.length === 0 && <div className="bt-library-empty"><Library size={24}/><h4>Chưa có phiên bản đã lưu</h4><button type="button" className="pt-btn-ghost" onClick={() => setTab('run')}>Thiết kế backtest <ArrowUpRight size={14}/></button></div>}
            {library?.versions.map((v) => (
              <section className="strategy-version" key={v.id}>
                <h4>
                  {v.name} · v{v.version} · {v.ticker}
                </h4>
                <button
                  type="button"
                  className="pt-btn-ghost"
                  disabled={pending}
                  onClick={() => {
                    onLoadVersion(v)
                    onClose()
                  }}
                >
                  Mở trong Studio
                </button>
                {library.backtests
                  .filter((b) => b.version_id === v.id)
                  .map((b) => (
                    <button
                      className="pt-btn-ghost"
                      disabled={pending}
                      key={b.id}
                      onClick={() =>
                        perform(async (signal) =>
                          openTest(
                            await workspaceRequest(sessionId, 'backtests/' + b.id, undefined, signal),
                            true,
                          ),
                        )
                      }
                    >
                      {b.manifest.start} — {b.manifest.end} · {money(b.manifest.capital)} ₫
                    </button>
                  ))}
              </section>
            ))}
          </>
        )}
        {tab === 'library' && <button type="button" className="strategy-legacy" disabled={pending} onClick={onLegacy}>
          <History size={14}/> Bản lưu trên thiết bị
        </button>}
      </div>
      {tab === 'run' && !selected && <footer className="bt-desk-footer">
        {error && <p role="alert" className="bt-form-error">{error}</p>}
        <div className="bt-order-summary"><span>{model === 'current' ? 'Vốn backtest' : 'Phân bổ mục tiêu mỗi lệnh'}</span>
          <strong>{capital && (model === 'current' || rules.size) ? money(Number(capital) * (model === 'current' ? 1 : Number(rules.size) / 100)) + ' ₫' : '—'}</strong>
        </div>
        <div className="bt-footer-actions">
          <button type="button" className="pt-btn-ghost" disabled={pending || !name.trim()} onClick={saveOnly}>
            <Save size={15}/> Lưu phiên bản
          </button>
          <button type="submit" form="bt-setup" className="pt-btn-primary" disabled={pending}>
            <Play size={15}/> {pending ? 'Đang xử lý…' : 'Chạy backtest'}
          </button>
        </div>
      </footer>}
    </dialog>
  )
}
