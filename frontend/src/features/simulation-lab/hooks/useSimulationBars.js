import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loadQuantaMarketBars } from '../services/quantaMarketDataService'

const BAR_CACHE_TTL_MS = 60_000
const PREVIEW_DEBOUNCE_MS = 160
const barFeedCache = new Map()
const emptyBars = []

export function useSimulationBars({ ticker, period, interval, quantaCode, paperMode, skipLoad, frozen }) {
  const seriesKey = JSON.stringify([ticker, period, interval])
  const [loaded, setLoaded] = useState(null)
  const [completed, setCompleted] = useState(null)
  const [manual, setManual] = useState(null)
  const workerRef = useRef(null)

  useEffect(() => {
    if (skipLoad || frozen) return
    let cancelled = false
    async function load() {
      try {
        const cached = barFeedCache.get(seriesKey)
        let feed = cached?.feed
        if (!cached || Date.now() - cached.ts >= BAR_CACHE_TTL_MS) {
          feed = await loadQuantaMarketBars(ticker, period, interval)
          if (cancelled) return
          barFeedCache.set(seriesKey, { feed, ts: Date.now() })
          if (barFeedCache.size > 40) barFeedCache.delete(barFeedCache.keys().next().value)
        }
        setLoaded({ seriesKey, feed })
      } catch (reason) {
        if (!cancelled) setLoaded({ seriesKey, error: reason.message })
      }
    }
    load()
    return () => { cancelled = true }
  }, [ticker, period, interval, seriesKey, skipLoad, frozen])

  const frozenFeed = useMemo(() => {
    if (!frozen) return null
    const m = frozen.manifest
    return { ticker, interval, period, bars: frozen.bars, source: m.source,
      firstDate: m.start, lastDate: m.end, isReal: true, count: m.bar_count }
  }, [ticker, interval, period, frozen])
  const currentLoad = loaded?.seriesKey === seriesKey ? loaded : null
  const marketSourceInfo = skipLoad ? null : frozenFeed || currentLoad?.feed || null
  const currentBarsRef = useMemo(() => ({ current: marketSourceInfo?.bars || emptyBars }), [marketSourceInfo])
  const studioCode = paperMode ? null : quantaCode
  const savedResult = frozen && studioCode === frozen.version.code ? frozen.result : null
  const executeBacktestWithBars = useCallback((bars, overrideCode) => {
    if (marketSourceInfo && bars === marketSourceInfo.bars) {
      setManual({ feed: marketSourceInfo, code: overrideCode ?? studioCode })
    }
  }, [marketSourceInfo, studioCode])

  // Each edit or explicit run has its own identity, including returning to an earlier draft.
  const explicitRun = manual?.feed === marketSourceInfo && manual?.code === studioCode ? manual : null
  const request = useMemo(() => {
    if (!marketSourceInfo || studioCode == null || savedResult) return null
    return { feed: marketSourceInfo, code: studioCode, immediate: Boolean(explicitRun),
      options: { interval, capital: frozen?.manifest.capital, slippageBps: frozen?.manifest.assumptions.slippageBps } }
  }, [marketSourceInfo, studioCode, savedResult, explicitRun, interval, frozen])

  useEffect(() => () => {
    workerRef.current?.terminate()
    workerRef.current = null
  }, [marketSourceInfo, paperMode])

  useEffect(() => {
    if (!request) return
    let cancelled = false
    let busy = false
    function discardWorker() {
      workerRef.current?.terminate()
      workerRef.current = null
    }
    function run() {
      try {
        const newWorker = !workerRef.current
        const worker = workerRef.current ||= new Worker(new URL('../workers/quantaPreview.js', import.meta.url), { type: 'module' })
        busy = true
        worker.onmessage = ({ data }) => {
          if (cancelled) return
          busy = false
          const bars = request.feed.bars
          const result = data.result && { ...data.result, bars, ohlc: bars }
          setCompleted({ request, result, error: data.error })
          worker.onmessage = worker.onerror = null
        }
        worker.onerror = (event) => {
          if (cancelled) return
          busy = false
          discardWorker()
          setCompleted({ request, error: event.message || 'Không chạy được bản xem trước.' })
        }
        worker.postMessage({ code: request.code, options: request.options, bars: newWorker ? request.feed.bars : undefined })
      } catch (reason) {
        busy = false
        discardWorker()
        setCompleted({ request, error: reason.message })
      }
    }
    const timer = request.immediate ? null : setTimeout(run, PREVIEW_DEBOUNCE_MS)
    if (request.immediate) run()
    return () => {
      cancelled = true
      clearTimeout(timer)
      if (busy) discardWorker()
    }
  }, [request])

  const preview = request && completed?.request === request ? completed : null
  const error = skipLoad ? '' : (!frozen && currentLoad?.error) || preview?.error || ''
  return {
    simulationResult: skipLoad ? null : savedResult || preview?.result || null,
    marketSourceInfo,
    isRunning: !skipLoad && !error && (!marketSourceInfo || Boolean(request && !preview)),
    error,
    currentBarsRef,
    executeBacktestWithBars,
  }
}
