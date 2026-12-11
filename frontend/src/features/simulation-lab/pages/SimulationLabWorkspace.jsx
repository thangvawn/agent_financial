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
import { parseQuantaParams } from '../utils/quantaParamParser'
import { buildSimulationShareUrl, readSharedSimulationState } from '../utils/simulationShareLink'
import { useSimulationBars } from '../hooks/useSimulationBars'
import { useBacktestExecution } from '../hooks/useBacktestExecution'
import { useFinancialWorkflow } from '../../../shared/context/FinancialWorkflowContext'
import './styles/simlab-studio.css'
import './styles/simlab-editor.css'
import './styles/simlab-chart.css'
import './styles/quanta-studio.css'
import './styles/strategy-workspace.css'
import './styles/simlab-fintech-polish.css'

export default function SimulationLabWorkspace({ sessionId, initialDesign = false }) {
  const accountId = useAccountId()
  const workflow = useFinancialWorkflow()
  const [sharedInit] = useState(() => readSharedSimulationState(globalThis.location?.search))
  const [ticker, setTicker] = useState(sharedInit.ticker || workflow.activeTicker || 'FPT')
  const [interval, setInterval] = useState(sharedInit.interval || workflow.selectedInterval || '1d')
  const [period, setPeriod] = useState(sharedInit.period || workflow.selectedPeriod || 'max')
  const requestedMode = modeFromSearch(globalThis.location?.search)
  const enterDesigner = initialDesign && !requestedMode
  const [mode, setMode] = useState(() => workflow.preloadedStrategyCode ? 'studio' : requestedMode || (initialDesign ? 'studio' : 'paper'))
  const [shareCopied, setShareCopied] = useState(false)
  const shareTimerRef = useRef(null)
  const navigateMode = useCallback((next, replace = false) => {
    const href = simulationModeHref(next)
    if (href !== location.pathname + location.search + location.hash) window.history[replace ? 'replaceState' : 'pushState'](window.history.state, '', href)
    setMode(next)
  }, [])
  const openOfficeResearch = useCallback((id) => {
    const url = new URL(simulationModeHref('research'), location.origin)
    url.searchParams.set('officeDraft', id)
    history.pushState(history.state, '', url.pathname + url.search)
    setMode('research')
  }, [])
  const officeDraft = mode === 'research' ? new URLSearchParams(location.search).get('officeDraft') : null
  const [quantaCode, setQuantaCode] = useState(workflow.preloadedStrategyCode || sharedInit.code || DEFAULT_QUANTA_CODE)
  const [isBlueprintModalOpen, setIsBlueprintModalOpen] = useState(false)
  const [versionDialog, setVersionDialog] = useState(enterDesigner)
  const [design, setDesign] = useState(enterDesigner)
  const [startVisual, setStartVisual] = useState(enterDesigner && !workflow.preloadedStrategyCode)
  const [startReport, setStartReport] = useState(false)
  const [savedTest, setSavedTest] = useState(null)
  const [baseVersion, setBaseVersion] = useState(null)
  const [openLibrary, setOpenLibrary] = useState(false)
  const [editingKey, setEditingKey] = useState(0)
  const [fromChart, setFromChart] = useState(false)
  const [fixedDates, setFixedDates] = useState(false)
  const [trackingId, setTrackingId] = useState('')
  const content = useRef(null)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const restore = () => {
      const target = modeFromSearch(location.search)
      const designer = location.pathname.endsWith('/backtest-studio') && !target
      setMode(target || (designer ? 'studio' : 'paper'))
      setVersionDialog(designer); setDesign(designer); setStartVisual(designer)
      setIsBlueprintModalOpen(false); setOpenLibrary(false); setStartReport(false); setFromChart(false)
    }
    const syncFs = () => setExpanded(document.fullscreenElement === content.current?.parentElement)
    window.addEventListener('popstate', restore)
    document.addEventListener('fullscreenchange', syncFs)
    return () => { window.removeEventListener('popstate', restore); document.removeEventListener('fullscreenchange', syncFs); window.clearTimeout(shareTimerRef.current) }
  }, [])

  const handleShareWorkspace = useCallback(({ studies = [] } = {}) => {
    const url = buildSimulationShareUrl({ mode, ticker, interval, period, studies, code: quantaCode })
    window.history.replaceState(window.history.state, '', url.replace(window.location.origin, ''))
    navigator.clipboard?.writeText(url).catch(() => {})
    setShareCopied(true)
    window.clearTimeout(shareTimerRef.current)
    shareTimerRef.current = window.setTimeout(() => setShareCopied(false), 2200)
  }, [mode, ticker, interval, period, quantaCode])

  const frozen = fixedDates && mode === 'studio' && savedTest?.version.ticker === ticker && interval === '1d' ? savedTest : null
  const selectPeriod = (value) => { setFixedDates(false); setPeriod(value) }
  const loadVersion = (version) => {
    setStartReport(false); setEditingKey((i) => i + 1); setBaseVersion(version)
    setSavedTest(null); setFixedDates(false); setTicker(version.ticker)
    setInterval('1d'); setQuantaCode(version.code); navigateMode('studio'); setFromChart(true)
  }
  const createFromChart = () => { setStartReport(false); setSavedTest(null); setBaseVersion(null); setFixedDates(false); setFromChart(true); navigateMode('studio') }
  const changeMode = (next) => { setStartReport(false); setFromChart(false); navigateMode(next) }
  const loadTest = (data) => {
    setBaseVersion(data.version); setSavedTest(data); setFixedDates(true)
    setTicker(data.version.ticker); setInterval('1d'); setQuantaCode(data.version.code); navigateMode('studio')
  }

  const [lastWorkflow, setLastWorkflow] = useState({ ticker: workflow.activeTicker, code: workflow.preloadedStrategyCode })
  if (lastWorkflow.ticker !== workflow.activeTicker || lastWorkflow.code !== workflow.preloadedStrategyCode) {
    setLastWorkflow({ ticker: workflow.activeTicker, code: workflow.preloadedStrategyCode })
    if (lastWorkflow.ticker !== workflow.activeTicker && workflow.activeTicker) setTicker(workflow.activeTicker)
    if (workflow.preloadedStrategyCode) { setQuantaCode(workflow.preloadedStrategyCode); setMode('studio') }
  }
  const { preloadedStrategyCode, setPreloadedStrategyCode } = workflow
  useEffect(() => {
    if (!preloadedStrategyCode) return
    const href = simulationModeHref('studio')
    if (href !== location.pathname + location.search + location.hash) window.history.replaceState(window.history.state, '', href)
    setPreloadedStrategyCode(null)
  }, [preloadedStrategyCode, setPreloadedStrategyCode])

  const officeTool = groupForMode(mode)?.tools.find((tool) => tool.id === mode && tool.officeView)
  const paperMode = mode === 'paper'
  const skipLoad = mode === 'tracking' || mode === 'research' || Boolean(officeTool)
  const { simulationResult, marketSourceInfo, isRunning, error, currentBarsRef, executeBacktestWithBars } = useSimulationBars({
    ticker, period, interval, quantaCode, paperMode, skipLoad, frozen,
  })
  const { manualRun, abortManualRun, handleManualReRun } = useBacktestExecution({
    sessionId, mode, ticker, interval, period, quantaCode, frozen, baseVersion,
    marketSourceInfo, currentBarsRef, executeBacktestWithBars, loadTest: (data) => { loadTest(data) },
  })
  const openDesigner = () => { abortManualRun(); navigateMode('studio'); setDesign(true); setStartVisual(mode === 'paper'); setOpenLibrary(false); setVersionDialog(true) }
  const openVersions = (library = false) => { abortManualRun(); navigateMode('studio'); setDesign(false); setStartVisual(false); setOpenLibrary(library); setVersionDialog(true) }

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

  const applyAndRunStrategy = (dsl, targetMode = mode) => {
    setQuantaCode(dsl); if (targetMode !== mode) navigateMode(targetMode); executeBacktestWithBars(currentBarsRef.current, dsl)
  }

  return (
    <div className="quanta-simulation-lab pt-workspace">
      <SimLabModeSwitch mode={mode} onMode={changeMode}>
        {(officeTool || mode === 'research') && <a className="sim-ai-settings-link" href="/learn?tab=research&settings=ai-keys">Cấu hình dịch vụ AI</a>}
        {officeTool && <button type="button" aria-label={expanded ? 'Thu nhỏ Trading Office' : 'Mở rộng Trading Office'} title={expanded ? 'Thu nhỏ' : 'Toàn màn hình'} onClick={() => {
          const workspace = content.current?.closest('.pt-workspace')
          const openOffice = () => window.open('/trading-office/index.html#view=' + officeTool.officeView, '_blank', 'noopener')
          if (document.fullscreenElement) document.exitFullscreen()
          else if (workspace?.requestFullscreen) workspace.requestFullscreen().catch(openOffice)
          else openOffice()
        }}>{expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>}
      </SimLabModeSwitch>
      <div ref={content} className="sim-nav-content">
        {officeTool ? <TradingOfficeWorkspace key={sessionId} view={officeTool.officeView} onMode={navigateMode} onResearch={openOfficeResearch} />
          : mode === 'research' ? <AutoQuantWorkspace key={sessionId + (officeDraft || '')} officeDraftId={officeDraft} sessionId={sessionId} ticker={ticker}
            onOpen={(data) => { loadTest(data); setDesign(false); setStartVisual(false); setOpenLibrary(false); setVersionDialog(true) }}
            onActivate={(id) => { setTrackingId(id); navigateMode('tracking') }} />
          : mode === 'tracking' ? <QuantaTracking sessionId={sessionId} initialId={trackingId} onMode={changeMode} onLoad={loadTest} />
          : paperMode ? (
            <main className="simlab-main-workspace">
              <SimLabPaperDesk key={JSON.stringify([accountId, sessionId])} accountId={accountId} sessionId={sessionId} ticker={ticker}
                feed={marketSourceInfo?.period === period && marketSourceInfo?.interval === interval ? marketSourceInfo : null}
                chartError={error} onChoose={setTicker} interval={interval} period={period} onInterval={setInterval} onPeriod={selectPeriod} onMode={changeMode}
                onDesign={openDesigner} onPaperLibrary={() => openVersions(true)} onCreateStrategy={createFromChart} quantaCode={quantaCode} setQuantaCode={setQuantaCode}
                initialStudies={sharedInit.studies} onShare={handleShareWorkspace} shareCopied={shareCopied} />
            </main>
          ) : (
            <QuantaStudioDesk key={editingKey} accountId={accountId} sessionId={sessionId} ticker={ticker} interval={interval}
              versionLabel={baseVersion?.ticker === ticker ? baseVersion.name + ' · v' + baseVersion.version + (baseVersion.code === quantaCode ? '' : ' · nháp') : ''}
              startEditing={fromChart || Boolean(preloadedStrategyCode)} period={period} feed={marketSourceInfo} result={simulationResult} error={error} isRunning={isRunning}
              code={quantaCode} setCode={setQuantaCode} onChoose={setTicker} onInterval={setInterval} onPeriod={selectPeriod}
              onMode={changeMode} onRun={handleManualReRun} manualRun={manualRun} startReport={startReport} onDesign={openDesigner} onSaved={() => openVersions()} fixedRange={frozen ? frozen.manifest.start + ' — ' + frozen.manifest.end : null}
              onApplyStrategy={(dsl) => applyAndRunStrategy(dsl, 'studio')} onShare={() => handleShareWorkspace()} shareCopied={shareCopied} />
          )}
      </div>
      {versionDialog && <StrategyVersionDialog onResearch={() => { setVersionDialog(false); changeMode('research') }} design={design} startVisual={startVisual} onReport={(data) => { loadTest(data); setStartReport(true); setEditingKey((i) => i + 1) }} initialLibrary={openLibrary} sessionId={sessionId} code={quantaCode} ticker={ticker} interval={interval} feed={marketSourceInfo}
        baseVersion={baseVersion} onLoadVersion={loadVersion} savedTest={frozen} onLoad={loadTest} onClose={() => setVersionDialog(false)}
        onLegacy={() => { setVersionDialog(false); setIsBlueprintModalOpen(true) }}
        onActivate={(id) => { setVersionDialog(false); setTrackingId(id); navigateMode('tracking') }} />}
      <SimLabBlueprintModal owner={accountId} isOpen={isBlueprintModalOpen} onClose={() => setIsBlueprintModalOpen(false)}
        currentConfig={{ ticker, period, interval, code: quantaCode, params: parseQuantaParams(quantaCode), metrics: simulationResult?.metrics }}
        onLoadBlueprint={(bp) => { if (!bp) return; setFixedDates(false); setSavedTest(null); setBaseVersion(null); setTicker(bp.ticker || ticker); setPeriod(bp.period || period); setInterval(bp.interval || interval); setQuantaCode(bp.code || quantaCode) }} />
    </div>
  )
}
