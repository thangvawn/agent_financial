import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchGlobalTerminal, fetchInstrumentHistory, fetchVnSnapshot } from '../services'
import {
  CHART_PRESETS,
  DEFAULT_GLOBAL_POLL_MS,
  DEFAULT_VN_POLL_MS,
  HISTORY_REFRESH_INTERVAL_MS,
  MIN_POLL_MS,
} from '../constants/terminalConfig'

export function useTerminalFeeds({ activeView, overviewOnly, selectedSymbol, setSelectedSymbol, presetId, vnSort, vnExchange, studentSector, vnOffset, vnPageSize, vnQueryKey }) {
  const [payload, setPayload] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshTick, setRefreshTick] = useState(0)
  const [historyRefreshTick, setHistoryRefreshTick] = useState(0)
  const [history, setHistory] = useState(null)
  const [historyError, setHistoryError] = useState('')
  const [historyLoading, setHistoryLoading] = useState(false)
  const [vnSnapshot, setVnSnapshot] = useState(null)
  const [vnLoading, setVnLoading] = useState(false)
  const [vnError, setVnError] = useState('')
  const [visibilityTick, setVisibilityTick] = useState(0)

  const terminalSeqRef = useRef(0)
  const terminalRefreshRequestedRef = useRef(false)
  const vnRefreshRequestedRef = useRef(false)
  const historySeqRef = useRef(0)
  const vnSeqRef = useRef(0)
  const historyCacheRef = useRef(new Map())
  const terminalPollDelayRef = useRef(DEFAULT_GLOBAL_POLL_MS)
  const vnPollDelayRef = useRef(DEFAULT_VN_POLL_MS)

  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') setVisibilityTick((v) => v + 1) }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    let timer = null
    let failures = 0

    async function run() {
      const requestId = ++terminalSeqRef.current
      setLoading(true)
      setError('')
      try {
        const data = await fetchGlobalTerminal({ view: activeView, overviewOnly, refresh: terminalRefreshRequestedRef.current, signal: controller.signal })
        if (cancelled || requestId !== terminalSeqRef.current) return false
        terminalRefreshRequestedRef.current = false
        const sec = Number(data?.terminal?.poll_interval_seconds ?? data?.terminal?.refresh_interval_seconds)
        if (Number.isFinite(sec) && sec > 0) terminalPollDelayRef.current = Math.max(MIN_POLL_MS, sec * 1000)
        setPayload(data)
        setSelectedSymbol((cur) => cur || data?.terminal?.default_symbol || 'VNINDEX')
        return true
      } catch (err) {
        if (err.name === 'AbortError' || cancelled || requestId !== terminalSeqRef.current) return false
        setError(err.message)
        return false
      } finally {
        if (!cancelled && requestId === terminalSeqRef.current) setLoading(false)
      }
    }
    const schedule = (ok) => {
      if (cancelled || document.visibilityState === 'hidden') return
      failures = ok ? 0 : failures + 1
      const delay = ok ? terminalPollDelayRef.current : Math.min(120000, terminalPollDelayRef.current * (2 ** Math.min(failures, 3)))
      timer = window.setTimeout(tick, delay)
    }
    const tick = async () => {
      if (cancelled) return
      if (document.visibilityState === 'hidden') return schedule(true)
      schedule((await run()) !== false)
    }
    tick()
    return () => { cancelled = true; controller.abort(); if (timer) window.clearTimeout(timer) }
  }, [activeView, overviewOnly, refreshTick, visibilityTick, setSelectedSymbol])

  useEffect(() => {
    if (overviewOnly || activeView !== 'vn_stocks') return undefined
    let cancelled = false
    const controller = new AbortController()
    let timer = null
    let failures = 0

    async function run() {
      const requestId = ++vnSeqRef.current
      const refreshRequested = vnRefreshRequestedRef.current
      setVnLoading(true)
      setVnError('')
      try {
        const data = await fetchVnSnapshot({
          sort: vnSort, exchange: vnExchange, industry: studentSector,
          offset: vnOffset, limit: vnPageSize, refresh: refreshRequested, signal: controller.signal,
        })
        if (cancelled || requestId !== vnSeqRef.current) return false
        vnRefreshRequestedRef.current = false
        const sec = Number(data?.refresh_interval_seconds)
        if (Number.isFinite(sec) && sec > 0) vnPollDelayRef.current = Math.max(MIN_POLL_MS, sec * 1000)
        setVnSnapshot({ ...data, queryKey: vnQueryKey })
        return true
      } catch (err) {
        if (err.name === 'AbortError' || cancelled || requestId !== vnSeqRef.current) return false
        setVnError(err.message)
        return false
      } finally {
        if (!cancelled && requestId === vnSeqRef.current) setVnLoading(false)
      }
    }
    const schedule = (ok) => {
      if (cancelled || document.visibilityState === 'hidden') return
      failures = ok ? 0 : failures + 1
      const delay = ok ? vnPollDelayRef.current : Math.min(120000, vnPollDelayRef.current * (2 ** Math.min(failures, 3)))
      timer = window.setTimeout(tick, delay)
    }
    const tick = async () => {
      if (cancelled) return
      if (document.visibilityState === 'hidden') return schedule(true)
      schedule((await run()) !== false)
    }
    tick()
    return () => { cancelled = true; controller.abort(); if (timer) window.clearTimeout(timer) }
  }, [activeView, overviewOnly, vnSort, vnExchange, studentSector, vnPageSize, vnOffset, vnQueryKey, refreshTick, visibilityTick])

  useEffect(() => {
    if (overviewOnly) return
    let cancelled = false
    const controller = new AbortController()
    async function run() {
      const requestId = ++historySeqRef.current
      const preset = CHART_PRESETS.find((item) => item.id === presetId) || CHART_PRESETS[5]
      const cacheKey = `${selectedSymbol}:${preset.id}`
      const cached = historyCacheRef.current.get(cacheKey)
      if (cached?.data) {
        setHistory(cached.data)
        if (cached.refreshVersion === historyRefreshTick) {
          setHistoryError('')
          setHistoryLoading(false)
          return
        }
      }
      setHistoryLoading(true)
      setHistoryError('')
      try {
        const data = await fetchInstrumentHistory(selectedSymbol, { period: preset.period, interval: preset.interval, signal: controller.signal })
        if (cancelled || requestId !== historySeqRef.current) return
        const normalized = { ...data, symbol: data?.symbol || selectedSymbol, presetId: preset.id, ytd: Boolean(preset.ytd) }
        historyCacheRef.current.set(cacheKey, { data: normalized, refreshVersion: historyRefreshTick })
        setHistory(normalized)
      } catch (err) {
        if (err.name === 'AbortError' || cancelled || requestId !== historySeqRef.current) return
        setHistoryError(err.message)
      } finally {
        if (!cancelled && requestId === historySeqRef.current) setHistoryLoading(false)
      }
    }
    run()
    return () => { cancelled = true; controller.abort() }
  }, [overviewOnly, selectedSymbol, presetId, historyRefreshTick])

  useEffect(() => {
    if (overviewOnly) return
    const delay = HISTORY_REFRESH_INTERVAL_MS[presetId] || 300_000
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setHistoryRefreshTick((v) => v + 1)
    }, delay)
    return () => window.clearInterval(timer)
  }, [overviewOnly, presetId, selectedSymbol, visibilityTick])

  const handleRefreshAll = useCallback(() => {
    if (activeView === 'vn_stocks') vnRefreshRequestedRef.current = true
    else terminalRefreshRequestedRef.current = true
    setRefreshTick((c) => c + 1)
    setHistoryRefreshTick((c) => c + 1)
  }, [activeView])

  return {
    payload, error, loading, vnSnapshot, vnLoading, vnError,
    history, historyError, historyLoading,
    triggerRetryTerminal: () => setRefreshTick((n) => n + 1),
    triggerRetryHistory: () => setHistoryRefreshTick((n) => n + 1),
    handleRefreshAll,
  }
}

