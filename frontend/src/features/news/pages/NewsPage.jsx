import SpecialistChat from '../../../shared/agentic/SpecialistChat'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import '../../market-portfolio/pages/market-portfolio-panels.css'
import useNewsArticleDetail from './hooks/useNewsArticleDetail'
import NewsFilters from './components/NewsFilters'
import NewsHighlightsSection from './components/NewsHighlightsSection'
import NewsFeedList from './components/NewsFeedList'
import NewsArticleReader from './components/NewsArticleReader'
import NewsDataStatus from './components/NewsDataStatus'
import useNewsHighlights from './hooks/useNewsHighlights'
import useNewsFeed from './hooks/useNewsFeed'
import useNewsAutoRefresh from './hooks/useNewsAutoRefresh'
import './news.css'
import './social.css'
import NewsWorkspaceTabs from './components/NewsWorkspaceTabs'

const DEFAULT_MARKET_LENS = 'vietnam'
const DEFAULT_TIME_RANGE_HOURS = 168
const MARKET_LENS_FILTERS = {
  vietnam: { preset: 'vietnam', region: 'VN', sourceGroup: '' },
  global: { preset: 'global_macro', region: '', sourceGroup: 'global_macro' },
  cross_impact: { preset: 'balanced', region: '', sourceGroup: '' },
}

const DEFAULT_FILTERS = {
  marketLens: DEFAULT_MARKET_LENS, category: 'all', query: '',
  timeRangeHours: DEFAULT_TIME_RANGE_HOURS, sentiment: '', impactLevel: '', importance: '',
}
const COMPACT = '(max-width: 899px)'
function subscribeViewport(notify) {
  const media = window.matchMedia(COMPACT)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}
const compactViewport = () => window.matchMedia(COMPACT).matches

