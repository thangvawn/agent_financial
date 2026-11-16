import { useEffect, useState } from 'react'
import {
  clearStoredSession,
  SESSION_INVALID_EVENT,
  verifySession,
} from '../features/auth/services/sessionClient.js'

export const AUTHENTICATED_LANDING_VIEW = 'learning'

export const ONBOARDING_ROUTE_TO_VIEW = {
  learn: 'learning',
  learning: 'learning',
  guided_investing: 'guided_investing',
  insights: 'news',
  news: 'news',
  bctc: 'guided_investing',
  financial_health: 'guided_investing',
  global_terminal: 'global_terminal',
}

export const DEPRECATED_VIEW_ALIASES = {
  simulation_lab: 'pro_lab',
  insights: 'news',
  community: 'home',
  community_moderation: 'home',
  content_ops_admin: 'learning',
  pro_lab_admin: 'pro_lab',
  trust_safety_admin: 'pro_lab',
  analytics_admin: 'pro_lab',
  financial_statement_simulator: 'guided_investing',
  assignments: 'guided_investing',
}

export const PUBLIC_VIEWS = new Set(['home', 'auth_login', 'auth_register'])
export const normalizeView = (view) => DEPRECATED_VIEW_ALIASES[view] || view
export const isPublicView = (view) => PUBLIC_VIEWS.has(normalizeView(view))

export function readStoredSession() {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem('public-beta.session_id') || ''
  } catch {
    return ''
  }
}

export function useSessionIdentity({ sessionId, verifyNonce, clearPrivateState, setSessionId }) {
  const [identity, setIdentity] = useState({ sessionId: '', accountId: '', error: '' })
  useEffect(() => {
    if (!sessionId) return
    let cancelled = false
    verifySession(sessionId)
      .then((payload) => {
        if (cancelled) return
        window.localStorage.setItem('public-beta.user_profile', JSON.stringify(payload.profile))
        setIdentity({ sessionId, accountId: payload.profile.account_id, error: '' })
      })
      .catch((error) => {
        if (cancelled) return
        if (error.status === 401) {
          clearStoredSession(); clearPrivateState(); setSessionId(''); setIdentity({ sessionId: '', accountId: '', error: '' })
        } else {
          setIdentity({ sessionId, accountId: '', error: error.message })
        }
      })
    return () => { cancelled = true }
  }, [sessionId, verifyNonce, clearPrivateState, setSessionId])
  useEffect(() => {
    const reset = () => { clearStoredSession(); clearPrivateState(); setSessionId(''); setIdentity({ sessionId: '', accountId: '', error: '' }) }
    const onInvalid = (event) => { if (event.detail?.sessionId === sessionId) reset() }
    const onStorage = (event) => { if (event.key === 'public-beta.session_id' || event.key === null) { clearPrivateState(); setSessionId(readStoredSession()) } }
    window.addEventListener(SESSION_INVALID_EVENT, onInvalid)
    window.addEventListener('storage', onStorage)
    return () => { window.removeEventListener(SESSION_INVALID_EVENT, onInvalid); window.removeEventListener('storage', onStorage) }
  }, [sessionId, clearPrivateState, setSessionId])
  return [identity, setIdentity]
}
