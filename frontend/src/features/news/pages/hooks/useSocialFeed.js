import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchSocialFeed, socialRequest } from '../../services/socialApi'

export function socialFilters(search = '') {
  const p = new URLSearchParams(search)
  const pick = (name, choices, fallback) => choices.includes(p.get(name)) ? p.get(name) : fallback
  return { market: pick('market', ['all', 'vietnam', 'global'], 'all'),
    platform: pick('platform', ['all', 'youtube', 'reddit', 'facebook', 'tiktok', 'x', 'threads'], 'all'),
    scope: pick('scope', ['all', 'watchlist', 'saved'], 'all'),
    hours: pick('hours', ['24', '168'], '168'), q: (p.get('q') || '').slice(0, 120) }
}

export default function useSocialFeed(sessionId) {
  const [filters, setFilters] = useState(() => socialFilters(window.location.search))
  const [data, setData] = useState(null)
  const [sourceData, setSourceData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [moreError, setMoreError] = useState('')
  const [expired, setExpired] = useState(false)
  const [sourceError, setSourceError] = useState('')
  const [version, setVersion] = useState(0)
  const [sourceVersion, setSourceVersion] = useState(0)
  const [pending, setPending] = useState(false)
  const generation = useRef(0)
  const previousRequest = useRef(null)
  const moreBusy = useRef(false)
  const moreController = useRef(null)
  const bookmarks = useRef(new Map())
  const changedJob = useRef('')
  const dataRef = useRef(null)
  useEffect(() => {
    dataRef.current = data
  }, [data])
  const scopeKey = JSON.stringify(filters)
  const activeData = data?.scopeKey === scopeKey ? data : null
  const refresh = useCallback(() => { setPending(false); setVersion(n => n + 1) }, [])
  const refreshSources = useCallback(() => setSourceVersion(n => n + 1), [])
  const updateFilters = useCallback(patch => {
    const next = { ...socialFilters(window.location.search), ...patch }
    const url = new URL(window.location.href)
    for (const [key, value] of Object.entries(next)) {
      if (value) url.searchParams.set(key, value)
      else url.searchParams.delete(key)
    }
    window.history.replaceState(window.history.state, '', url)
    setFilters(next)
  }, [])

  const bookmarkChanged = useCallback((postId, saved) => {
    bookmarks.current.set(postId, saved)
    setData(previous => previous && ({ ...previous, topics: previous.topics.map(topic =>
      topic.lead.id === postId ? { ...topic, lead: { ...topic.lead, saved } } : topic) }))
    if (filters.scope === 'saved') refresh()
  }, [filters.scope, refresh])

  useEffect(() => {
    const onPop = () => setFilters(socialFilters(window.location.search))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const id = ++generation.current
    moreBusy.current = false
    setLoading(true); setError(''); setMoreError(''); setExpired(false); setLoadingMore(false); setPending(false)
    const requestFilters = JSON.parse(scopeKey)
    const previous = previousRequest.current
    // Only typing waits: opening, refreshing, clearing and discrete filters fetch immediately.
    const debounceSearch = previous !== null && Boolean(requestFilters.q) && previous.sessionId === sessionId
      && previous.version === version && previous.filters.q !== requestFilters.q
      && ['market', 'platform', 'scope', 'hours'].every(key => previous.filters[key] === requestFilters[key])
    previousRequest.current = { sessionId, filters: requestFilters, version }
    const runFetch = () => {
      fetchSocialFeed(sessionId, requestFilters, { signal: controller.signal })
        .then(result => {
          if (id === generation.current) setData({ ...result, scopeKey, pages: 1,
            topics: result.topics.map(topic => bookmarks.current.has(topic.lead.id)
              ? { ...topic, lead: { ...topic.lead, saved: bookmarks.current.get(topic.lead.id) } } : topic) })
        })
        .catch(e => { if (e.name !== 'AbortError' && id === generation.current) setError(e.message) })
        .finally(() => { if (id === generation.current) setLoading(false) })
    }
    const timer = debounceSearch ? setTimeout(runFetch, 250) : null
    if (!debounceSearch) runFetch()
    return () => { clearTimeout(timer); controller.abort(); moreController.current?.abort(); generation.current = id + 1 }
  }, [sessionId, scopeKey, version])

  const loadMore = useCallback(async () => {
    if (moreBusy.current || !activeData?.next_cursor || loading) return
    const id = generation.current
    moreBusy.current = true; setLoadingMore(true); setMoreError('')
    const controller = new AbortController()
    moreController.current = controller
    try {
      const result = await fetchSocialFeed(sessionId, filters, { cursor: activeData.next_cursor, signal: controller.signal })
      if (id === generation.current) setData(previous => ({ ...result, scopeKey, pages: previous.pages + 1,
        topics: [...previous.topics, ...result.topics.filter(t => !previous.topics.some(p => p.id === t.id))]
          .map(topic => bookmarks.current.has(topic.lead.id) ? { ...topic, lead: { ...topic.lead, saved: bookmarks.current.get(topic.lead.id) } } : topic) }))
    } catch (e) {
      if (id === generation.current) {
        setExpired(e.status === 410)
        setMoreError(e.message)
      }
    } finally {
      if (id === generation.current) { moreBusy.current = false; setLoadingMore(false) }
    }
  }, [sessionId, filters, scopeKey, activeData, loading])

  useEffect(() => {
    let stopped = false
    let busy = false
    const controller = new AbortController()
    async function poll() {
      if (busy || document.hidden) return
      busy = true
      try {
        const result = await socialRequest('/sources', sessionId, { signal: controller.signal })
        if (stopped) return
        setSourceData(result); setSourceError('')
        const signature = JSON.stringify(result.jobs.filter(j => ['succeeded', 'failed', 'cancelled'].includes(j.status)).map(j => [j.id, j.updated_at]))
        if (changedJob.current && changedJob.current !== signature) {
          if (dataRef.current?.pages > 1) setPending(true)
          else refresh()
        }
        changedJob.current = signature
      } catch (e) {
        if (!stopped && e.name !== 'AbortError') setSourceError(e.message)
      } finally { busy = false }
    }
    poll()
    const timer = setInterval(poll, 10000)
    window.addEventListener('focus', poll)
    document.addEventListener('visibilitychange', poll)
    return () => { stopped = true; controller.abort(); clearInterval(timer); window.removeEventListener('focus', poll); document.removeEventListener('visibilitychange', poll) }
  }, [sessionId, refresh, sourceVersion])

  return { filters, updateFilters, data: activeData, sourceData, loading, loadingMore, error, moreError, expired,
    sourceError, pending, refresh, refreshSources, loadMore, bookmarkChanged }
}
