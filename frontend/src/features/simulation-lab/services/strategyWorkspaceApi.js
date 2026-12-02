import { authenticatedFetch } from '../../auth/services/sessionClient'

export async function workspaceRequest(session, path, body, signal, method) {
  const opts =
    body === undefined
      ? { signal, method }
      : {
          method: 'POST',
          signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
  const r = await authenticatedFetch('/api/v1/public/simulation/workspace/' + path, opts, session)
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((issue) => [issue.loc?.at(-1), issue.msg].filter(Boolean).join(' · ')).join('; ')
      : data.detail
    throw new Error(
      typeof detail === 'string' && detail ? detail : 'Không thực hiện được yêu cầu (' + r.status + ').',
    )
  }
  return data
}

export const money = (n) => Number(n ?? 0).toLocaleString('vi-VN', { maximumFractionDigits: 0 })
export const percent = (n) => Number(n ?? 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + '%'

export function backtestDates(feed, manifest, now = Date.now()) {
  const clock = new Date(now + 7 * 60 * 60 * 1000)
  if (clock.getUTCHours() < 15) clock.setUTCDate(clock.getUTCDate() - 1)
  const cutoff = clock.toISOString().slice(0, 10)
  const end = manifest?.requested_end || [feed?.lastDate?.slice(0, 10) || cutoff, cutoff].sort()[0]
  const fallback = new Date(end + 'T00:00:00Z')
  fallback.setUTCFullYear(fallback.getUTCFullYear() - 1)
  const start =
    manifest?.requested_start || feed?.firstDate?.slice(0, 10) || fallback.toISOString().slice(0, 10)
  return { start, end }
}

export function workspaceRequestId() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID()
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  return Array.from(
    bytes,
    (byte, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + byte.toString(16).padStart(2, '0'),
  ).join('')
}
