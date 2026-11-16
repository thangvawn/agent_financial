import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

import { CORE_NAV_FLOW, EXTENDED_NAV_FLOW } from '../../app/productRegistry'
import { prefetchView } from '../../app/pagePreloader'
import { authenticatedFetch } from '../../features/auth/services/sessionClient'
import { trackAnalyticsEvent } from '../analytics/trackEvent'
import NorthstarLogo from '../components/NorthstarLogo'
import ThemeToggle from '../theme/ThemeToggle'
import VietQrUpgradeModal from './VietQrUpgradeModal'
import './vietqr-upgrade.css'

const toNavItem = (d) => ({ id: d.view, label: d.label, mobileLabel: d.mobileLabel, short: d.short, action: d.navAction })
const CORE_FLOW = CORE_NAV_FLOW.map(toNavItem)
const EXTENDED_FLOW = EXTENDED_NAV_FLOW.map(toNavItem)
const EXTENDED_VIEWS = new Set(['news', 'news_economic_calendar', 'news_social', 'pro_lab', 'backtest_studio'])

export default function ConnectedWorkspaceNav({ currentView, sessionId, actions, showTabs = true }) {
  const [isScrolled, setIsScrolled] = useState(() => getScrollY() > 18)
  const [isHidden, setIsHidden] = useState(false)
  const [hoveredTab, setHoveredTab] = useState(null)
  const [showExtended, setShowExtended] = useState(() => EXTENDED_VIEWS.has(currentView))
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  const [subscription, setSubscription] = useState(null)
  const lastScrollYRef = useRef(getScrollY())

  useEffect(() => {
    const handleScroll = () => {
      const nextY = getScrollY()
      setIsScrolled(nextY > 18)
      setIsHidden(nextY > 140 && nextY - lastScrollYRef.current > 6)
      lastScrollYRef.current = nextY
    }
    const frame = window.requestAnimationFrame(() => {
      setIsHidden(false)
      lastScrollYRef.current = getScrollY()
      setIsScrolled(getScrollY() > 18)
    })
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', handleScroll)
    }
  }, [currentView])

  useEffect(() => {
    if (!sessionId) return
    let cancelled = false
    authenticatedFetch('/api/v1/public/me/subscription', {}, sessionId)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => { if (!cancelled && payload) setSubscription(payload) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [sessionId])

  if (currentView?.includes('admin')) return null

  const visibleItems = showExtended || EXTENDED_VIEWS.has(currentView) ? [...CORE_FLOW, ...EXTENDED_FLOW] : CORE_FLOW

  function open(item) {
    const handler = actions?.[item.action]
    if (!handler) return
    trackAnalyticsEvent({
      event_name: 'connected_nav_clicked',
      module: 'app_shell',
      surface: currentView,
      session_id: sessionId || undefined,
      target_surface: item.id,
      properties: { source_surface: currentView, target_label: item.label },
    })
    handler(item.payload)
  }

  return (
    <>
      <div className={`connected-nav-shell ${isHidden ? 'connected-nav-shell--hidden' : ''}`} onMouseEnter={() => setIsHidden(false)} onFocus={() => setIsHidden(false)}>
        <nav className={`connected-nav ${isScrolled ? 'connected-nav--scrolled' : 'connected-nav--top'}`} aria-label="Connected product navigation">
          <motion.button
            type="button"
            className="connected-nav__brand-btn border-none bg-transparent p-0 flex items-center cursor-pointer outline-none focus:outline-none"
            onClick={() => actions?.openHome?.()}
            title="Về Không gian học tập"
            aria-label="Về Không gian học tập"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
          >
            <NorthstarLogo size={28} />
          </motion.button>

          <div className="connected-nav__tabs">
            {showTabs ? (
              <>
                {visibleItems.map((item) => {
                  const isActive = currentView === item.id || (item.id === 'news' && ['news_economic_calendar', 'news_social'].includes(currentView))
                  return (
                    <div key={item.id} className="connected-nav__tab-wrapper" onMouseEnter={() => { setHoveredTab(item.id); prefetchView(item.id) }} onMouseLeave={() => setHoveredTab(null)}>
                      <motion.button type="button" className={`connected-nav__tab ${isActive ? 'connected-nav__tab--active' : ''}`} onClick={() => open(item)} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} transition={{ duration: 0.12 }}>
                        {hoveredTab === item.id && !isActive ? <motion.span layoutId="hoverNavTabBg" className="connected-nav__hover-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} /> : null}
                        <span className="connected-nav__label connected-nav__label--desktop">{item.label}</span>
                        <span className="connected-nav__label connected-nav__label--mobile">{item.mobileLabel || item.label}</span>
                        {isActive ? <motion.span layoutId="activeNavTabIndicator" className="connected-nav__active-indicator" transition={{ type: 'spring', stiffness: 380, damping: 28 }} /> : null}
                      </motion.button>
                    </div>
                  )
                })}
                <button type="button" data-testid="nav-toggle-extended" className="connected-nav__ext-toggle" aria-expanded={showExtended} onClick={() => setShowExtended((v) => !v)}>
                  {showExtended ? 'Thu gọn' : '+ Mở rộng'}
                </button>
              </>
            ) : null}
          </div>

          {!sessionId ? (
            <div className="connected-nav__auth-actions">
              <ThemeToggle />
              <motion.button type="button" className="connected-nav__login connected-nav__login--ghost" onClick={() => actions?.openLogin?.()} whileHover={{ scale: 1.04, y: -1 }} whileTap={{ scale: 0.96 }}>
                Đăng nhập
              </motion.button>
              <motion.button type="button" className="connected-nav__login" onClick={() => actions?.openRegister?.()} whileHover={{ scale: 1.04, y: -1 }} whileTap={{ scale: 0.96 }}>
                Tạo tài khoản
              </motion.button>
            </div>
          ) : (
            <div className="connected-nav__account">
              <ThemeToggle />
              <button
                type="button"
                data-testid="nav-upgrade-btn"
                className={`connected-nav__upgrade-btn ${subscription?.tier === 'pro' ? 'connected-nav__upgrade-btn--pro' : ''}`}
                onClick={() => setShowUpgradeModal(true)}
              >
                {subscription?.tier === 'pro' ? 'Pro ✓' : 'Nâng cấp Pro'}
              </button>
              <motion.button type="button" className="connected-nav__avatar" onClick={() => actions?.openLearning?.()} aria-label="Tài khoản" whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }}>
                {getInitial(sessionId)}
              </motion.button>
              <motion.button type="button" className="connected-nav__logout" onClick={() => actions?.openLogout?.()} whileHover={{ scale: 1.04, y: -1 }} whileTap={{ scale: 0.96 }}>
                Đăng xuất
              </motion.button>
            </div>
          )}
        </nav>
      </div>

      {showUpgradeModal && sessionId ? (
        <VietQrUpgradeModal sessionId={sessionId} subscription={subscription} onClose={() => setShowUpgradeModal(false)} onUpgraded={(nextSub) => setSubscription(nextSub)} />
      ) : null}
    </>
  )
}

function getScrollY() {
  return typeof window === 'undefined' ? 0 : (window.scrollY || window.document?.documentElement?.scrollTop || 0)
}

function getInitial(sessionId) {
  try {
    const profile = JSON.parse(window.localStorage.getItem('public-beta.user_profile') || 'null')
    if (profile?.name) return profile.name.charAt(0).toUpperCase()
    if (profile?.email) return profile.email.charAt(0).toUpperCase()
  } catch { /* ignore */ }
  return sessionId ? String(sessionId).charAt(0).toUpperCase() : 'U'
}
