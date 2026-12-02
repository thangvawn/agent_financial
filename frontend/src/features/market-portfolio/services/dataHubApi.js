const clientHistoryCache = new Map()
const inflightHistory = new Map()

const clientTerminalCache = new Map()
const inflightTerminal = new Map()

const clientSnapshotCache = new Map()

function getHistoryTtl(interval) {
  const norm = (interval || '1d').toLowerCase()
  if (norm === '1m') return 15_000
  if (['5m', '15m', '30m'].includes(norm)) return 30_000
  if (['1h', '4h'].includes(norm)) return 90_000
  return 300_000 // 5 minutes for daily / weekly
}

export function clearDataHubClientCache() {
  clientHistoryCache.clear()
  clientTerminalCache.clear()
  clientSnapshotCache.clear()
}

async function expectJson(response) {
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const message = payload?.detail || payload?.message || `Request failed: ${response.status}`
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message))
  }
  return payload
}

export async function fetchGlobalTerminal({ view = 'dashboard', refresh = false, signal, overviewOnly = false } = {}) {
  const key = overviewOnly ? 'overview-indices' : view || 'dashboard'
  const now = Date.now()
  const cached = clientTerminalCache.get(key)
  if (!refresh && cached && (now - cached.ts) < 20_000) {
    return cached.data
  }
  if (!refresh && inflightTerminal.has(key)) {
    return consumeSharedPromise(inflightTerminal.get(key), signal)
  }

  const promise = (async () => {
    try {
      const params = new URLSearchParams({ view })
      if (refresh) params.set('refresh', 'true')
      const url = overviewOnly ? '/api/v1/public/data-hub/topics/global:indices' : `/api/v1/public/data-hub/global-terminal?${params}`
      const response = await fetch(url, {
        signal: AbortSignal.timeout(30_000),
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      })
      const body = await expectJson(response)
      const data = overviewOnly ? {
        terminal: { as_of: body.last_success_at, freshness: body.freshness, poll_interval_seconds: 60 },
        widgets: { global_indices: body.payload?.items || [] },
      } : body
      if (data) {
        clientTerminalCache.set(key, { data, ts: Date.now() })
      }
      return data
    } finally {
      inflightTerminal.delete(key)
    }
  })()

  inflightTerminal.set(key, promise)
  return consumeSharedPromise(promise, signal)
}

function consumeSharedPromise(promise, signal) {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(signal.reason || new DOMException('Aborted', 'AbortError'))
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason || new DOMException('Aborted', 'AbortError'))
    signal.addEventListener('abort', abort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort))
  })
}

export async function fetchInstrumentHistory(symbol, { period = '6mo', interval = '1d', signal, forceRefresh = false } = {}) {
  const key = `${(symbol || '').toUpperCase()}:${period}:${interval}`
  const now = Date.now()
  const cached = clientHistoryCache.get(key)
  const ttl = getHistoryTtl(interval)

  if (!forceRefresh && cached && (now - cached.ts) < ttl) {
    return cached.data
  }

  if (inflightHistory.has(key)) {
    return consumeSharedPromise(inflightHistory.get(key), signal)
  }

  const promise = (async () => {
    try {
      const params = new URLSearchParams({ period, interval })
      if (forceRefresh) params.set('refresh', 'true')
      const response = await fetch(`/api/v1/public/data-hub/instruments/${encodeURIComponent(symbol)}/history?${params}`, {
        signal: AbortSignal.timeout(30_000),
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      })
      const data = await expectJson(response)
      if (data && Array.isArray(data.points) && data.points.length > 0) {
        clientHistoryCache.set(key, { data, ts: Date.now() })
      }
      return data
    } finally {
      inflightHistory.delete(key)
    }
  })()

  inflightHistory.set(key, promise)
  return consumeSharedPromise(promise, signal)
}

export async function fetchVnSnapshot({ sort = 'market_cap_desc', exchange = '', search = '', industry = '', limit = 50, offset = 0, refresh = false, signal } = {}) {
  const key = JSON.stringify([sort, exchange, search, industry, limit, offset])
  const cached = clientSnapshotCache.get(key)
  if (!refresh && cached && (Date.now() - cached.ts) < 15_000) return cached.data
  const params = new URLSearchParams({ sort, limit: String(limit), offset: String(offset) })
  if (exchange) params.set('exchange', exchange)
  if (search) params.set('search', search)
  if (industry) params.set('industry', industry)
  if (refresh) params.set('refresh', 'true')
  // Each selection owns its request; aborting A must not poison a later A→B→A navigation.
  const data = await expectJson(await fetch(`/api/v1/public/data-hub/vn-market/snapshot?${params}`, {
    signal, cache: 'no-store', headers: { Accept: 'application/json' },
  }))
  if (data && !signal?.aborted) clientSnapshotCache.set(key, { data, ts: Date.now() })
  return data
}
