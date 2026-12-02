import { useAccountId } from '../../../shared/auth/accountContext'
import { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react'
import { Maximize2, Minimize2 } from 'lucide-react'
import SimLabModeSwitch from './components/SimLabModeSwitch'
import { groupForMode, modeFromSearch, simulationModeHref } from '../content/simulationNavigation'
import './styles/simulation-navigation.css'
import TradingOfficeWorkspace from './components/TradingOfficeWorkspace'
import AutoQuantWorkspace from './components/AutoQuantWorkspace'
import QuantaStudioDesk from './components/QuantaStudioDesk'
import SimLabPaperDesk from './components/SimLabPaperDesk'
import StrategyVersionDialog from './components/StrategyVersionDialog'
import QuantaTracking from './components/QuantaTracking'
import SimLabBlueprintModal from './components/SimLabBlueprintModal'
import { DEFAULT_QUANTA_CODE } from '../content/quantaStrategyPresets'
import { runDeterministicBacktest } from '../utils/quantaBacktestSimulator'
import { parseQuantaParams } from '../utils/quantaParamParser'
import { loadQuantaMarketBars } from '../services/quantaMarketDataService'
import { workspaceRequest, workspaceRequestId, backtestDates } from '../services/strategyWorkspaceApi'
import { useFinancialWorkflow } from '../../../shared/context/FinancialWorkflowContext'
import './styles/simlab-studio.css'
import './styles/simlab-editor.css'
import './styles/simlab-chart.css'
import './styles/quanta-studio.css'
import './styles/strategy-workspace.css'

export default function SimulationLabWorkspace({ sessionId, initialDesign = false }) {
  const accountId = useAccountId()
  const workflow = useFinancialWorkflow()
  const [ticker, setTicker] = useState(workflow.activeTicker || 'FPT')
  const [interval, setInterval] = useState(workflow.selectedInterval || '1d')
  const [period, setPeriod] = useState(workflow.selectedPeriod || 'max')
  const requestedMode = modeFromSearch(globalThis.location?.search)
  const enterDesigner = initialDesign && !requestedMode
  const [mode, setMode] = useState(() => workflow.preloadedStrategyCode ? 'studio' : requestedMode || (initialDesign ? 'studio' : 'paper'))
  const navigateMode = useCallback((next, replace = false) => {
    const href = simulationModeHref(next)
    if (href !== location.pathname + location.search + location.hash) {
      window.history[replace ? 'replaceState' : 'pushState'](window.history.state, '', href)
    }
    setMode(next)
  }, [])
  const openOfficeResearch = useCallback(id => {
    const url = new URL(simulationModeHref('research'), location.origin)
    url.searchParams.set('officeDraft',id)
    history.pushState(history.state,'',url.pathname + url.search)
    setMode('research')
  },[])
  const officeDraft = mode === 'research' ? new URLSearchParams(location.search).get('officeDraft') : null
  const [quantaCode, setQuantaCode] = useState(workflow.preloadedStrategyCode || DEFAULT_QUANTA_CODE)
  const [quantOpen, setQuantOpen] = useState(false)
  const [isRunning, setIsRunning] = useState(false)
  const [isBlueprintModalOpen, setIsBlueprintModalOpen] = useState(false)
  const [versionDialog, setVersionDialog] = useState(enterDesigner)
  const [design, setDesign] = useState(enterDesigner)
  const [startVisual, setStartVisual] = useState(enterDesigner && !workflow.preloadedStrategyCode)
  const [startReport, setStartReport] = useState(false)
  const [manualRun, setManualRun] = useState(null)
  const manualRequest = useRef(null)
  const retry = useRef(null)
  const [savedTest, setSavedTest] = useState(null)
  const [baseVersion, setBaseVersion] = useState(null)
  const [openLibrary, setOpenLibrary] = useState(false)
  const [editingKey, setEditingKey] = useState(0)
  const [fromChart, setFromChart] = useState(false)
  const [fixedDates, setFixedDates] = useState(false)
  const [trackingId, setTrackingId] = useState('')
  useEffect(() => {
    const restore = () => {
      const target = modeFromSearch(location.search)
      const designer = location.pathname.endsWith('/backtest-studio') && !target
      setMode(target || (designer ? 'studio' : 'paper'))
      setVersionDialog(designer); setDesign(designer); setStartVisual(designer)
      setIsBlueprintModalOpen(false); setOpenLibrary(false); setStartReport(false); setFromChart(false)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  const frozen = fixedDates && mode === 'studio' && savedTest?.version.ticker === ticker && interval === '1d' ? savedTest : null
  const selectPeriod = value => { setFixedDates(false); setPeriod(value) }
  const loadVersion = version => {
    setStartReport(false)
    setEditingKey(i => i+1)
    setBaseVersion(version); setSavedTest(null); setFixedDates(false); setTicker(version.ticker)
    setInterval('1d'); setQuantaCode(version.code); navigateMode('studio'); setFromChart(true)
  }
  const createFromChart = () => {
    setStartReport(false)
    setSavedTest(null); setBaseVersion(null); setFixedDates(false); setFromChart(true); navigateMode('studio')
  }
  const openDesigner = () => {
    manualRequest.current?.abort(); manualRequest.current = null; setManualRun(null)
    navigateMode('studio'); setDesign(true); setStartVisual(mode === 'paper'); setOpenLibrary(false); setVersionDialog(true)
  }
  const openVersions = (library = false) => {
    manualRequest.current?.abort(); manualRequest.current = null; setManualRun(null)
    navigateMode('studio'); setDesign(false); setStartVisual(false); setOpenLibrary(library); setVersionDialog(true)
  }
  const changeMode = next => { setStartReport(false); setFromChart(false); navigateMode(next) }
  const loadTest = data => {
    setManualRun(null)
    setBaseVersion(data.version)
    setSavedTest(data); setFixedDates(true); setTicker(data.version.ticker); setInterval('1d')
    setQuantaCode(data.version.code); navigateMode('studio')
  }
  const [simulationResult, setSimulationResult] = useState(null)
  const [marketSourceInfo, setMarketSourceInfo] = useState(null)
  const [error, setError] = useState('')
  const content = useRef(null)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    const sync = () => setExpanded(document.fullscreenElement === content.current?.parentElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  const requestRef = useRef(0)
  const currentBarsRef = useRef([])

  const [lastWorkflow, setLastWorkflow] = useState({ ticker: workflow.activeTicker, code: workflow.preloadedStrategyCode })
  if (lastWorkflow.ticker !== workflow.activeTicker || lastWorkflow.code !== workflow.preloadedStrategyCode) {
    setLastWorkflow({ ticker: workflow.activeTicker, code: workflow.preloadedStrategyCode })
    if (lastWorkflow.ticker !== workflow.activeTicker && workflow.activeTicker) setTicker(workflow.activeTicker)
    if (workflow.preloadedStrategyCode) setQuantaCode(workflow.preloadedStrategyCode)
  }
  const { preloadedStrategyCode, setPreloadedStrategyCode } = workflow
  useEffect(() => {
    if (preloadedStrategyCode) { navigateMode('studio', true); setPreloadedStrategyCode(null) }
  }, [preloadedStrategyCode, setPreloadedStrategyCode, navigateMode])

  const officeTool = groupForMode(mode)?.tools.find(tool => tool.id === mode && tool.officeView)
  const paperMode = mode === 'paper'
  const executeBacktestWithBars = useCallback((bars, overrideCode) => {
    const targetCode = overrideCode ?? quantaCode
    setError(''); setSimulationResult(null)
    try { setSimulationResult(runDeterministicBacktest(targetCode, parseQuantaParams(targetCode), bars, { interval, capital: frozen?.manifest.capital, slippageBps: frozen?.manifest.assumptions.slippageBps })) }
    catch (reason) { setError(reason.message) }
    finally { setIsRunning(false) }
  }, [quantaCode, interval, frozen])

  useLayoutEffect(() => {
    const el = content.current
    const appNav = el.closest('.app-shell')?.querySelector('.connected-nav-shell')
    const measure = () => el.style.setProperty('--pt-page-top', Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY)) + 'px')
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el.previousElementSibling)
    if (appNav) observer.observe(appNav)
    window.addEventListener('resize', measure)
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  useEffect(() => {
    if (mode === 'tracking' || mode === 'research' || officeTool) return undefined
    if (frozen) {
      const m = frozen.manifest
      currentBarsRef.current = frozen.bars
      setMarketSourceInfo({ ticker, interval, period, bars:frozen.bars, source:m.source, firstDate:m.start, lastDate:m.end, isReal:true, count:m.bar_count })
      if (quantaCode === frozen.version.code) { setSimulationResult(frozen.result); setIsRunning(false); setError('') }
      else executeBacktestWithBars(frozen.bars)
      return undefined
    }
    const request = ++requestRef.current; let cancelled = false
    setIsRunning(true); setError(''); setSimulationResult(null); setMarketSourceInfo(null); currentBarsRef.current = []
    loadQuantaMarketBars(ticker, period, interval).then((feed) => {
      if (cancelled || request !== requestRef.current) return
      currentBarsRef.current = feed.bars; setMarketSourceInfo(feed)
      if (paperMode) setIsRunning(false)
      else executeBacktestWithBars(feed.bars)
    }).catch((reason) => { if (!cancelled && request === requestRef.current) { setError(reason.message); setIsRunning(false) } })
    return () => { cancelled = true }
  }, [ticker, period, interval, executeBacktestWithBars, paperMode, mode, officeTool, frozen, quantaCode])

  useEffect(() => {
    setManualRun(null)
    return () => { manualRequest.current?.abort(); manualRequest.current = null }
  }, [mode, sessionId, ticker, interval, period, quantaCode])

  async function handleManualReRun() {
    if (manualRequest.current) return
    if (interval !== '1d') {
      executeBacktestWithBars(currentBarsRef.current)
      setManualRun({ status:'preview' })
      return
    }
    const ac = new AbortController()
    manualRequest.current = ac
    setManualRun({status:'pending'})
    try {
      if (frozen?.manifest.research_id && quantaCode === frozen.version.code) {
        const data = await workspaceRequest(sessionId, 'research/'+frozen.manifest.research_id+'/replay/'+frozen.id, {}, ac.signal)
        if (!ac.signal.aborted) {
          loadTest(data)
          setManualRun({status:'done',name:data.version.name,manifest:data.manifest})
        }
        return
      }
      const dates = backtestDates(marketSourceInfo?.ticker === ticker ? marketSourceInfo : null, frozen?.manifest)
      const payload = {
        base_version: baseVersion?.id || null, ticker, code:quantaCode,
        name: baseVersion?.name || quantaCode.match(/^\s*strategy\s+"([^"]+)"/m)?.[1] || 'Chiến lược Quanta',
        ...dates, capital:frozen?.manifest.capital ?? 100000000, slippage_bps:frozen?.manifest.assumptions.slippageBps ?? 0,
      }
      const signature = JSON.stringify(payload)
      if (retry.current?.signature !== signature) retry.current = {signature,id:workspaceRequestId()}
      const data = await workspaceRequest(sessionId,'backtests',{...payload,request_id:retry.current.id},ac.signal)
      if (!ac.signal.aborted) {
        retry.current = null
        loadTest(data)
        setManualRun({status:'done',name:data.version.name,manifest:data.manifest})
      }
    } catch (reason) {
      if (!ac.signal.aborted) setManualRun({status:'error',message:reason.message})
    } finally { if (manualRequest.current===ac) manualRequest.current=null }
  }

  const applyAndRunStrategy = (dsl, targetMode = mode) => {
    setQuantaCode(dsl)
    if (targetMode !== mode) navigateMode(targetMode)
    executeBacktestWithBars(currentBarsRef.current, dsl)
  }

  return (
    <div className="quanta-simulation-lab pt-workspace">
      <SimLabModeSwitch mode={mode} onMode={changeMode}>
        {officeTool && <button type="button" aria-label={expanded ? 'Thu nhỏ Trading Office' : 'Mở rộng Trading Office'} title={expanded ? 'Thu nhỏ' : 'Toàn màn hình'} onClick={() => {
          const workspace = content.current?.closest('.pt-workspace')
          const openOffice = () => window.open('/trading-office/index.html#view=' + officeTool.officeView, '_blank', 'noopener')
          if (document.fullscreenElement) document.exitFullscreen()
          else if (workspace?.requestFullscreen) workspace.requestFullscreen().catch(openOffice)
          else openOffice()
        }}>{expanded ? <Minimize2 size={15}/> : <Maximize2 size={15}/>}</button>}
      </SimLabModeSwitch>
      <div ref={content} className="sim-nav-content">
      {officeTool ? <TradingOfficeWorkspace key={sessionId} view={officeTool.officeView} onMode={navigateMode} onResearch={openOfficeResearch}/> : mode === 'research' ? <AutoQuantWorkspace key={sessionId + (officeDraft || '')} officeDraftId={officeDraft} sessionId={sessionId} ticker={ticker}
        onOpen={data=>{loadTest(data);setDesign(false);setStartVisual(false);setOpenLibrary(false);setVersionDialog(true)}}
        onActivate={id=>{setTrackingId(id);navigateMode('tracking')}}/> : mode === 'tracking' ? (
        <QuantaTracking sessionId={sessionId} initialId={trackingId} onMode={changeMode} onLoad={loadTest}/>
      ) : paperMode ? (
        <main className="simlab-main-workspace">
          <SimLabPaperDesk key={JSON.stringify([accountId, sessionId])} accountId={accountId} sessionId={sessionId} ticker={ticker}
            feed={marketSourceInfo?.period === period && marketSourceInfo?.interval === interval ? marketSourceInfo : null}
            chartError={error} onChoose={setTicker} interval={interval} period={period} onInterval={setInterval} onPeriod={selectPeriod} onMode={changeMode}
            onDesign={openDesigner} onPaperLibrary={()=>openVersions(true)} onCreateStrategy={createFromChart} quant={quantOpen} setQuant={setQuantOpen} quantaCode={quantaCode} setQuantaCode={setQuantaCode} />
        </main>
      ) : (
        <QuantaStudioDesk key={editingKey} accountId={accountId} sessionId={sessionId} ticker={ticker} interval={interval}
          versionLabel={baseVersion?.ticker === ticker ? baseVersion.name + ' · v' + baseVersion.version + (baseVersion.code === quantaCode ? '' : ' · nháp') : ''}
          startEditing={fromChart || Boolean(preloadedStrategyCode)} period={period} feed={marketSourceInfo} result={simulationResult} error={error} isRunning={isRunning}
          code={quantaCode} setCode={setQuantaCode} onChoose={setTicker} onInterval={setInterval} onPeriod={selectPeriod}
          onMode={changeMode} onRun={handleManualReRun} manualRun={manualRun} startReport={startReport} onDesign={openDesigner} onSaved={()=>openVersions()} fixedRange={frozen ? frozen.manifest.start + ' — ' + frozen.manifest.end : null}
          quantOpen={quantOpen} setQuantOpen={setQuantOpen} onApplyStrategy={dsl => applyAndRunStrategy(dsl, 'studio')} />
      )}
      </div>
      {versionDialog && <StrategyVersionDialog onResearch={()=>{setVersionDialog(false);changeMode('research')}} design={design} startVisual={startVisual} onReport={data=>{loadTest(data);setStartReport(true);setEditingKey(i=>i+1)}} initialLibrary={openLibrary} sessionId={sessionId} code={quantaCode} ticker={ticker} interval={interval} feed={marketSourceInfo}
        baseVersion={baseVersion} onLoadVersion={loadVersion} savedTest={frozen} onLoad={loadTest} onClose={()=>setVersionDialog(false)}
        onLegacy={()=>{setVersionDialog(false);setIsBlueprintModalOpen(true)}}
        onActivate={id=>{setVersionDialog(false);setTrackingId(id);navigateMode('tracking')}}/>}
      <SimLabBlueprintModal owner={accountId} isOpen={isBlueprintModalOpen} onClose={() => setIsBlueprintModalOpen(false)}
        currentConfig={{ ticker, period, interval, code: quantaCode, params: parseQuantaParams(quantaCode), metrics: simulationResult?.metrics }}
        onLoadBlueprint={(bp) => { if (!bp) return; setFixedDates(false); setSavedTest(null); setBaseVersion(null); setTicker(bp.ticker || ticker); setPeriod(bp.period || period); setInterval(bp.interval || interval); setQuantaCode(bp.code || quantaCode) }} />
    </div>
  )
}
