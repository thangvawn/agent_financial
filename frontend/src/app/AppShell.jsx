import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

import { AccountContext } from '../shared/auth/accountContext'
import { migrateSessionNotes } from '../features/learn-hub/utils/lessonNoteStorage'
import { useFinancialWorkflow } from '../shared/context/FinancialWorkflowContext'
import { trackAnalyticsEvent } from '../shared/analytics/trackEvent'
import ConnectedWorkspaceNav from '../shared/navigation/ConnectedWorkspaceNav'
import { ThemeContext, useAppTheme } from '../shared/theme/appTheme'
import { logoutSession } from '../features/auth/services/sessionLifecycle'
import AppShellRoutes from './AppShellRoutes'
import NavBar from './NavBar'
import { AUTHENTICATED_LANDING_VIEW, isPublicView, normalizeView, ONBOARDING_ROUTE_TO_VIEW, readStoredSession, useSessionIdentity } from './appShellSession'

const LazyNewsEconCalendarEmbed = lazy(() => import('../features/news/pages/NewsEconCalendarPage.jsx'))

export default function AppShell({ initialView = 'home', view: controlledView, onNavigate }) {
  const appTheme = useAppTheme()
  const { resetWorkflow } = useFinancialWorkflow()
  const [internalView, setInternalView] = useState(() => normalizeView(initialView))
  const requestedView = normalizeView(controlledView || internalView)
  const [sessionId, setSessionId] = useState(() => readStoredSession())
  const [verifyNonce, setVerifyNonce] = useState(0)
  const [guidedFocusCard, setGuidedFocusCard] = useState('overview')
  const [learningFocus, setLearningFocus] = useState({ tab: 'courses', search: '', nonce: 0 })
  const [proLabBacktestContext, setProLabBacktestContext] = useState({ selectedBlueprintId: '', workspace: null, accessToken: '' })
  const [pendingPostAuthView, setPendingPostAuthView] = useState(() => (isPublicView(requestedView) ? '' : requestedView))
  const pendingPostAuthRef = useRef(isPublicView(requestedView) ? '' : requestedView)
  const [logoutError, setLogoutError] = useState('')
  const previousViewRef = useRef('')

  const clearPrivateState = useCallback(() => {
    resetWorkflow()
    setProLabBacktestContext({ selectedBlueprintId: '', workspace: null, accessToken: '' })
  }, [resetWorkflow])

  const [identity, setIdentity] = useSessionIdentity({ sessionId, verifyNonce, clearPrivateState, setSessionId })
  useEffect(() => {
    if (identity.sessionId === sessionId && identity.accountId) {
      try {
        migrateSessionNotes(window.localStorage, sessionId, identity.accountId)
      } catch { /* Keep existing notes when browser storage is unavailable. */ }
    }
  }, [identity.sessionId, identity.accountId, sessionId])

  const view = !sessionId && !isPublicView(requestedView) ? 'auth_login' : requestedView

  useEffect(() => {
    if (sessionId) window.localStorage.setItem('public-beta.session_id', sessionId)
    window.localStorage.setItem('public-beta.view', view)
  }, [sessionId, view])

  useEffect(() => {
    if (!sessionId && !isPublicView(requestedView)) pendingPostAuthRef.current = requestedView
    if (requestedView !== view) onNavigate?.(view, { replace: true })
  }, [onNavigate, requestedView, sessionId, view])

  useEffect(() => {
    const previousView = previousViewRef.current
    trackAnalyticsEvent({
      event_name: 'app_view_changed',
      module: 'app_shell',
      surface: view,
      session_id: sessionId || window.localStorage.getItem('public-beta.session_id') || undefined,
      source_surface: previousView || undefined,
      target_surface: view,
      properties: { previous_view: previousView || null, current_view: view },
    })
    previousViewRef.current = view
  }, [sessionId, view])

  const setView = (nextView, options) => {
    const normalized = normalizeView(nextView)
    if (onNavigate) onNavigate(normalized, options)
    else setInternalView(normalized)
  }

  const openProtectedView = (nextView, options) => {
    const normalized = normalizeView(nextView)
    if (!sessionId) {
      pendingPostAuthRef.current = normalized
      setPendingPostAuthView(normalized)
      const learningReturn = ['learning', 'guided_investing'].includes(normalized)
        ? { view: normalized, search: new URLSearchParams(options?.query).toString() } : null
      setView('auth_login', { learningReturn })
      return
    }
    setView(normalized, options)
  }

  const isEconCalendarEmbed = view === 'news_economic_calendar' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('embed') === '1'
  if (isEconCalendarEmbed) {
    return (
      <div className="app-shell app-shell--embed-calendar app-shell--public app-shell--transition-entered">
        <main className="app-shell__embed-calendar-main"><Suspense fallback={null}><LazyNewsEconCalendarEmbed embed onBackToNews={() => openProtectedView('news')} /></Suspense></main>
      </div>
    )
  }

  const openLearning = (focus = {}) => {
    setLearningFocus((prev) => ({ tab: focus.tab || 'courses', search: focus.search || '', nonce: (prev.nonce || 0) + 1 }))
    openProtectedView('learning', { query: focus.course ? { course: focus.course } : { tab: focus.tab || 'courses' } })
  }
  const openGuidedInvesting = (payload) => { setGuidedFocusCard(typeof payload === 'string' ? payload : 'overview'); openProtectedView('guided_investing', { query: payload?.ticker ? { ticker: payload.ticker, tab: payload.tab || 'income' } : {} }) }
  const openProLab = () => openProtectedView('pro_lab')
  const openGlobalTerminal = () => openProtectedView('global_terminal')
  const openNews = () => openProtectedView('news')
  const openLogin = () => setView('auth_login')

  const connectedNavActions = {
    openHome: () => setView('home'),
    openLearning, openSimulationLab: openProLab, openGuidedInvesting, openGlobalTerminal, openNews, openProLab, openLogin,
    openRegister: () => setView('auth_register'),
    openLogout: async () => {
      setLogoutError('')
      try {
        await logoutSession()
        clearPrivateState(); setIdentity({ sessionId: '', accountId: '', error: '' }); setSessionId('')
        setPendingPostAuthView(''); setProLabBacktestContext({ selectedBlueprintId: '', workspace: null, accessToken: '' }); setView('home', { replace: true })
      } catch (error) { setLogoutError(error.message) }
    },
  }

  const routeActions = {
    onOpenSocial: () => openProtectedView('news_social'), onBackHome: () => setView('home'), onOpenProLab: openProLab,
    onOpenNews: openNews, onOpenGlobalTerminal: openGlobalTerminal, onOpenLearning: openLearning,
    onOpenGuidedInvesting: openGuidedInvesting, onOpenLogin: openLogin, onOpenOnboarding: () => openProtectedView('onboarding'),
    onBackProLab: () => setView('pro_lab'),
    onOpenBacktestStudio: (ctx = {}) => {
      setProLabBacktestContext((c) => ({ selectedBlueprintId: ctx.selectedBlueprintId || c.selectedBlueprintId || '', workspace: ctx.workspace || c.workspace || null, accessToken: ctx.accessToken || c.accessToken || '' }))
      setView('backtest_studio')
    },
    onAuthSuccess: (payload) => {
      clearPrivateState(); setIdentity({ sessionId: payload.session_id, accountId: payload.profile.account_id, error: '' }); setSessionId(payload.session_id)
      const returnView = window.history.state?.simulationReturn?.view
      const savedSimulation = ['pro_lab','backtest_studio'].includes(returnView) ? returnView : ''
      const learningReturn = window.history.state?.learningReturn?.view
      const savedLearning = ['learning', 'guided_investing'].includes(learningReturn) ? learningReturn : ''
      const targetView = pendingPostAuthView || pendingPostAuthRef.current || savedLearning || savedSimulation || AUTHENTICATED_LANDING_VIEW
      pendingPostAuthRef.current = ''; setPendingPostAuthView(''); setView(targetView)
    },
    onAuthSwitchMode: (mode) => setView(mode === 'register' ? 'auth_register' : 'auth_login'),
    onOnboardingCompleted: (payload) => setView(ONBOARDING_ROUTE_TO_VIEW[payload?.primary_route] || AUTHENTICATED_LANDING_VIEW),
  }

  const tone = (view === 'pro_lab' || view === 'backtest_studio') ? 'pro' : 'public'
  const shellSkin = ['news_economic_calendar', 'news_social'].includes(view) ? 'news' : view

  return (
    <ThemeContext.Provider value={appTheme}>
      <div className={`app-shell app-shell--${shellSkin.replaceAll('_', '-')} app-shell--${tone} ${appTheme.theme}`} data-theme={appTheme.theme}>
        <div className="app-shell__ambient app-shell__ambient--one" />
        <div className="app-shell__ambient app-shell__ambient--two" />
        <div className="app-shell__frame">
          <NavBar renderedView={view} tone={tone} sessionId={sessionId} onNavigateHome={() => setView('home')} onOpenTerminal={openGlobalTerminal} />
          <main className="app-shell__content">
            {logoutError ? <p role="alert">{logoutError}</p> : null}
            <ConnectedWorkspaceNav currentView={view} sessionId={sessionId} actions={connectedNavActions} showTabs={Boolean(sessionId)} />
            <motion.div key={view} className="surface-panel" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}>
              {sessionId && !isPublicView(view) && (identity.sessionId !== sessionId || !identity.accountId) ? (
                <div role="status">{identity.error ? <><p role="alert">{identity.error}</p><button onClick={() => setVerifyNonce((n) => n + 1)}>Thử xác minh lại</button></> : 'Đang xác minh phiên…'}</div>
              ) : (
                <AccountContext.Provider key={sessionId ? identity.accountId : 'guest'} value={sessionId ? identity.accountId : ''}>
                  <AppShellRoutes renderedView={view} sessionId={sessionId} learningFocus={learningFocus} guidedFocusCard={guidedFocusCard} proLabBacktestContext={proLabBacktestContext} actions={routeActions} />
                </AccountContext.Provider>
              )}
            </motion.div>
          </main>
        </div>
      </div>
    </ThemeContext.Provider>
  )
}
