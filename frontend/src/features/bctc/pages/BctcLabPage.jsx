import SpecialistChat from '../../../shared/agentic/SpecialistChat'
import { useAccountId } from '../../../shared/auth/accountContext'
import { useWorkbookModel } from '../hooks/useWorkbookModel'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight, BookOpen, ChevronDown, ChevronLeft, ClipboardList,
  FileSpreadsheet, FileText, Maximize2, Minimize2, PanelRightClose,
  RefreshCw, Save, Search, Share2, SlidersHorizontal, Upload, X,
} from 'lucide-react'
import WorkbookTrends from './WorkbookTrends'

import RatioPracticeLab from './RatioPracticeLab'
import BctcAnalysisWorkspace from './BctcAnalysisWorkspace'
import { useFinancialWorkflow } from '../../../shared/context/FinancialWorkflowContext'
import {
  fetchCompanyFinancialWorkspace,
  runFinancialScenario,
  uploadFinancialStatement,
} from '../services/financialsApi'
import { WORKBOOK_FORMULAS as FORMULAS, checkWorkbookFormula } from '../utils/workbookFormula'
import { findRowWithAliases, periodLabel } from '../utils/statementMapper'
import { buildWorkbookSheet, formatNumber, mergedPeriodValues, numeric, periodKey, sourceMap, UNIT_LABELS } from '../utils/workbookSheet'
import { sourceLabel } from '../earnings-quality/model'
import './bctc-lab.css'

const WORKBOOK_TABS = [
  ['income', 'Kết quả kinh doanh'],
  ['balance', 'Cân đối kế toán'],
  ['cash_flow', 'Lưu chuyển tiền tệ'],
  ['ratios', 'Chỉ số'],
  ['model', 'Kịch bản'],
  ['notes', 'Ghi chú'],
]

function latestPeriod(workspace) {
  return workspace?.company?.latest_period || workspace?.statements?.income?.periods?.[0] || ''
}

