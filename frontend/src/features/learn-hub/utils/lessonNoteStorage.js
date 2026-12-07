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
  migratePrefix(storage, legacyPrefix(sessionId), accountPrefix(verifiedAccountId))
  migratePrefix(storage, `learn-reader:${sessionId}:`, accountStorageKey(verifiedAccountId, 'reader-a4:'))
}

function migratePrefix(storage, from, destination) {
  for (const key of Object.keys(storage).filter(key => key.startsWith(from))) {
    const to = destination + key.slice(from.length)
    const original = storage.getItem(key)
    if (original === null) continue
    if (storage.getItem(to) === null) storage.setItem(to, original)
    if (storage.getItem(to) === original) storage.removeItem(key)
  }
}
