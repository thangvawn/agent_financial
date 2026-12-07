import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'
import QueryProvider from './shared/query/QueryProvider.jsx'

const PRELOAD_RELOAD_KEY = 'northstar:vite-preload-reload'

window.addEventListener('vite:preloadError', (event) => {
  try {
    if (sessionStorage.getItem(PRELOAD_RELOAD_KEY) === '1') {
      return
    }
    sessionStorage.setItem(PRELOAD_RELOAD_KEY, '1')
  } catch {
    return
  }
  event.preventDefault()
  window.location.reload()
})

window.addEventListener('load', () => {
  try {
    sessionStorage.removeItem(PRELOAD_RELOAD_KEY)
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryProvider>
        <App />
      </QueryProvider>
    </ErrorBoundary>
  </StrictMode>,
)
