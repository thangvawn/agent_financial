import { useCallback, useEffect, useRef, useState } from 'react'
import { discoverLearningPapers } from '../services/learningApi'

export function usePaperAutoDiscover({ docType, search, localMatchCount, onDiscovered }) {
  const [isDiscovering, setIsDiscovering] = useState(false)
  const [discoverStatus, setDiscoverStatus] = useState('')
  const queriedRef = useRef(new Set())
  const onDiscoveredRef = useRef(onDiscovered)
  onDiscoveredRef.current = onDiscovered

  const runDiscover = useCallback(async (rawQuery, force = false) => {
    const q = String(rawQuery || '').trim()
    const key = q.toLowerCase()
    if (q.length < 3) return
    if (!force && queriedRef.current.has(key)) return
    queriedRef.current.add(key)
    setIsDiscovering(true)
    setDiscoverStatus('Đang tìm & bổ sung paper liên quan...')
    try {
      const res = await discoverLearningPapers(q, { limit: 5 })
      const items = Array.isArray(res?.items) ? res.items : []
      if (items.length > 0) {
        onDiscoveredRef.current?.(items)
        const n = Number(res?.inserted || 0)
        setDiscoverStatus(n > 0
          ? `Đã bổ sung thêm ${n} bài nghiên cứu mới vào thư viện.`
          : `Đã tìm thấy ${items.length} bài nghiên cứu liên quan.`)
      } else {
        setDiscoverStatus('Chưa tìm thấy paper mới phù hợp từ OpenAlex / arXiv.')
      }
    } catch {
      setDiscoverStatus('Chưa kết nối được nguồn paper mở lúc này.')
    } finally {
      setIsDiscovering(false)
    }
  }, [])

  useEffect(() => {
    const q = String(search || '').trim()
    if (docType !== 'paper' || q.length < 3 || localMatchCount > 0) return
    const timer = setTimeout(() => { runDiscover(q, false) }, 600)
    return () => clearTimeout(timer)
  }, [docType, search, localMatchCount, runDiscover])

  const discoverNow = useCallback(() => runDiscover(search, true), [search, runDiscover])
  return { isDiscovering, discoverStatus, discoverNow }
}
