import { useEffect, useState } from 'react'
import { discoverLearningPapers } from '../services/learningApi'

export function usePaperAutoDiscover({ docType, search, localMatchCount, catalogReady, onDiscovered }) {
  const query = search.trim()
  const enabled = catalogReady && docType === 'paper' && query.length >= 3 && query.length <= 200
  const [retry, setRetry] = useState({ query: '', count: 0 })
  const [result, setResult] = useState(null)
  const shouldDiscover = enabled && localMatchCount === 0
  useEffect(() => {
    if (!shouldDiscover) return
    const controller = new AbortController()
    async function discover() {
      setResult({ query, pending: true, message: 'Đang tìm bài nghiên cứu liên quan…' })
      try {
        const data = await discoverLearningPapers(query, { limit: 5, signal: controller.signal })
        if (controller.signal.aborted) return
        const items = Array.isArray(data?.items) ? data.items : []
        if (items.length) onDiscovered(items, query)
        const message = items.length
          ? `Đã tìm thấy ${items.length} bài nghiên cứu liên quan.`
          : 'Chưa tìm thấy bài nghiên cứu phù hợp từ OpenAlex hoặc arXiv.'
        setResult({ query, message })
      } catch {
        if (!controller.signal.aborted) setResult({ query, message: 'Chưa kết nối được nguồn bài nghiên cứu.' })
      }
    }
    const timer = setTimeout(discover, retry.query === query ? 0 : 600)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [shouldDiscover, query, retry, onDiscovered])

  const current = enabled && result?.query === query ? result : null
  return {
    isDiscovering: Boolean(shouldDiscover && current?.pending),
    discoverStatus: current?.pending && !shouldDiscover ? '' : current?.message || '',
    discoverNow: () => setRetry(previous => ({ query, count: previous.count + 1 })),
  }
}
