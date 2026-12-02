import { authenticatedFetch } from '../../auth/services/sessionClient.js'

const BASE = '/api/v1/public/learning/library'

async function nbRequest(sessionId, path, options = {}) {
  const response = await authenticatedFetch(BASE + path, options, sessionId)
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const detail = Array.isArray(body?.detail)
      ? body.detail[0]?.msg || 'Dữ liệu không hợp lệ'
      : body?.detail
    throw new Error(detail || 'Không thể kết nối Notebook Studio')
  }
  return response.json()
}

export function fetchNotebookLmMap(sessionId) {
  return nbRequest(sessionId, '/notebooklm-map')
}

export function fetchItemNotebookLm(sessionId, itemId) {
  return nbRequest(sessionId, `/items/${itemId}/notebooklm`)
}

export function saveItemNotebookLm(sessionId, itemId, notebooklmUrl) {
  return nbRequest(sessionId, `/items/${itemId}/notebooklm`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notebooklm_url: notebooklmUrl }),
  })
}

export function searchItemPages(sessionId, itemId, query) {
  return nbRequest(sessionId, `/items/${itemId}/search?q=${encodeURIComponent(query)}`)
}

export function fetchItemExcerpt(sessionId, itemId, page = 1, span = 5) {
  return nbRequest(sessionId, `/items/${itemId}/excerpt?page=${page}&span=${span}`)
}

export function assistItemPage(sessionId, itemId, payload) {
  return nbRequest(sessionId, `/items/${itemId}/assist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

async function downloadAuthenticatedBlob(sessionId, path, fallbackFilename) {
  const response = await authenticatedFetch(BASE + path, {}, sessionId)
  if (!response.ok) throw new Error('Không thể tải file cho NotebookLM')
  const disposition = response.headers.get('content-disposition') || ''
  const match = disposition.match(/filename="?([^"]+)"?/i)
  const filename = match?.[1] || fallbackFilename
  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  return filename
}

export function downloadNotebookMarkdown(sessionId, itemId) {
  return downloadAuthenticatedBlob(sessionId, `/items/${itemId}/export.md`, 'tai-lieu-notebooklm.md')
}

export function downloadLibraryPdf(sessionId, itemId) {
  return downloadAuthenticatedBlob(sessionId, `/items/${itemId}/file.pdf`, 'tai-lieu-goc.pdf')
}
