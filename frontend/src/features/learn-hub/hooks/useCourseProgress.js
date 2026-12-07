import { useCallback, useEffect, useState } from 'react'
import { authenticatedFetch } from '../../auth/services/sessionClient.js'
import { accountStorageKey } from '../../../shared/auth/accountContext'

const base = '/api/v1/public/learning/progress'

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}

function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* API is still available. */ }
}

function lessonIds(values) {
  return Array.isArray(values) ? values.filter(value => typeof value === 'string' && value) : []
}

export function useCourseProgress(accountId, sessionId) {
  const key = accountStorageKey(accountId, 'completed-lessons')
  const [state, setState] = useState({ key: null, ids: [], warning: '' })
  const [revision, setRevision] = useState(0)
  const retry = useCallback(() => setRevision(n => n + 1), [])

  useEffect(() => {
    if (!key || !sessionId) return
    const controller = new AbortController()
    const pendingKey = key + ':pending'
    const legacyKey = 'northstar.learn-hub.progress:' + sessionId
    const old = read(legacyKey, {})
    const migrated = Object.values(old).flatMap(lessonIds)
    if (migrated.length) {
      write(pendingKey, [...new Set([...lessonIds(read(pendingKey, [])), ...migrated])])
    }
    function publish(warning = '') {
      if (!controller.signal.aborted) setState({
        key, ids: [...new Set([...lessonIds(read(key, [])), ...lessonIds(read(pendingKey, []))])], warning,
      })
    }
    async function sync() {
      try {
        const options = { signal: controller.signal }
        const res = await authenticatedFetch(base, options, sessionId)
        if (!res.ok) throw new Error()
        const { completed } = await res.json()
        if (controller.signal.aborted) return
        write(key, completed)
        for (const id of lessonIds(read(pendingKey, []))) {
          const saved = await authenticatedFetch(base + '/' + encodeURIComponent(id), { ...options, method: 'PUT' }, sessionId)
          if (!saved.ok) throw new Error()
          if (controller.signal.aborted) return
          write(key, [...new Set([...read(key, []), id])])
          write(pendingKey, read(pendingKey, []).filter(other => other !== id))
        }
        if (migrated.length) localStorage.removeItem(legacyKey)
        publish()
      } catch {
        publish('Chưa đồng bộ tiến độ với tài khoản.')
      }
    }
    publish()
    void sync()
    window.addEventListener('online', retry)
    return () => { controller.abort(); window.removeEventListener('online', retry) }
  }, [key, sessionId, revision, retry])

  function mark(id) {
    if (!key || !id) return
    const pendingKey = key + ':pending'
    write(pendingKey, [...new Set([...lessonIds(read(pendingKey, [])), id])])
    retry()
  }
  return { completed: new Set(state.key === key ? state.ids : []), warning: state.key === key ? state.warning : '', mark, retry }
}
