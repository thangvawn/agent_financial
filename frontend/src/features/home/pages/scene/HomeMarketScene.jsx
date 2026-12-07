import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTheme } from '../../../../shared/theme/appTheme'
import nebulaStill from './nebula-still.jpg'
import './scene.css'

const MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const motionSnapshot = () => window.matchMedia(MOTION_QUERY).matches
const serverMotionSnapshot = () => true
function subscribeMotion(listener) {
  const media = window.matchMedia(MOTION_QUERY)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}

/** Fill a parent with a definite height (recommended: 380–580px). */
export default function HomeMarketScene({ activeTicker = 'FPT', className = '' }) {
  const { theme } = useTheme()
  const host = useRef(null)
  const runtime = useRef(null)
  const preferences = useRef(null)
  const [status, setStatus] = useState('loading')
  const reducedMotion = useSyncExternalStore(subscribeMotion, motionSnapshot, serverMotionSnapshot)

  useEffect(() => {
    preferences.current = { activeTicker, theme, running: true, reducedMotion }
    runtime.current?.setPreferences(preferences.current)
  }, [activeTicker, theme, reducedMotion])

  useEffect(() => {
    let cancelled = false
    const container = host.current
    const isSmallViewport = typeof window !== 'undefined' && window.innerWidth < 640
    if (reducedMotion || isSmallViewport) {
      setStatus('fallback')
      return undefined
    }
    // Keep Three.js out of the homepage's initial synchronous module graph and mobile payloads.
    import('./lifecycle').then(({ mountMarketScene }) => {
      if (cancelled) return
      runtime.current = mountMarketScene(container, preferences.current, next => {
        if (!cancelled) setStatus(next)
      })
    }).catch(() => { if (!cancelled) setStatus('fallback') })
    return () => {
      cancelled = true
      runtime.current?.dispose()
      runtime.current = null
    }
  }, [reducedMotion])

  return (
    <div className={`home-market-scene ${className}`} data-theme={theme} data-scene-status={status}>
      <div
        ref={host}
        className="home-market-scene__viewport"
        role="img"
        aria-label="Cảnh không gian 3D với trường sao và dải bụi sáng màu hổ phách. Hình ảnh minh họa, không phải dữ liệu thị trường."
      >
        {status !== 'ready' && <StaticNebula />}
      </div>
    </div>
  )
}

function StaticNebula() {
  return (
    <img className="home-market-scene__fallback" src={nebulaStill} alt="" aria-hidden="true" />
  )
}