export default function NewsPage({ onOpenSocial, sessionId }) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const { marketLens, category, query, timeRangeHours, sentiment, impactLevel, importance } = filters
  const [queryInput, setQueryInput] = useState('')
  const searchTimer = useRef(null)
  const [selected, setSelected] = useState(null)
  const [mobileTab, setMobileTab] = useState('feed')
  const compact = useSyncExternalStore(subscribeViewport, compactViewport, () => false)
  const [highlightsOpen, setHighlightsOpen] = useState(false)
  useEffect(() => () => clearTimeout(searchTimer.current), [])

  function changeFilters(patch) {
    clearTimeout(searchTimer.current)
    const next = { ...filters, query: queryInput.trim(), ...patch }
    if (Object.keys(next).every(key => next[key] === filters[key])) return
    setFilters(next)
    setSelected(null)
    setMobileTab('feed')
  }

  function search(value) {
    clearTimeout(searchTimer.current)
    setQueryInput(value)
    const text = value.trim()
    if (text === query) return
    setMobileTab('feed')
    if (text) searchTimer.current = setTimeout(() => changeFilters({ query: text }), 250)
    else changeFilters({ query: '' })
  }

  function handleResetFilters() {
    setQueryInput('')
    changeFilters(DEFAULT_FILTERS)
  }

  const {
    period: highlightPeriod,
    setPeriod: setHighlightPeriod,
    payload: highlightPayload,
    items: highlightItems,
    loading: highlightsLoading,
    error: highlightsError,
    refresh: refreshHighlights,
  } = useNewsHighlights({ limit: 8, enabled: highlightsOpen })

  const feedSentinelRef = useRef(null)

  // Map preset / filters depending on lens selection
  const activeLensFilters = MARKET_LENS_FILTERS[marketLens] || MARKET_LENS_FILTERS.cross_impact
  const { preset, region, sourceGroup } = activeLensFilters
  function selectArticle(article) {
    setSelected(article)
    if (compact) setMobileTab('detail')
  }

  const feed = useNewsFeed({ category: category === 'all' ? '' : category, q: query,
    timeRangeHours, region, sourceGroup, preset, sentiment, impactLevel, importance })
  const { payload, loading, error, refresh: refreshFeed, loadingMore, loadMore, retry } = feed
  const articles = payload?.articles || []
  const firstArticle = articles[0]
  const preview = selected || firstArticle
  const activeArticleId = preview?.article_id
  const readerVisible = !compact || mobileTab === 'detail'
  const reader = useNewsArticleDetail(readerVisible ? activeArticleId : null, payload?.data_updated_at)
  const activeArticle = reader.detail?.article || preview

  const refreshAll = useCallback(async (force = false) => {
    if (readerVisible && firstArticle) setSelected(current => current || firstArticle)
    await refreshFeed({ force, background: !force })
    if (highlightsOpen) await refreshHighlights({ force: false })
  }, [readerVisible, firstArticle, highlightsOpen, refreshFeed, refreshHighlights])
  const autoRefresh = useCallback(() => refreshAll(false), [refreshAll])
  useNewsAutoRefresh(autoRefresh)

  useEffect(() => {
    if (compact && mobileTab === 'detail') {
      document.getElementById('news-mobile-detail-panel')?.scrollIntoView({ block: 'start' })
    }
  }, [compact, mobileTab, activeArticleId])

  // Infinite scroll intersection observer
  useEffect(() => {
    const sentinel = feedSentinelRef.current
    if (!sentinel || !payload?.has_more || loading || loadingMore || error) return
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        loadMore()
      }
    }, { root: sentinel.closest('.news-feed__scroll'), rootMargin: '50px 0px' })
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [payload?.has_more, articles.length, loading, loadingMore, loadMore, error])

  return (
    <section className="news-desk">
      <div className="sc-news-tools"><NewsWorkspaceTabs active="news" onSocial={onOpenSocial} />
        <SpecialistChat key={sessionId} agent="news" sessionId={sessionId} context={{article_id:activeArticle?.article_id || ''}} caption={activeArticle?.headline}/></div>
      <div className="news-desk__body">
      <NewsFilters
        marketLens={marketLens}
        onLensChange={value => changeFilters({ marketLens: value })}
        query={queryInput}
        onQueryChange={search}
        onSearchSubmit={() => changeFilters({ query: queryInput.trim() })}
        timeRangeHours={timeRangeHours}
        onTimeRangeHoursChange={value => changeFilters({ timeRangeHours: value })}
        sentiment={sentiment}
        onSentimentChange={value => changeFilters({ sentiment: value })}
        impactLevel={impactLevel}
        onImpactLevelChange={value => changeFilters({ impactLevel: value })}
        importance={importance}
        onImportanceChange={value => changeFilters({ importance: value })}
        onResetFilters={handleResetFilters}
      />

      <NewsDataStatus payload={payload} loading={loading} error={error} pending={feed.pending} onRefresh={() => refreshAll(true)} />

      {/* Mobile Switch Tabs */}
      <div className="news-mobile-switch" role="group" aria-label="Chế độ xem tin tức">
        <button
          type="button"
          aria-pressed={mobileTab === 'feed'}
          aria-controls="news-mobile-feed-panel"
          className={mobileTab === 'feed' ? 'is-active' : ''}
          onClick={() => setMobileTab('feed')}
        >
          Dòng tin ({articles.length})
        </button>
        <button
          type="button"
          aria-pressed={mobileTab === 'detail'}
          aria-controls="news-mobile-detail-panel"
          className={mobileTab === 'detail' ? 'is-active' : ''}
          onClick={() => selectArticle(activeArticle)}
          disabled={!activeArticle}
        >
          Chi tiết bài đọc
        </button>
      </div>

      {/* Split studio: discovery on the left, reading on the right. */}
      <div className="news-desk-grid">
        <div
          id="news-mobile-feed-panel"
          role="region"
          aria-label="Dòng tin"
          className={`news-desk__pane news-desk__pane--stream${mobileTab === 'feed' ? ' is-mobile-active' : ''}`}
        >
          <details className="news-highlights-disclosure" onToggle={event => setHighlightsOpen(event.currentTarget.open)}>
            <summary>Tin nổi bật toàn cầu</summary>
            {highlightsOpen && <NewsHighlightsSection
              period={highlightPeriod}
              payload={highlightPayload}
              items={highlightItems}
              loading={highlightsLoading}
              error={highlightsError}
              activeArticleId={activeArticleId}
              onPeriodChange={setHighlightPeriod}
              onSelect={selectArticle}
              onRetry={() => refreshHighlights({ force: false })}
            />}
          </details>

          <NewsFeedList
            articles={articles}
            total={payload?.total || 0}
            loadingMore={loadingMore}
            onRetry={retry}
            activeArticleId={activeArticleId}
            onSelectArticle={selectArticle}
            category={category}
            onCategoryChange={value => changeFilters({ category: value })}
            loading={loading}
            error={error}
            feedSentinelRef={feedSentinelRef}
            onLoadMore={loadMore}
            hasMore={Boolean(payload?.has_more)}
          />
        </div>

        <div
          id="news-mobile-detail-panel"
          role="region"
          aria-label="Chi tiết bài đọc"
          className={`news-desk__pane news-desk__pane--reader${mobileTab === 'detail' ? ' is-mobile-active' : ''}`}
        >
          <NewsArticleReader
            activeArticle={activeArticle}
            detail={reader.detail}
            detailLoading={reader.loading}
            error={reader.error}
            onRetry={reader.retry}
            onSelectRelated={selectArticle}
          />
        </div>
      </div>

      </div>
    </section>
  )
}
