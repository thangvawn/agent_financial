import { authenticatedFetch } from '../../features/auth/services/sessionClient'

export async function streamSpecialistTurn({ agent, chatId, scope, body, sessionId, signal, onMeta, onDelta }) {
  const query = new URLSearchParams()
  if (scope) query.set('scope', scope)
  const url = `/api/v1/public/agentic/chats/${agent}/${chatId}/turns/stream?${query}`
  const timeoutSignal = AbortSignal.timeout(75000)
  const combinedSignal = signal && typeof AbortSignal.any === 'function'
    ? AbortSignal.any([signal, timeoutSignal])
    : (signal || timeoutSignal)
  const res = await authenticatedFetch(
    url,
    {
      method: 'POST',
      signal: combinedSignal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    },
    sessionId,
  )
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw Object.assign(
      new Error(typeof err.detail === 'string' ? err.detail : 'Không thể kết nối trợ lý.'),
      { status: res.status },
    )
  }
  if (!res.body) throw new Error('Trình duyệt không hỗ trợ đọc luồng phản hồi.')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finalChat = null

  const handleBlock = (block) => {
    let eventName = 'message'
    const dataLines = []
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) eventName = line.slice(6).trim()
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
    }
    if (!dataLines.length) return
    let payload
    try {
      payload = JSON.parse(dataLines.join('\n'))
    } catch {
      return
    }
    if (eventName === 'meta') onMeta?.(payload)
    else if (eventName === 'delta' && payload.delta) onDelta?.(payload.delta)
    else if (eventName === 'error') throw new Error(payload.detail || 'Phản hồi bị gián đoạn. Hãy thử lại.')
    else if (eventName === 'done') finalChat = payload
  }

  try {
    while (true) {
      const { done, value } = await reader.read()
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done })
      const parts = buffer.split(/\r?\n\r?\n/)
      buffer = parts.pop() || ''
      for (const part of parts) {
        if (part.trim()) handleBlock(part)
      }
      if (done) break
    }
    if (buffer.trim()) handleBlock(buffer)
  } finally {
    reader.cancel().catch(() => {})
    try { reader.releaseLock() } catch { /* already released */ }
  }
  if (!finalChat) throw new Error('Phản hồi bị gián đoạn trước khi hoàn tất.')
  return finalChat
}
