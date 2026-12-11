import { useMemo, useSyncExternalStore } from 'react'
import { accountStorageKey } from '../../../../shared/auth/accountContext'

const defaults = Object.freeze({
  style: 'candles', grid: true, watermark: true, wicks: true, smoothZoom: true,
  momentum: true, openView: 'recent', crosshair: 'normal',
})
const choices = { style: ['candles', 'line'], openView: ['recent', 'all'], crosshair: ['normal', 'magnet'] }
const notifyEvent = 'northstar:chart-preferences'

function parse(value) {
  if (!value || typeof value !== 'object') return defaults
  const result = { ...defaults }
  for (const [key, initial] of Object.entries(defaults)) {
    if (choices[key] ? choices[key].includes(value[key]) : typeof value[key] === typeof initial) {
      result[key] = value[key]
    }
  }
  return result
}

function createPreferences(storageKey) {
  let snapshot = defaults
  function read() {
    if (!storageKey) return
    try {
      snapshot = parse(JSON.parse(localStorage.getItem(storageKey)))
    } catch { /* Storage is optional in private browsing. */ }
  }
  read()
  const listeners = new Set()
  function refresh(event) {
    const external = event.type === 'storage'
    if (external && (event.key === storageKey || event.key === null)) read()
    else if (!external && event.detail.key === storageKey) snapshot = event.detail.value
    else return
    listeners.forEach(listener => listener())
  }
  function save(value) {
    snapshot = parse(value)
    if (storageKey) {
      try { localStorage.setItem(storageKey, JSON.stringify(snapshot)) } catch { /* Keep in memory. */ }
      window.dispatchEvent(new CustomEvent(notifyEvent, { detail: { key: storageKey, value: snapshot } }))
    } else listeners.forEach(listener => listener())
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1 && storageKey) {
        window.addEventListener('storage', refresh)
        window.addEventListener(notifyEvent, refresh)
      }
      return () => {
        listeners.delete(listener)
        if (!listeners.size) {
          window.removeEventListener('storage', refresh)
          window.removeEventListener(notifyEvent, refresh)
        }
      }
    },
    update: patch => save({ ...snapshot, ...patch }),
    reset: () => save(defaults),
  }
}

const reducedQuery = '(prefers-reduced-motion: reduce)'
function listenMotion(listener) {
  const media = window.matchMedia(reducedQuery)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}

export function useChartPreferences(owner) {
  const key = accountStorageKey(owner, 'simulation-chart:v1')
  const store = useMemo(() => createPreferences(key), [key])
  const preferences = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const reduceMotion = useSyncExternalStore(listenMotion, () => window.matchMedia(reducedQuery).matches)
  return { preferences, updatePreferences: store.update, resetPreferences: store.reset, reduceMotion }
}
