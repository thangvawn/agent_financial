import { useEffect, useRef, useState } from 'react'
import { backtestDates, workspaceRequest, workspaceRequestId } from '../services/strategyWorkspaceApi'

export function useBacktestExecution({
  sessionId, mode, ticker, interval, period, quantaCode,
  frozen, baseVersion, marketSourceInfo, currentBarsRef, executeBacktestWithBars, loadTest,
}) {
  const [manualRun, setManualRun] = useState(null)
  const manualRequest = useRef(null)
  const retry = useRef(null)

  useEffect(() => {
    setManualRun(null)
    return () => { manualRequest.current?.abort(); manualRequest.current = null }
  }, [mode, sessionId, ticker, interval, period, quantaCode])

  const abortManualRun = () => {
    manualRequest.current?.abort()
    manualRequest.current = null
    setManualRun(null)
  }

  async function handleManualReRun() {
    if (manualRequest.current) return
    if (interval !== '1d') {
      executeBacktestWithBars(currentBarsRef.current)
      setManualRun({ status: 'preview' })
      return
    }
    const ac = new AbortController()
    manualRequest.current = ac
    setManualRun({ status: 'pending' })
    try {
      if (frozen?.manifest.research_id && quantaCode === frozen.version.code) {
        const data = await workspaceRequest(sessionId, 'research/' + frozen.manifest.research_id + '/replay/' + frozen.id, {}, ac.signal)
        if (!ac.signal.aborted) { loadTest(data); setManualRun({ status: 'done', name: data.version.name, manifest: data.manifest }) }
        return
      }
      const dates = backtestDates(marketSourceInfo?.ticker === ticker ? marketSourceInfo : null, frozen?.manifest)
      const payload = {
        base_version: baseVersion?.id || null, ticker, code: quantaCode,
        name: baseVersion?.name || quantaCode.match(/^\s*strategy\s+"([^"]+)"/m)?.[1] || 'Chiến lược Quanta',
        ...dates, capital: frozen?.manifest.capital ?? 100000000, slippage_bps: frozen?.manifest.assumptions.slippageBps ?? 0,
      }
      const signature = JSON.stringify(payload)
      if (retry.current?.signature !== signature) retry.current = { signature, id: workspaceRequestId() }
      const data = await workspaceRequest(sessionId, 'backtests', { ...payload, request_id: retry.current.id }, ac.signal)
      if (!ac.signal.aborted) { retry.current = null; loadTest(data); setManualRun({ status: 'done', name: data.version.name, manifest: data.manifest }) }
    } catch (reason) {
      if (!ac.signal.aborted) setManualRun({ status: 'error', message: reason.message })
    } finally {
      if (manualRequest.current === ac) manualRequest.current = null
    }
  }

  return { manualRun, abortManualRun, handleManualReRun }
}
