import { authenticatedFetch } from '../../auth/services/sessionClient.js'

function formatErrorMessage(payload, status) {
  if (status === 401) return 'Phiên học đã hết hạn. Vui lòng đăng nhập lại.'
  if (status === 403) return 'Tài khoản này không có quyền thực hiện thao tác.'
  const detail = payload?.detail
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (item && typeof item === 'object') {
          const loc = Array.isArray(item.loc) ? item.loc.join('.') : ''
          return loc ? `${loc}: ${item.msg || ''}`.trim() : String(item.msg || '')
        }
        return String(item)
      })
      .filter(Boolean)
      .join('; ') || `Request failed: ${status}`
  }
  if (typeof detail === 'string' && detail) return detail
  if (typeof payload?.message === 'string' && payload.message) return payload.message
  return `Request failed: ${status}`
}

async function expectJson(response) {
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(formatErrorMessage(payload, response.status))
  }
  return payload
}

export async function prepareVideoAgent(sessionId, lessonId, { sourceUrl, transcriptText, language = 'vi', forceRefresh = false } = {}) {
  const response = await authenticatedFetch(`/api/v1/public/learning/lessons/${encodeURIComponent(lessonId)}/video-agent/prepare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source_url: sourceUrl || undefined,
      transcript_text: transcriptText || undefined,
      language,
      force_refresh: forceRefresh,
    }),
  }, sessionId)
  return expectJson(response)
}

export async function fetchVideoAgentCheckpoint(sessionId, lessonId, { sourceUrl, currentTimeSeconds = 0 } = {}) {
  const params = new URLSearchParams({ current_time_seconds: String(Math.max(0, currentTimeSeconds || 0)) })
  if (sourceUrl) params.set('source_url', sourceUrl)
  const response = await authenticatedFetch(`/api/v1/public/learning/lessons/${encodeURIComponent(lessonId)}/video-agent/checkpoint?${params.toString()}`, {}, sessionId)
  return expectJson(response)
}

export async function gradeVideoAgentCheckpoint(sessionId, lessonId, checkpointId, responseText) {
  const response = await authenticatedFetch(`/api/v1/public/learning/lessons/${encodeURIComponent(lessonId)}/video-agent/checkpoint/grade`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ checkpoint_id: checkpointId, response: responseText }),
  }, sessionId)
  return expectJson(response)
}

export async function askVideoAgent(sessionId, lessonId, { question, sourceUrl, currentTimeSeconds = 0, windowSeconds = 45 } = {}) {
  const response = await authenticatedFetch(`/api/v1/public/learning/lessons/${encodeURIComponent(lessonId)}/video-agent/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      source_url: sourceUrl || undefined,
      current_time_seconds: Math.max(0, currentTimeSeconds || 0),
      window_seconds: windowSeconds,
      language: 'vi',
    }),
  }, sessionId)
  return expectJson(response)
}

const inFlightCatalog = new Map()

export async function fetchLearningCatalog(kind = 'video', { topic, tier, language, limit, offset } = {}) {
  const params = new URLSearchParams({ kind })
  if (topic) params.set('topic', topic)
  if (tier) params.set('tier', tier)
  if (language) params.set('language', language)
  if (limit) params.set('limit', String(limit))
  if (offset) params.set('offset', String(offset))
  const key = params.toString()
  if (inFlightCatalog.has(key)) return inFlightCatalog.get(key)
  const task = fetch(`/api/v1/public/learning/catalog?${key}`).then(expectJson)
  inFlightCatalog.set(key, task)
  try {
    return await task
  } finally {
    inFlightCatalog.delete(key)
  }
}

// Folder counts and bilingual search use the entire paper catalog, including older pages.
export async function fetchPaperCatalog({ signal } = {}) {
  const papers = new Map()
  let offset = 0
  const limit = 120
  let warning = false
  try {
    while (!signal?.aborted) {
      const page = await fetchLearningCatalog('paper', { offset, limit })
      const rows = page?.items
      if (page?.warning || !Array.isArray(rows)) {
        warning = true
        break
      }
      const before = papers.size
      for (const paper of rows) papers.set(paper.paper_id, paper)
      offset += rows.length
      if (page.total == null || offset >= page.total) break
      if (papers.size === before) {
        warning = true
        break
      }
    }
  } catch {
    warning = true
  }
  return { items: [...papers.values()], warning }
}

