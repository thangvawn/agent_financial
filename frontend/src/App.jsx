import { useEffect, useState } from 'react'

import AppShell from './app/AppShell.jsx'
import { resolveDomainRoute, resolvePathForView } from './app/domainRoutes'
import { simulationLoginReturn } from './features/simulation-lab/content/simulationNavigation'
import { FinancialWorkflowProvider } from './shared/context/FinancialWorkflowProvider.jsx'
import TickerActionPopover from './shared/components/TickerActionPopover.jsx'
import './shared/styles/fintech-typography.css'

export default function App() {
  const [view, setView] = useState(() => resolveCurrentView())

  useEffect(() => {
    function handlePopState() {
      setView(resolveCurrentView())
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  function navigate(nextView, options = {}) {
    const nextPath = resolvePathForView(nextView)
    setView(nextView)

    if (typeof window === 'undefined') return
    if (window.location.pathname === nextPath && !options.query) return

    const method = options.replace ? 'replaceState' : 'pushState'
    const previous = resolveCurrentView()
    const state = { view: nextView }
    const pending = window.history.state?.simulationReturn
    const authView = value => value === 'auth_login' || value === 'auth_register'
    const saved = window.history.state?.learningReturn
    if (authView(nextView)) {
      const fromPage = ['learning', 'guided_investing'].includes(previous)
        ? { view: previous, search: window.location.search } : null
      state.learningReturn = options.learningReturn || fromPage || (authView(previous) ? saved : null)
      state.simulationReturn = simulationLoginReturn(previous, window.location.search) || (authView(previous) ? pending : null)
    }
    const url = new URL(nextPath, window.location.origin)
    const query = options.query || (authView(previous) && saved?.view === nextView ? saved.search : '')
    const keys = nextView === 'learning' ? ['course', 'lesson', 'concept', 'tab'] : nextView === 'guided_investing' ? ['ticker', 'tab'] : []
    const params = new URLSearchParams(query)
    keys.forEach(key => { if (params.has(key)) url.searchParams.set(key, params.get(key)) })
    if (authView(previous) && pending?.view === nextView && pending.mode) {
      const target = simulationLoginReturn(nextView, new URLSearchParams({ mode: pending.mode }))
      if (target?.mode) url.searchParams.set('mode', target.mode)
    }
    window.history[method](state, '', url.pathname + url.search)
  }

  return (
    <FinancialWorkflowProvider onNavigateView={navigate}>
      <AppShell view={view} onNavigate={navigate} />
      <TickerActionPopover />
    </FinancialWorkflowProvider>
  )
}

function resolveCurrentView() {
  if (typeof window === 'undefined') return 'home'
  return resolveDomainRoute(window.location.pathname)
}

