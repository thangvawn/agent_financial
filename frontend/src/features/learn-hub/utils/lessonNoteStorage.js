import { accountStorageKey } from '../../../shared/auth/accountContext.js'

const legacyPrefix = sessionId => `northstar.learn-hub.notes:${sessionId || 'anonymous'}:`
const accountPrefix = accountId => accountStorageKey(accountId, 'lesson-notes:')

export function lessonNoteKeys(accountId, sessionId, courseId, lessonId) {
  const suffix = `${courseId || 'course'}:${lessonId || 'lesson'}`
  const legacy = legacyPrefix(sessionId) + suffix
  return { current: accountId ? accountPrefix(accountId) + suffix : legacy, legacy }
}

export function migrateSessionNotes(storage, sessionId, verifiedAccountId) {
  if (!sessionId || !verifiedAccountId) return
  const from = legacyPrefix(sessionId)
  for (const key of Object.keys(storage).filter(key => key.startsWith(from))) {
    const to = accountPrefix(verifiedAccountId) + key.slice(from.length)
    const original = storage.getItem(key)
    if (original === null) continue
    if (storage.getItem(to) === null) storage.setItem(to, original)
    if (storage.getItem(to) === original) storage.removeItem(key)
  }
}