export async function fetchCheckpoint(sessionIdOrLessonOrOptions, lessonIdOrOptions, maybeDifficulty) {
  let sessionId, lessonId, difficulty
  if (typeof sessionIdOrLessonOrOptions === 'object' && sessionIdOrLessonOrOptions !== null) {
    lessonId = sessionIdOrLessonOrOptions.lesson_id || sessionIdOrLessonOrOptions.lessonId
    difficulty = sessionIdOrLessonOrOptions.difficulty
    sessionId = sessionIdOrLessonOrOptions.session_id || sessionIdOrLessonOrOptions.sessionId
  } else if (typeof lessonIdOrOptions === 'object' && lessonIdOrOptions !== null) {
    lessonId = sessionIdOrLessonOrOptions
    difficulty = lessonIdOrOptions.difficulty
    sessionId = lessonIdOrOptions.session_id || lessonIdOrOptions.sessionId
  } else if (maybeDifficulty !== undefined) {
    sessionId = sessionIdOrLessonOrOptions
    lessonId = lessonIdOrOptions
    difficulty = maybeDifficulty
  } else if (sessionIdOrLessonOrOptions && lessonIdOrOptions) {
    if (String(sessionIdOrLessonOrOptions).startsWith('lesson_')) {
      lessonId = sessionIdOrLessonOrOptions
      difficulty = lessonIdOrOptions
    } else {
      sessionId = sessionIdOrLessonOrOptions
      lessonId = lessonIdOrOptions
    }
  } else {
    lessonId = sessionIdOrLessonOrOptions
  }

  const params = new URLSearchParams()
  if (lessonId) params.set('lesson_id', lessonId)
  if (difficulty) params.set('difficulty', difficulty)

  const response = await authenticatedFetch(`/api/v1/public/learning/checkpoint?${params.toString()}`, {}, sessionId)
  return expectJson(response)
}

export async function gradeCheckpoint(sessionIdOrPayload, checkpointId, responseText) {
  let sessionId, checkpoint_id, response
  if (typeof sessionIdOrPayload === 'object' && sessionIdOrPayload !== null) {
    checkpoint_id = sessionIdOrPayload.checkpoint_id || sessionIdOrPayload.checkpointId
    response = sessionIdOrPayload.response
    sessionId = sessionIdOrPayload.session_id || sessionIdOrPayload.sessionId
  } else if (responseText !== undefined) {
    sessionId = sessionIdOrPayload
    checkpoint_id = checkpointId
    response = responseText
  } else {
    checkpoint_id = sessionIdOrPayload
    response = checkpointId
  }

  const res = await authenticatedFetch('/api/v1/public/learning/checkpoint/grade', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schema_version: '1.0.0',
      checkpoint_id,
      response,
    }),
  }, sessionId)
  return expectJson(res)
}

export async function completeCheckpoint(sessionIdOrPayload, verifiedEventId, idempotencyKey, confirmationId) {
  let sessionId, verified_event_id, idempotency_key, confirmation_id
  if (typeof sessionIdOrPayload === 'object' && sessionIdOrPayload !== null) {
    verified_event_id = sessionIdOrPayload.verified_event_id || sessionIdOrPayload.verifiedEventId
    idempotency_key = sessionIdOrPayload.idempotency_key || sessionIdOrPayload.idempotencyKey
    confirmation_id = sessionIdOrPayload.confirmation_id || sessionIdOrPayload.confirmationId
    sessionId = sessionIdOrPayload.session_id || sessionIdOrPayload.sessionId
  } else if (idempotencyKey !== undefined) {
    sessionId = sessionIdOrPayload
    verified_event_id = verifiedEventId
    idempotency_key = idempotencyKey
    confirmation_id = confirmationId
  } else {
    verified_event_id = sessionIdOrPayload
    idempotency_key = verifiedEventId
  }

  const res = await authenticatedFetch('/api/v1/public/learning/checkpoint/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      schema_version: '1.0.0',
      verified_event_id,
      idempotency_key,
      confirmation_id: confirmation_id || `conf_${Date.now()}`,
    }),
  }, sessionId)
  return expectJson(res)
}

export async function discoverLearningPapers(query, { limit = 5, signal } = {}) {
  const res = await fetch('/api/v1/public/learning/catalog/papers/discover', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, limit }),
  })
  return expectJson(res)
}
