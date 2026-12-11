import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { accountStorageKey } from '../../../../shared/auth/accountContext'

const dimensions = {
  sidePct: [18, 40], chatPct: [16, 32], bottomPct: [22, 65], reportPct: [25, 65], mobilePct: [26, 70],
  comparePct: [25, 75], floatX: [0, 16000], floatY: [0, 16000], floatW: [240, 1600], floatH: [200, 1600],
}
const geometry = { sidePct: 27, chatPct: 22, bottomPct: 36, reportPct: 42, mobilePct: 48,
  comparePct: 50, reportSide: false, floating: false, floatX: 48, floatY: 54, floatW: 360, floatH: 430 }
const defaults = { ...geometry, chatOpen: false, sidePanel: '', reportOpen: false, lowerPanel: 'ledger', splitView: false }
const allowedPanels = { paper: ['', 'script', 'order', 'account', 'watchlist'], studio: ['', 'editor', 'parameters'] }

function initialLayout(key, desk) {
  const base = desk === 'paper' ? { ...defaults, sidePct: 23, bottomPct: 30 } : defaults
  try {
    const saved = key && JSON.parse(localStorage.getItem(key))
    if (!saved || typeof saved !== 'object') return base
    const result = { ...base }
    for (const [field, [min, max]] of Object.entries(dimensions)) {
      if (Number.isFinite(saved[field])) result[field] = Math.min(max, Math.max(min, saved[field]))
    }
    for (const field of ['chatOpen', 'reportOpen', 'floating', 'reportSide', 'splitView']) {
      if (typeof saved[field] === 'boolean') result[field] = saved[field]
    }
    if (saved.lowerPanel === 'performance') result.lowerPanel = 'performance'
    if (allowedPanels[desk].includes(saved.sidePanel)) result.sidePanel = saved.sidePanel
    return result
  } catch { return base }
}

export function useDeskLayout(owner, desk) {
  const key = accountStorageKey(owner, 'simulation-layout:v1:' + desk)
  const [layout, setLayout] = useState(() => initialLayout(key, desk))
  const latest = useRef(layout)
  const dirty = useRef(false)
  const update = useCallback((changes) => {
    dirty.current = true
    setLayout(prev => ({ ...prev, ...changes }))
  }, [])
  useLayoutEffect(() => { latest.current = layout }, [layout])
  const persist = useCallback(() => {
    if (!key || !dirty.current) return
    try { localStorage.setItem(key, JSON.stringify(latest.current)); dirty.current = false }
    catch { /* The layout remains usable when local storage is unavailable. */ }
  }, [key])
  useEffect(() => {
    if (!dirty.current) return
    const timer = window.setTimeout(persist, 150)
    return () => window.clearTimeout(timer)
  }, [layout, persist])
  useEffect(() => {
    window.addEventListener('pagehide', persist)
    return () => { window.removeEventListener('pagehide', persist); persist() }
  }, [persist])
  const reset = () => update(desk === 'paper' ? { ...geometry, sidePct: 23, bottomPct: 30 } : geometry)
  return { layout, update, reset }
}