function localWorkbookSessionId() {
  if (typeof window === 'undefined') return 'server-rendered'
  try {
    const storageKey = 'northstar:bctc:session'
    const stored = window.localStorage.getItem(storageKey)
    if (stored) return stored
    const generated = typeof window.crypto?.randomUUID === 'function'
      ? window.crypto.randomUUID()
      : `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    window.localStorage.setItem(storageKey, generated)
    return generated
  } catch {
    return 'local-fallback'
  }
}

function WorkbookTable({ workspace, sheet, tab, unit, selectedCell, onSelectCell, mode, scenarioResult }) {
  const [expanded, setExpanded] = useState(false)
  const { periods, rows, rawRows, resolveRow } = sheet
  const visibleRows = expanded ? [...rows, ...rawRows.map(resolveRow)] : rows
  if (!periods.length) return <div className="bcl-empty"><FileSpreadsheet size={22} /><strong>Chưa có kỳ báo cáo</strong><span>Hãy tải dữ liệu hoặc chọn một doanh nghiệp khác.</span></div>
  return <>
    <div className="bcl-table-scroll" role="region" aria-label="Bảng số liệu theo kỳ" tabIndex={0}>
      <table className="bcl-table" style={{ '--periods': periods.length }}>
        <caption className="bcl-sr-only">{WORKBOOK_TABS.find(([key]) => key === tab)?.[1]}</caption>
        <thead><tr><th scope="col">Chỉ tiêu<small className="bcl-partial">{UNIT_LABELS[unit]}</small></th>{periods.map(period =>
          <th scope="col" key={period}>{periodLabel(period)}
            {mode !== 'actual' && periodKey(scenarioResult?.base?.period) === periodKey(period) &&
              <small className="bcl-partial">Dự phóng</small>}
            {workspace.controls?.partial_year_quarters?.[period] && <small className="bcl-partial">
              {workspace.controls.partial_year_quarters[period].map(q => 'Q' + q).join(', ')}
            </small>}
          </th>
        )}</tr></thead><tbody>
    {visibleRows.map(({ key, label, metricUnit, emphasis, values }) => {
      return <tr key={key} className={emphasis ? 'is-emphasis' : ''}>
        <th scope="row">{label}</th>
        {periods.map((period) => {
          const cellKey = `${key}:${period}`
          const selected = selectedCell === cellKey
          const value = values.get(period)
          return <td key={period} className={selected ? 'is-selected' : ''}><button type="button" onClick={() => onSelectCell(cellKey, key, label, period, value, metricUnit)} aria-label={`${label} ${period}`} aria-pressed={selected} title={[`${label} · ${periodLabel(period)}`, metricUnit === 'VND' ? UNIT_LABELS[unit] : metricUnit, workspace.data_provenance?.period_sources?.[period] || workspace.data_provenance?.provider, workspace.data_provenance?.period_fetched_at?.[period] || workspace.data_provenance?.fetched_at, value == null && 'Nguồn chưa cung cấp giá trị cho kỳ này'].filter(Boolean).join(' · ')}>{formatNumber(value, unit, metricUnit)}</button></td>
        })}
      </tr>
    })}
  </tbody></table></div>
  <footer className="bcl-table-foot">
    {rawRows.length > 0 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Thu gọn khoản mục' : `Thêm ${rawRows.length} khoản mục`} <ChevronDown size={14} /></button>}
    <span>Chọn một ô để xem chi tiết.</span><span>— Chưa có số liệu</span>
  </footer></>
}

function TutorPanel({ workspace, selected, projection, formula, onFormulaChange, onClose, unit }) {
  const expected = FORMULAS[selected.key] || selected.key.toUpperCase()
  const readOperand = key => {
    if (!selected.period) return null
    if (projection && Object.hasOwn(projection, key)) return numeric(projection[key])
    if (key === selected.key) return numeric(selected.value)
    const trend = workspace?.trend?.series?.find(series => series.key === key)
    const rows = Object.values(workspace?.statements || {})
      .map(statement => findRowWithAliases(sourceMap(statement), key)?.values)
    return mergedPeriodValues(trend?.values, ...rows).get(periodKey(selected.period)) ?? null
  }
  const { valid: formulaValid, value, message } = checkWorkbookFormula(selected.key, formula, readOperand)
  return <section className="bcl-inspector" aria-label="Chi tiết ô">
    <header className="bcl-section-title"><FileSpreadsheet size={18} /><h2>Chi tiết ô</h2>
      <button className="bcl-icon" type="button" aria-label="Đóng chi tiết ô" onClick={onClose}><PanelRightClose size={18} /></button>
    </header>
    <h3>{selected.label}</h3>
    <div className="bcl-reading">{formatNumber(selected.value, unit, selected.unit)} <small>{selected.unit === 'VND' ? UNIT_LABELS[unit] : ''}</small></div>
    <p className="bcl-muted">{workspace.company.ticker} · {periodLabel(selected.period, workspace.controls?.partial_year_quarters)}</p>
    <p className="bcl-muted">{sourceLabel(workspace.data_provenance?.period_sources?.[selected.period] || workspace.data_provenance?.provider)} · {workspace.data_provenance?.period_fetched_at?.[selected.period] || workspace.data_provenance?.fetched_at}</p>
    {selected.value == null && <p className="bcl-muted">Nguồn chưa cung cấp giá trị cho kỳ này.</p>}
    <div className="bcl-formula-card"><span>Công thức chuẩn</span><code>{expected}</code></div>
    <label className="bcl-formula-field">Công thức của bạn
      <input value={formula} spellCheck={false} onChange={e => onFormulaChange(e.target.value)} />
    </label>
    <div className={'bcl-result ' + (formulaValid ? 'is-valid' : 'is-invalid')} role="status">
      <strong>{message}</strong><span>Kết quả: {formatNumber(value, unit, selected.unit)}</span>
    </div>
    <details className="bcl-lesson"><summary>Cách đọc biên lợi nhuận ròng</summary>
      <p>Lấy lợi nhuận sau thuế chia cho doanh thu thuần cùng kỳ. Biên ròng 10% nghĩa là mỗi 100 đồng doanh thu tạo ra 10 đồng lợi nhuận sau thuế.</p>
    </details>
  </section>
}

function WhatIfPanel({ ticker, period, periods, coverage, onPeriodChange, scenario, setScenario, result, status, onRun }) {
  const fields = [
    ['revenueGrowthPct', 'Tăng trưởng doanh thu'], ['grossMarginPct', 'Biên lợi nhuận gộp'],
    ['taxRatePct', 'Thuế suất'], ['operatingExpenseGrowthPct', 'Tăng trưởng chi phí hoạt động'],
  ]
  return <section className="bcl-whatif">
    <div className="bcl-model-base"><h3>Giả định cho {ticker}</h3>
      <label>Kỳ cơ sở <select value={period} onChange={e => onPeriodChange(e.target.value)}>
        {periods.map(p => <option key={p} value={p}>{periodLabel(p, coverage)}</option>)}
      </select></label></div>
    <form id="bcl-scenario" onSubmit={e => { e.preventDefault(); onRun() }}>
      {fields.map(([key, label]) => <label key={key}>{label}
        <span><input aria-label={label} type="number" min={['taxRatePct','grossMarginPct'].includes(key) ? 0 : -100} max={['taxRatePct','grossMarginPct'].includes(key) ? 100 : 500} step="0.1" value={scenario[key]}
          onChange={e => { const value = e.target.value; setScenario(current => ({ ...current, [key]: value })) }} />%</span>
      </label>)}
      <button className="bcl-action" type="submit" disabled={status === 'loading'}>{status === 'loading' ? 'Đang tính…' : 'Tính kịch bản'}</button>
    </form>
    {result && <p className="bcl-model-result">Lợi nhuận sau thuế dự phóng <strong>{formatNumber(result.scenario.net_income, 'billion', 'VND')} tỷ đồng</strong>
      {result.warnings?.[0] && <span>{result.warnings[0]}</span>}</p>}
  </section>
}


export default function BctcLabPage(props) {
  const workflow = useFinancialWorkflow()
  const [tickerParam] = useState(() => new URLSearchParams(window.location.search).get('ticker') || '')
  const linkedTicker = /^[A-Za-z0-9]{1,10}$/.test(tickerParam) ? tickerParam : ''
  const effectiveInitial = (linkedTicker || workflow.activeTicker || props.initialTicker || 'HPG').toUpperCase()
  const scopeKey = `${props.sessionId || ''}:${effectiveInitial}`
  const viewport = useRef(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    const sync = () => setFullscreen((document.fullscreenElement || document.webkitFullscreenElement) === viewport.current)
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
    }
  }, [])

  async function toggleFullscreen() {
    const element = viewport.current
    if (expanded) { setExpanded(false); return }
    if ((document.fullscreenElement || document.webkitFullscreenElement) === element) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen
      try { await exit.call(document) } catch { /* fullscreenchange tracks the actual state. */ }
      return
    }
    const enter = element.requestFullscreen || element.webkitRequestFullscreen
    if (enter) {
      try { await enter.call(element); return } catch { /* Use the in-page view if the browser declines. */ }
    }
    setExpanded(true)
  }
  const active = fullscreen || expanded
  const label = active ? 'Thoát toàn màn hình' : 'Toàn màn hình'
  const fullscreenButton = <button type="button" className="bcl-fullscreen-toggle" onClick={toggleFullscreen}
    title={label} aria-label={label} aria-pressed={active}>
    {active ? <Minimize2 size={17} /> : <Maximize2 size={17} />}<span>{label}</span>
  </button>
  return <div ref={viewport} className={`bcl-viewport${expanded ? ' is-expanded' : ''}`}
    onKeyDown={e => { if (active && e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); void toggleFullscreen() } }}>
    <BctcLabWorkspace key={scopeKey} {...props} effectiveInitial={effectiveInitial} fullscreenButton={fullscreenButton} />
  </div>
}

function BctcLabWorkspace({ initialTicker = 'HPG', effectiveInitial, onBack, sessionId, fullscreenButton }) {
  const accountId = useAccountId()
  const [tickerInput, setTickerInput] = useState(effectiveInitial || initialTicker)
  const [ticker, setTicker] = useState(effectiveInitial || initialTicker)
  const [periodMode, setPeriodMode] = useState('year')
  const [unit, setUnit] = useState('billion')
  const [workspace, setWorkspace] = useState(null)
  const [status, setStatus] = useState('loading')
  const [loadNonce, setLoadNonce] = useState(0)
  const [error, setError] = useState('')
  const [activeView, setActiveView] = useState('workbook')
  const [inspect, setInspect] = useState(false)
  const [selectedCell, setSelectedCell] = useState('')
  const [selected, setSelected] = useState({ key: 'net_margin_pct', label: 'Biên lợi nhuận ròng', period: '', value: null, unit: '%' })
  const [mode, setMode] = useState('actual')
  const [scenarioPeriod, setScenarioPeriod] = useState('')
  const [scenarioResult, setScenarioResult] = useState(null)
  const [scenarioStatus, setScenarioStatus] = useState('idle')
  const [notice, setNotice] = useState('')
  const [modelSessionId] = useState(localWorkbookSessionId)
  const workbook = useWorkbookModel(ticker, sessionId || modelSessionId, accountId)
  const { active_tab: activeTab, setActiveTab, formula, setFormula, assumptions: scenario, setScenario, notes, setNotes } = workbook
  const uploadRef = useRef(null)
  const inspectorRef = useRef(null)
  const toolsRef = useRef(null)
  const refreshRequest = useRef(false)
  const scenarioRequest = useRef(0)

  useEffect(() => {
    const close = e => {
      if (toolsRef.current?.open && !toolsRef.current.contains(e.target)) toolsRef.current.open = false
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchCompanyFinancialWorkspace(ticker, { periodMode, limit: 20, refresh: refreshRequest.current })
      .then((payload) => { if (!cancelled) { refreshRequest.current = false; setWorkspace(payload); setStatus('ready'); setError(''); setScenarioResult(null); setMode('actual') } })
      .catch((reason) => { if (!cancelled) { setStatus('error'); setError(reason.message || 'Không tải được dữ liệu BCTC.') } })
    return () => { cancelled = true }
  }, [ticker, periodMode, loadNonce])

  const period = scenarioPeriod || latestPeriod(workspace)

  function closeInspector(restoreFocus = false) {
    setInspect(false)
    if (restoreFocus) document.querySelector('.bcl-table td.is-selected button')?.focus()
  }

  function selectCell(cellKey, key, label, cellPeriod, value, metricUnit) {
    setSelectedCell(cellKey)
    setSelected({ key, label, period: cellPeriod, value, unit: metricUnit })
    setFormula(`=${(FORMULAS[key] || key).toUpperCase()}`)
    setInspect(true)
    if (window.matchMedia('(max-width: 940px)').matches) {
      requestAnimationFrame(() => inspectorRef.current?.focus())
    }
  }

  function resetSelection() {
    setInspect(false)
    setSelectedCell('')
    setSelected(current => ({ ...current, period: '', value: null }))
  }

  function changeData() {
    resetSelection()
    setScenarioPeriod('')
    scenarioRequest.current++
    setScenarioStatus('idle')
    setScenarioResult(null)
    setMode('actual')
    setStatus('loading')
    setError('')
    setNotice('')
    refreshRequest.current = false
  }

  function refreshData() {
    changeData()
    refreshRequest.current = true
    setLoadNonce(value => value + 1)
  }

  function submitTicker(event) {
    event.preventDefault()
    const symbol = tickerInput.trim().toUpperCase()
    if (!/^[A-Z0-9][A-Z0-9._-]{0,19}$/.test(symbol)) {
      setNotice('Nhập mã doanh nghiệp gồm chữ, số, dấu chấm, gạch ngang hoặc gạch dưới.')
      return
    }
    if (symbol !== ticker) { changeData(); setTicker(symbol) }
    else if (status === 'error') refreshData()
    const url = new URL(window.location.href)
    url.searchParams.set('ticker', symbol)
    window.history.replaceState(window.history.state, '', url)
  }

  async function saveModel() {
    try { const message = await workbook.save(); if (message) setNotice(message) }
    catch (reason) { setNotice(reason.message || 'Không thể lưu workbook.') }
  }

  async function shareModel() {
    const url = window.location.href
    try { await navigator.clipboard.writeText(url); setNotice('Đã sao chép liên kết BCTC Lab.') } catch { setNotice(url) }
  }

  async function runScenario(targetMode = 'scenario') {
    const request = ++scenarioRequest.current
    setScenarioStatus('loading')
    setNotice('')
    try {
      const result = await runFinancialScenario(ticker, { period, revenueGrowthPct: scenario.revenueGrowthPct, grossMarginPct: scenario.grossMarginPct, taxRatePct: scenario.taxRatePct, operatingExpenseGrowthPct: scenario.operatingExpenseGrowthPct })
      if (request !== scenarioRequest.current) return
      resetSelection(); setScenarioResult(result); setScenarioStatus('ready'); setMode(targetMode)
    } catch (reason) { if (request !== scenarioRequest.current) return; setScenarioStatus('error'); setNotice(reason.message || 'Không chạy được scenario.') }
  }

  async function handleUpload(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setNotice('Đang kiểm tra file dữ liệu…')
    try {
      const payload = await uploadFinancialStatement({ file, ticker })
      setNotice(payload?.message || 'Đã nhận file. Hãy làm mới dữ liệu để xem bản chuẩn hóa.')
    } catch (reason) { setNotice(reason.message || 'Không thể tải file dữ liệu.') }
    event.target.value = ''
  }

  const ready = status === 'ready'
  const coverage = workspace?.controls?.partial_year_quarters || {}
  const [linkedTab, setLinkedTab] = useState(() => new URLSearchParams(window.location.search).get('tab'))
  const currentTab = WORKBOOK_TABS.find(([key]) => key === (linkedTab || activeTab)) || WORKBOOK_TABS[0]
  const tab = currentTab[0]
  const isModel = tab === 'model'
  const isNotes = tab === 'notes'
  const sheet = useMemo(() => ready ? buildWorkbookSheet(workspace, tab, mode, scenarioResult) : null,
    [ready, workspace, tab, mode, scenarioResult])
  const periods = sheet?.periods || []
  function chooseTab(key) {
    if (isModel && key !== 'model' && scenarioStatus === 'loading') {
      scenarioRequest.current++
      setScenarioStatus('idle')
    }
    setLinkedTab(null)
    setActiveTab(key)
    const url = new URL(window.location.href)
    url.searchParams.set('tab', key)
    window.history.replaceState(window.history.state, '', url)
    resetSelection()
    setMode(key === 'model' && scenarioResult ? 'scenario' : 'actual')
  }
  const selectReport = e => chooseTab(e.target.value)

  const chatPeriod = selectedCell ? selected.period : (ready ? periods[0] || '' : '')
  const chatButton = <SpecialistChat agent="bctc" sessionId={sessionId}
    context={{ticker,period_mode:periodMode,period:chatPeriod,metric:selectedCell ? selected.key : '',scenario:mode !== 'actual'}}
    caption={[ticker,chatPeriod,selectedCell && selected.label].filter(Boolean).join(' · ')}/>
  if (activeView !== 'workbook') return <div className={activeView === 'practice' ? 'bcl-practice-view' : 'bcl-analysis-view'}>
    <div className="bcl-subview-tools"><button type="button" className="bcl-return" onClick={() => setActiveView('workbook')}><ChevronLeft size={16} /> Về bảng số liệu</button>{activeView === 'practice' && chatButton}{fullscreenButton}</div>
    {activeView === 'practice' ? <RatioPracticeLab workspace={workspace} /> : <BctcAnalysisWorkspace sessionId={sessionId} initialTicker={ticker} onBack={onBack} />}
  </div>

  return <main className="bctc-lab-page">
    <div className="bcl-frame">
      <header className="bcl-heading">
        <div className="bcl-heading-text"><FileSpreadsheet size={25} /><h1>Báo cáo tài chính</h1></div>
        {fullscreenButton}
        <div className="bcl-head-tools">
          {chatButton}
          <form className="bcl-search" onSubmit={submitTicker} role="search" aria-label="Tra cứu doanh nghiệp">
            <Search size={16} /><input id="bcl-ticker" aria-label="Mã doanh nghiệp" placeholder="Mã cổ phiếu" value={tickerInput} maxLength={20}
              autoComplete="off" spellCheck={false} onChange={e => setTickerInput(e.target.value.toUpperCase())} />
            <button type="submit" aria-label="Tra cứu mã doanh nghiệp" title="Tra cứu mã doanh nghiệp"><ArrowRight size={16} /></button>
          </form>
          <button className="bcl-action bcl-save" type="button" onClick={saveModel}
            disabled={workbook.loading || workbook.saving || Boolean(workbook.error) || workbook.conflict}>
            <Save size={16} />{workbook.saving ? 'Đang lưu…' : 'Lưu'}
          </button>
          <details className="bcl-tools" ref={toolsRef} onKeyDown={e => {
            if (e.key === 'Escape' && toolsRef.current.open) { e.preventDefault(); toolsRef.current.open = false; toolsRef.current.querySelector('summary').focus() }
          }}>
            <summary aria-label="Công cụ" title="Công cụ"><SlidersHorizontal size={16} /><span>Công cụ</span><ChevronDown size={13} /></summary>
            <div className="bcl-tool-list" onClick={() => { toolsRef.current.open = false; toolsRef.current.querySelector('summary').focus() }}>
              <button type="button" onClick={refreshData} disabled={status === 'loading'}><RefreshCw size={16} /> Làm mới dữ liệu</button>
              <button type="button" onClick={() => uploadRef.current?.click()}><Upload size={16} /> Nhập tệp BCTC</button>
              <button type="button" onClick={shareModel}><Share2 size={16} /> Sao chép liên kết</button>
            </div>
          </details>
          <input ref={uploadRef} type="file" hidden accept=".csv,text/csv" onChange={handleUpload} />
        </div>
      </header>

      <div className="bcl-navigation" role="group" aria-label="Nội dung workbook">
        {WORKBOOK_TABS.map(([key, label]) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => chooseTab(key)}>
          {key === 'model' && <SlidersHorizontal size={15} />}{key === 'notes' && <FileText size={15} />}{label}
        </button>)}
      </div>

      {workbook.restoredDraft && <p className="bcl-notice" role="status">Đã khôi phục bản nháp trên thiết bị. Bấm Lưu để đồng bộ.</p>}
      {workbook.conflict && <div className="bcl-notice" role="alert">Bản máy chủ đã thay đổi.
        <button type="button" onClick={() => { if (window.confirm('Bỏ bản nháp và dùng bản máy chủ?')) workbook.resolveConflict(false) }}>Dùng bản máy chủ</button>
        <button type="button" onClick={() => workbook.resolveConflict(true)}>Giữ bản nháp</button>
      </div>}
      {workbook.error && <p className="bcl-notice" role="alert">{workbook.error}</p>}
      {notice && <div className="bcl-notice" role="status">{notice}<button className="bcl-icon" type="button" aria-label="Đóng thông báo" onClick={() => setNotice('')}><X size={15} /></button></div>}
      {error && <div className="bcl-notice" role="alert">{error}<button type="button" onClick={refreshData}>Thử lại</button></div>}

      <div className={inspect && ready ? "bcl-layout has-inspector" : "bcl-layout"}>
        <section className="bcl-ledger" aria-labelledby="bcl-sheet-title">
          <header className="bcl-ledger-head">
            <div className="bcl-instrument">
              <div className="bcl-symbol">{ticker}</div>
              <div className="bcl-sheet-ident"><h2 id="bcl-sheet-title">{currentTab[1]}</h2>
                <label className="bcl-mobile-select"><span className="bcl-sr-only">Nội dung workbook</span>
                  <select value={tab} onChange={selectReport}>{WORKBOOK_TABS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
                </label>
                <p>{ready && workspace.company?.name !== ticker ? workspace.company?.name + ' · ' : ''}
                  {periods.length ? `${periods.length} kỳ · ${periodLabel(periods.at(-1))} – ${periodLabel(periods[0], coverage)}` : 'Kỳ báo cáo'}</p></div>
            </div>
            {!isNotes && <div className="bcl-data-options">
              <div className="bcl-segments" role="group" aria-label="Kỳ báo cáo">
                {[['year', 'Năm'], ['quarter', 'Quý']].map(([key,label]) => <button type="button" key={key} aria-pressed={periodMode === key}
                  onClick={() => { if (key !== periodMode) { changeData(); setPeriodMode(key) } }}>{label}</button>)}
              </div>
              <select aria-label="Đơn vị hiển thị" value={unit} onChange={e => setUnit(e.target.value)}>
                {Object.entries(UNIT_LABELS).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>}
          </header>
          {status === 'loading' && <div className="bcl-loading" role="status"><RefreshCw size={16} /> Đang tải báo cáo {ticker}…</div>}
          {ready && (isNotes
            ? <div className="bcl-notes"><label htmlFor="bcl-notes">Ghi chú cho {ticker}</label>
                <textarea id="bcl-notes" disabled={workbook.loading} rows={9} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Ghi lại chỉ tiêu, kỳ báo cáo và nhận định của bạn…" />
                <small>Bấm Lưu để giữ ghi chú cùng workbook.</small></div>
            : <>
              {isModel && <WhatIfPanel ticker={ticker} period={period} periods={periods} coverage={coverage} onPeriodChange={p => {
                scenarioRequest.current++; resetSelection(); setScenarioPeriod(p); setScenarioResult(null); setMode('actual'); setScenarioStatus('idle')
              }} scenario={scenario} setScenario={update => {
                scenarioRequest.current++; setScenario(update); setScenarioResult(null); setScenarioStatus('idle'); setMode('actual'); resetSelection()
              }} result={scenarioResult} status={scenarioStatus} onRun={runScenario} />}
              {isModel && scenarioResult && <div className="bcl-model-switch"><span>Dữ liệu trong bảng</span>
                <div className="bcl-segments" role="group" aria-label="Chế độ dữ liệu">{[['actual','Số báo cáo'],['scenario','Dự phóng']].map(([key,label]) =>
                  <button key={key} type="button" aria-pressed={mode === key} onClick={() => { resetSelection(); setMode(key) }}>{label}</button>)}</div></div>}
              <WorkbookTable key={ticker + tab + periodMode} workspace={workspace} sheet={sheet} tab={tab} unit={unit} selectedCell={selectedCell}
                onSelectCell={selectCell} mode={isModel ? mode : 'actual'} scenarioResult={scenarioResult} />
            </>)}
        </section>

        {ready && inspect && selected.period && <aside className="bcl-side" aria-label="Phân tích báo cáo" ref={inspectorRef} tabIndex={-1}>
          <TutorPanel workspace={workspace} selected={selected} formula={formula} onFormulaChange={setFormula} unit={unit}
            projection={isModel && mode !== 'actual' && scenarioResult?.base?.period === selected.period ? scenarioResult.scenario : null}
            onClose={() => closeInspector(true)} />
        </aside>}
        {ready && periods.length > 0 && <WorkbookTrends key={ticker + periodMode} sheet={sheet} tab={tab} unit={unit}
          coverage={coverage} projectedPeriod={isModel && mode !== 'actual' ? scenarioResult?.base?.period : null} />}
      </div>
      {ready && <nav className="bcl-links" aria-label="Phân tích và thực hành">
        <button type="button" onClick={() => setActiveView('analysis')}><ClipboardList size={17} /> Báo cáo chi tiết <ArrowRight size={15} /></button>
        <button type="button" onClick={() => setActiveView('practice')}><BookOpen size={17} /> Bài tập thực hành <ArrowRight size={15} /></button>
      </nav>}
    </div>
  </main>
}
