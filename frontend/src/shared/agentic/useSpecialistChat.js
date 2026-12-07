import { useCallback, useEffect, useRef, useState } from 'react'
import { authenticatedFetch } from '../../features/auth/services/sessionClient'
import { streamSpecialistTurn } from './specialistStream'

const newId = () => crypto.randomUUID()

export function useSpecialistChat(agent, sessionId, scope = '') {
  const [chat, setChat] = useState(null)
  const [items, setItems] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(true)
  const [streaming, setStreaming] = useState(null)
  const [error, setError] = useState('')
  const lock = useRef(false)
  const epoch = useRef(0)
  const listVersion = useRef(0)
  const retry = useRef(null)
  const createKey = useRef(null)
  const request = useCallback(
    async (path = '', options = {}, params = {}) => {
      const query = new URLSearchParams(params)
      if (scope) query.set('scope', scope)
      const res = await authenticatedFetch(
        '/api/v1/public/agentic/chats/' + agent + path + '?' + query,
        {
          signal: AbortSignal.timeout(60000),
          ...options,
          headers: options.body ? { 'Content-Type': 'application/json' } : {},
          cache: 'no-store',
        },
        sessionId,
      )
      if (res.status === 204) return null
      const body = await res.json().catch(() => ({}))
      if (!res.ok)
        throw Object.assign(
          new Error(typeof body.detail === 'string' ? body.detail : 'Không tải được cuộc chat.'),
          { status: res.status },
        )
      return body
    },
    [agent, scope, sessionId],
  )

  const list = useCallback(
    async (q = '', offset = 0) => {
      const version = ++listVersion.current
      const result = await request('', {}, { q, offset: String(offset) })
      if (listVersion.current === version) {
        setItems((old) =>
          offset
            ? [...new Map([...old, ...result.items].map((item) => [item.id, item])).values()]
            : result.items,
        )
        setHasMore(result.has_more)
      }
      return result.items
    },
    [request],
  )

  useEffect(() => {
    const current = ++epoch.current
    lock.current = true
    async function restore() {
      try {
        const recent = await list()
        const saved = recent.length ? await request('/' + recent[0].id) : null
        if (epoch.current === current) {
          setChat(saved)
          setError('')
        }
      } catch (e) {
        if (epoch.current === current) setError(e.message)
      } finally {
        if (epoch.current === current) {
          lock.current = false
          setBusy(false)
        }
      }
    }
    void restore()
    return () => {
      epoch.current = current + 1
      listVersion.current = -1
    }
  }, [request, list])

  // Other open panels re-read their authenticated space. No transcript or ID is broadcast.
  function notifyChange() {
    if (typeof BroadcastChannel === 'undefined') return
    const sender = new BroadcastChannel('northstar-chat-' + agent)
    sender.postMessage(null)
    sender.close()
  }
  const selectedId = chat?.id
  useEffect(() => {
    let disposed = false
    let revision = 0
    async function sync() {
      if (lock.current || document.hidden) return
      const version = ++revision
      const active = () => !disposed && revision === version && !lock.current
      try {
        const rows = await list(filter)
        if (!active()) return
        let id = selectedId || rows[0]?.id
        let data = null
        if (id) {
          try {
            data = await request('/' + id)
          } catch (e) {
            if (e.status !== 404) throw e
            const recent = await list()
            id = recent[0]?.id
            if (id) data = await request('/' + id)
            if (active()) setFilter('')
          }
        }
        if (active()) setChat(data)
      } catch (e) {
        if (active()) setError(e.message)
      }
    }
    const channel =
      typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('northstar-chat-' + agent)
    if (channel) channel.onmessage = sync
    window.addEventListener('focus', sync)
    return () => {
      disposed = true
      channel?.close()
      window.removeEventListener('focus', sync)
    }
  }, [agent, selectedId, filter, request, list])

  async function act(work, onFailure) {
    if (lock.current) return false
    lock.current = true
    setBusy(true)
    setError('')
    const current = epoch.current
    const active = () => epoch.current === current
    try {
      await work(active)
      return true
    } catch (e) {
      if (active()) {
        onFailure?.(e)
        setError(e.message || 'Chưa kết nối được lịch sử.')
        if (e.status === 409 || e.status === 404) {
          retry.current = null
          try {
            const recent = await list(filter)
            const id = e.status === 409 && chat ? chat.id : recent[0]?.id
            const latest = id ? await request('/' + id) : null
            if (active()) setChat(latest)
          } catch {
            /* Keep the failed operation visible for retry. */
          }
        }
      }
      return false
    } finally {
      if (active()) {
        lock.current = false
        setBusy(false)
      }
    }
  }
  function create() {
    createKey.current ??= newId()
    return request('', { method: 'POST', body: JSON.stringify({ request_id: createKey.current }) })
  }
  function newChat() {
    return act(async (active) => {
      const created = await create()
      notifyChange()
      if (active()) {
        createKey.current = null
        retry.current = null
        setChat(created)
        setFilter('')
        await list()
      }
    })
  }
  function choose(id) {
    return act(async (active) => {
      const selected = await request('/' + id + '/select', { method: 'POST' })
      if (active()) {
        retry.current = null
        setChat(selected)
        setFilter('')
        await list()
      }
    })
  }
  function remove() {
    if (!chat) return
    return act(async (active) => {
      await request('/' + chat.id, { method: 'DELETE' })
      notifyChange()
      if (!active()) return
      retry.current = null
      setChat(null)
      setFilter('')
      const recent = await list()
      const next = recent.length ? await request('/' + recent[0].id) : null
      if (active()) setChat(next)
    })
  }
  function search(q) {
    setFilter(q)
    list(q).catch((e) => setError(e.message))
  }
  function more() {
    list(filter, items.length).catch((e) => setError(e.message))
  }
  function send(prompt, context, onUnavailable) {
    return act(
      async (active) => {
        const dest = chat || (await create())
        createKey.current = null
        if (active()) setChat(dest)
        const old = retry.current
        const body =
          old?.id === dest.id && old.body.prompt === prompt && old.body.revision === dest.revision
            ? old.body
            : { prompt, context, revision: dest.revision, request_id: newId() }
        retry.current = { id: dest.id, body }
        let updated
        if (agent !== 'quant') {
          if (active()) setStreaming({ question: prompt, answer: '', model: '', subject: '' })
          try {
            updated = await streamSpecialistTurn({
              agent,
              chatId: dest.id,
              scope,
              body,
              sessionId,
              onMeta: ({ model, subject }) => {
                if (active()) {
                  setStreaming((prev) => (prev ? { ...prev, model: model || '', subject: subject || '' } : prev))
                }
              },
              onDelta: (delta) => {
                if (active()) {
                  setStreaming((prev) => (prev ? { ...prev, answer: prev.answer + delta } : prev))
                }
              },
            })
          } finally {
            if (active()) setStreaming(null)
          }
        } else {
          updated = await request('/' + dest.id + '/turns', {
            method: 'POST',
            body: JSON.stringify(body),
          })
        }
        notifyChange()
        if (active()) {
          retry.current = null
          setChat(updated)
          setFilter('')
          list().catch((e) => setError(e.message))
        }
      },
      (e) => {
        if (e instanceof TypeError || e.name === 'TimeoutError' || e.status >= 500)
          onUnavailable?.(retry.current?.id || chat?.id || '')
      },
    )
  }
  return { chat, items, hasMore, filter, busy, streaming, error, search, more, newChat, choose, remove, send }
}
