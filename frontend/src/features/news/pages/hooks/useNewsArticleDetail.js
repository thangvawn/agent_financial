import { useEffect, useRef, useState } from 'react'
import { fetchArticleDetail } from '../../services'

const CACHE_MS = 60_000
const MAX_ENTRIES = 20

export default function useNewsArticleDetail(articleId, sourceVersion) {
  const cache = useRef(new Map())
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!articleId) return
    const entries = cache.current
    const saved = entries.get(articleId)
    if (saved && saved.version === sourceVersion && saved.expiresAt > Date.now()) {
      setResult({ id: articleId, detail: saved.detail })
      return
    }

    const controller = new AbortController()
    setResult({ id: articleId, loading: true })
    fetchArticleDetail(articleId, { signal: controller.signal }).then(detail => {
      if (controller.signal.aborted) return
      entries.delete(articleId)
      entries.set(articleId, { detail, version: sourceVersion, expiresAt: Date.now() + CACHE_MS })
      if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value)
      setResult({ id: articleId, detail })
    }).catch(() => {
      if (!controller.signal.aborted) {
        setResult({ id: articleId, error: 'Không tải được chi tiết bài viết.' })
      }
    })
    return () => controller.abort()
  }, [articleId, sourceVersion, attempt])

  const current = articleId && result?.id === articleId ? result : null
  return {
    detail: current?.detail || null,
    loading: Boolean(articleId && (!current || current.loading)),
    error: current?.error || '',
    retry: () => {
      cache.current.delete(articleId)
      setAttempt(n => n + 1)
    },
  }
}
