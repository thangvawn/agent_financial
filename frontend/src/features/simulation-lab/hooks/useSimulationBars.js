import { useCallback, useEffect, useRef, useState } from 'react'
import { loadQuantaMarketBars } from '../services/quantaMarketDataService'
import { runDeterministicBacktest } from '../utils/quantaBacktestSimulator'
import { parseQuantaParams } from '../utils/quantaParamParser'

const BAR_CACHE_TTL_MS = 60_000
const barFeedCache = new Map()

export function useSimulationBars({ ticker, period, interval, quantaCode, paperMode, skipLoad, frozen }) {
  const [simulationResult, setSimulationResult] = useState(null)
  const [marketSourceInfo, setMarketSourceInfo] = useState(null)
  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState('')
  const requestRef = useRef(0)
  const currentBarsRef = useRef([])

  const executeBacktestWithBars = useCallback((bars, overrideCode) => {
    const targetCode = overrideCode ?? quantaCode
    setError('')
    setSimulationResult(null)
    try {
      const params = parseQuantaParams(targetCode)
      const options = {
        interval,
        capital: frozen?.manifest.capital,
        slippageBps: frozen?.manifest.assumptions.slippageBps,
      }
      setSimulationResult(runDeterministicBacktest(targetCode, params, bars, options))
    } catch (reason) {
      setError(reason.message)
    } finally {
      setIsRunning(false)
    }
  }, [quantaCode, interval, frozen])

  useEffect(() => {
    if (skipLoad) return undefined
    if (frozen) {
      const m = frozen.manifest
      currentBarsRef.current = frozen.bars
      setMarketSourceInfo({
        ticker, interval, period, bars: frozen.bars,
        source: m.source, firstDate: m.start, lastDate: m.end, isReal: true, count: m.bar_count,
      })
      if (quantaCode === frozen.version.code) {
        setSimulationResult(frozen.result)
        setIsRunning(false)
        setError('')
      } else {
        executeBacktestWithBars(frozen.bars)
      }
      return undefined
    }

    const cacheKey = `${ticker}:${period}:${interval}`
    const cached = barFeedCache.get(cacheKey)
    if (cached && Date.now() - cached.ts < BAR_CACHE_TTL_MS) {
      const feed = cached.feed
      currentBarsRef.current = feed.bars
      setMarketSourceInfo(feed)
      setError('')
      if (paperMode) {
        setIsRunning(false)
      } else {
        executeBacktestWithBars(feed.bars)
      }
      return undefined
    }

    const request = ++requestRef.current
    let cancelled = false
    setIsRunning(true)
    setError('')
    setSimulationResult(null)
    setMarketSourceInfo(null)
    currentBarsRef.current = []

    loadQuantaMarketBars(ticker, period, interval)
      .then((feed) => {
        if (cancelled || request !== requestRef.current) return
        barFeedCache.set(cacheKey, { feed, ts: Date.now() })
        if (barFeedCache.size > 40) barFeedCache.delete(barFeedCache.keys().next().value)
        currentBarsRef.current = feed.bars
        setMarketSourceInfo(feed)
        if (paperMode) setIsRunning(false)
        else executeBacktestWithBars(feed.bars)
      })
      .catch((reason) => {
        if (!cancelled && request === requestRef.current) {
          setError(reason.message)
          setIsRunning(false)
        }
      })

    return () => { cancelled = true }
  }, [ticker, period, interval, executeBacktestWithBars, paperMode, skipLoad, frozen, quantaCode])

  return {
    simulationResult,
    marketSourceInfo,
    isRunning,
    error,
    currentBarsRef,
    executeBacktestWithBars,
  }
}
