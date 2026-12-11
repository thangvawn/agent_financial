import { authenticatedFetch } from '../../auth/services/sessionClient.js'

const BASE = '/api/v1/public/learning/research/papers'
export const statusLabel = {
  queued: 'Chờ xử lý',
  fetching: 'Đang lấy nguồn',
  preparing: 'Đang phân đoạn',
  translating: 'Đang dịch',
  validating: 'Đang kiểm tra',
  repairing: 'Đang sửa bản dịch',
  building: 'Đang dựng PDF',
  reviewing: 'Đang rà soát',
  completed: 'Đã dịch',
  failed: 'Dịch thất bại',
  cancelled: 'Đã hủy',
}
export const languages = { vi: 'Tiếng Việt', en: 'English', fr: 'Français' }
export const isActive = (status) => !['completed', 'cancelled', 'failed'].includes(status)
export const fileUrl = (id, kind) => `${BASE}/${encodeURIComponent(id)}/files/${kind}.pdf`

async function request(path, sessionId, options = {}) {
  const response = await authenticatedFetch(BASE + path, { ...options, cache: 'no-store' }, sessionId)
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (!response.ok)
    throw new Error(
      typeof data?.detail === 'string' ? data.detail : 'Yêu cầu thất bại. Vui lòng thử lại.',
    )
  return data
}
export const listPapers = (sessionId, signal) => request('', sessionId, { signal })
export const catalogSelection = (sessionId, id, signal) =>
  request('/catalog/' + encodeURIComponent(id), sessionId, { signal })

export function addPaper(sessionId, { file, source, language, provider, catalogId }) {
  if (file) {
    if (!file.size || file.size > 16 * 1024 * 1024)
      throw new Error('Chọn PDF có dung lượng từ 1 byte đến 16 MB.')
    const query = new URLSearchParams({ title: file.name.slice(0, 240), language, provider })
    if (catalogId) query.set('catalog_id', catalogId)
    return request('/upload?' + query, sessionId, {
      method: 'POST',
      headers: { 'Content-Type': 'application/pdf' },
      body: file,
    })
  }
  if (catalogId) return request('/catalog/' + encodeURIComponent(catalogId), sessionId, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language, provider }),
  })
  return request('/import', sessionId, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source, language, provider }),
  })
}
export function paperAction(sessionId, id, action) {
  const path = '/' + encodeURIComponent(id)
  return action === 'delete'
    ? request(path, sessionId, { method: 'DELETE' })
    : request(path + '/' + action, sessionId, { method: 'POST' })
}
export async function downloadPdf(sessionId, paper, kind) {
  const res = await authenticatedFetch(fileUrl(paper.id, kind) + '?download=true', {}, sessionId)
  if (!res.ok) throw new Error('Không tải được PDF. Vui lòng mở lại tài liệu.')
  const url = URL.createObjectURL(await res.blob())
  const link = document.createElement('a')
  link.href = url
  link.download =
    paper.title.replace(/[\\/:*?"<>|]/g, '-').replace(/\.pdf$/i, '') +
    '-' +
    (kind === 'original' ? 'original' : paper.language) +
    '.pdf'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 10000)
}

const KEYS = '/api/v1/public/learning/research/keys'
export async function personalKeys(sessionId, signal) {
  const response = await authenticatedFetch(KEYS, { signal, cache: 'no-store' }, sessionId)
  if (!response.ok) throw new Error('Không tải được danh sách dịch vụ.')
  return response.json()
}

export async function updatePersonalKey(sessionId, provider, value) {
  if (value !== null && !window.isSecureContext)
    throw new Error('Mở Northstar qua HTTPS hoặc localhost để lưu khóa API.')
  const options =
    value === null
      ? { method: 'DELETE' }
      : {
          method: 'PUT',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: value,
        }
  const response = await authenticatedFetch(
    KEYS + '/' + encodeURIComponent(provider),
    options,
    sessionId,
  )
  if (!response.ok) {
    const result = await response.json().catch(() => ({}))
    throw new Error(
      typeof result.detail === 'string' ? result.detail : 'Không cập nhật được khóa cá nhân.',
    )
  }
}

export async function activateAiService(sessionId, provider) {
  const response = await authenticatedFetch(
    KEYS + '/active/' + encodeURIComponent(provider),
    { method: 'PUT', cache: 'no-store' },
    sessionId,
  )
  if (!response.ok) {
    const result = await response.json().catch(() => ({}))
    throw new Error(typeof result.detail === 'string' ? result.detail : 'Không đổi được dịch vụ AI.')
  }
}
