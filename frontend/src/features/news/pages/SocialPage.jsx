import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Link2, RefreshCw, Search, SlidersHorizontal, X } from 'lucide-react'
import NewsWorkspaceTabs from './components/NewsWorkspaceTabs'
import SocialFeed from './components/SocialFeed'
import SocialReader from './components/SocialReader'
import SocialSources from './components/SocialSources'
import SocialActivity from './components/SocialActivity'
import { jobLabel, socialPlatforms } from './socialLabels'
import useSocialFeed from './hooks/useSocialFeed'
import { socialRequest } from '../services/socialApi'
import './news.css'
import './social.css'

export default function SocialPage(props) {
  return <SocialWorkspace key={props.sessionId} {...props} />
}

function SocialWorkspace({ sessionId, onOpenNews }) {
  const feed = useSocialFeed(sessionId)
  const [selected, setSelected] = useState(null)
  const [detail, setDetail] = useState(null)
  const [detailVersion, setDetailVersion] = useState(0)
  const [readingScope, setReadingScope] = useState('')
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [importMarket, setImportMarket] = useState('vietnam')
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionArea, setActionArea] = useState('')
  const [saveFeedback, setSaveFeedback] = useState(null)
  const readerRef = useRef(null)
  const selectedButton = useRef(null)
  const mutationBusy = useRef(false)
  const saveBusy = useRef(false)
  const savedOverrides = useRef(new Map())
  const requests = useRef(null)
  const filterKey = JSON.stringify(feed.filters)
  const activeId = selected?.scope === filterKey && feed.data?.topics.some(t => t.id === selected.id)
    ? selected.id : feed.data?.topics[0]?.id || ''
  const snapshot = feed.data?.snapshot_id
  const detailKey = `${snapshot}:${activeId}`
  const topic = detail?.key === detailKey ? detail.topic : null
  const detailError = detail?.key === detailKey ? detail.error : null
  const detailLoading = Boolean(activeId) && (detail?.key !== detailKey || detail.loading)
  const activeJobs = (feed.sourceData?.jobs || []).filter(j => ['queued', 'running'].includes(j.status))
  const enabledSources = feed.sourceData?.sources.some(source => source.enabled)
  const collectorReady = Boolean(feed.sourceData?.collector_configured)
  const collectDisabled = busy || !collectorReady || !enabledSources || activeJobs.length > 0
  const mobileReader = readingScope === filterKey && Boolean(activeId)
  const hasFilters = feed.filters.q || feed.filters.market !== 'all' || feed.filters.platform !== 'all' || feed.filters.hours !== '168'

  useEffect(() => {
    const controller = new AbortController()
    requests.current = controller
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!activeId || !snapshot) return
    const controller = new AbortController()
    setDetail({ key: detailKey, loading: true })
    socialRequest(`/topics/${encodeURIComponent(activeId)}?snapshot=${encodeURIComponent(snapshot)}`, sessionId, { signal: controller.signal })
      .then(result => {
        if (!controller.signal.aborted) setDetail({ key: detailKey, topic: { ...result,
          posts: result.posts.map(post => savedOverrides.current.has(post.id)
            ? { ...post, saved: savedOverrides.current.get(post.id) } : post) } })
      })
      .catch(error => { if (!controller.signal.aborted) setDetail({ key: detailKey, error }) })
    return () => controller.abort()
  }, [sessionId, activeId, snapshot, detailKey, detailVersion])

  useEffect(() => {
    if (mobileReader && window.matchMedia('(max-width: 899px)').matches) {
      readerRef.current?.focus({ preventScroll: true })
      readerRef.current?.scrollIntoView({ block: 'start' })
    }
  }, [mobileReader, activeId, detailLoading])

  async function mutate(path, method = 'POST', body, success = '') {
    if (mutationBusy.current) return null
    const signal = requests.current.signal
    mutationBusy.current = true
    setBusy(true); setActionError(''); setNotice(''); setActionArea(path)
    try {
      const result = await socialRequest(path, sessionId, { method, body, signal })
      if (signal.aborted) return null
      setNotice(typeof success === 'function' ? success(result) : success)
      feed.refreshSources()
      return result
    } catch (error) {
      if (!signal.aborted) setActionError(error.message)
      return null
    } finally {
      mutationBusy.current = false
      if (!signal.aborted) setBusy(false)
    }
  }

  async function collect() {
    if (collectDisabled) return
    await mutate('/refresh', 'POST', null, result => {
      const pending = result.jobs.filter(job => ['queued', 'running'].includes(job.status)).length
      return pending ? `Đã nhận ${pending} lượt thu thập. Kết quả sẽ cập nhật tại Lịch sử thu thập.`
        : 'Các nguồn vừa được xử lý. Xem kết quả trong Lịch sử thu thập.'
    })
  }

  async function importLink(event) {
    event.preventDefault()
    if (!collectorReady) return
    const result = await mutate('/imports', 'POST', { url, market: importMarket })
    if (!result) return
    if (result.status === 'failed' || result.status === 'cancelled') {
      setActionError(jobLabel(result, feed.sourceData?.worker_active))
      return
    }
    setNotice(result.status === 'succeeded' ? 'Liên kết đã được xử lý. Bài đọc được nằm trong Đã lưu.'
      : 'Đã nhận liên kết. Khi đọc xong, bài sẽ xuất hiện trong Đã lưu; theo dõi tại Lịch sử thu thập.')
    setUrl(''); setImportOpen(false); setReadingScope('')
    feed.updateFilters({ scope: 'saved', market: 'all', platform: 'all', q: '' })
    feed.refresh()
  }

  async function changeSource(path, method, body, success) {
    const result = await mutate(path, method, body, success)
    if (result) feed.refresh()
    return Boolean(result)
  }

  async function save(post) {
    if (saveBusy.current) return
    const signal = requests.current.signal
    saveBusy.current = true
    setSaving(post.id); setSaveFeedback(null)
    try {
      await socialRequest(`/posts/${post.id}/save`, sessionId, { method: post.saved ? 'DELETE' : 'POST', signal })
      if (signal.aborted) return
      savedOverrides.current.set(post.id, !post.saved)
      setDetail(previous => previous?.topic ? { ...previous, topic: { ...previous.topic,
        posts: previous.topic.posts.map(p => p.id === post.id ? { ...p, saved: !p.saved } : p) } } : previous)
      setSaveFeedback({ postId: post.id, message: post.saved ? 'Đã bỏ lưu bài.' : 'Đã lưu bài vào tài khoản của bạn.' })
      feed.bookmarkChanged(post.id, !post.saved)
    } catch (error) { if (!signal.aborted) setSaveFeedback({ postId: post.id, error: true, message: error.message }) }
    finally { saveBusy.current = false; if (!signal.aborted) setSaving('') }
  }

  const filters = patch => { setSelected(null); setReadingScope(''); feed.updateFilters(patch) }
  function backToList() {
    setReadingScope('')
    requestAnimationFrame(() => selectedButton.current?.isConnected && selectedButton.current.focus())
  }

  return <section className="news-desk social-desk">
    <NewsWorkspaceTabs active="news_social" onNews={onOpenNews} />
    <header className="social-header"><div><h1>Thảo luận thị trường</h1><p>Đọc góc nhìn cộng đồng, lưu bài và đối chiếu với nguồn gốc.</p></div>
      <div className="social-header-actions">
        <button onClick={() => setImportOpen(v => !v)} aria-expanded={importOpen} aria-controls="social-import"><Link2 size={16} />Thêm liên kết</button>
        <button onClick={() => setSourcesOpen(v => !v)} aria-expanded={sourcesOpen} aria-controls="social-sources"><SlidersHorizontal size={16} />Nguồn theo dõi</button>
        <button className="social-primary" disabled={collectDisabled} onClick={collect}><RefreshCw size={15} />{activeJobs.some(job => job.status === 'running') ? 'Đang thu thập' : activeJobs.length ? 'Đã xếp lịch' : 'Cập nhật'}</button>
      </div>
    </header>
    {importOpen && <form id="social-import" className="social-import" onSubmit={importLink}>
      <div className="social-form-intro"><h2>Đọc từ một liên kết</h2><p id="social-import-help">Hỗ trợ bài công khai trên Facebook, TikTok, X, Threads, YouTube và Reddit. Dùng liên kết bài gốc, không dùng trang hồ sơ hay link rút gọn. Bài đọc được sẽ tự lưu vào tài khoản của bạn.</p></div>
      <label>Liên kết công khai<input type="url" required maxLength={2048} value={url} onChange={e => { setUrl(e.target.value); if (actionArea === '/imports') setActionError('') }} placeholder="https://www.youtube.com/watch?v=…" aria-invalid={actionArea === '/imports' && Boolean(actionError)} aria-describedby={`social-import-help${actionArea === '/imports' && actionError ? ' social-import-error' : ''}`} /></label>
      <label>Thị trường<select aria-label="Phạm vi của liên kết" value={importMarket} onChange={e => setImportMarket(e.target.value)}><option value="vietnam">Việt Nam</option><option value="global">Quốc tế</option></select></label>
      <button className="social-primary" disabled={busy || !collectorReady} type="submit">{busy ? 'Đang gửi…' : 'Đọc và lưu bài'}</button>
      {actionArea === '/imports' && actionError && <p id="social-import-error" role="alert" className="social-error">{actionError}</p>}
    </form>}
    {sourcesOpen && <SocialSources status={feed.sourceData} busy={busy}
      onToggle={(id, enabled) => changeSource(`/subscriptions/${id}`, 'PATCH', { enabled })}
      onAdd={body => changeSource('/subscriptions', 'POST', body, 'Đã theo dõi nguồn. Chọn Cập nhật để thu thập các nguồn đang bật.')}
      onDelete={id => changeSource(`/subscriptions/${id}`, 'DELETE', null, 'Đã bỏ nguồn theo dõi. Các bài đã lưu vẫn được giữ.')} />}
    <SocialActivity status={feed.sourceData} error={feed.sourceError} onRetry={feed.refreshSources} onSources={() => setSourcesOpen(true)} />
    <div className="social-feedback" aria-live="polite">{notice && <p className="social-notice">{notice}</p>}</div>
    {actionError && !(importOpen && actionArea === '/imports') && <p role="alert" className="social-error">{actionError}</p>}
    <div className="social-toolbar">
      <div className="social-segment" role="group" aria-label="Phạm vi thị trường">
        {[['all', 'Tất cả'], ['vietnam', 'Việt Nam'], ['global', 'Quốc tế']].map(([value, label]) => <button key={value} aria-pressed={feed.filters.market === value} onClick={() => filters({ market: value })}>{label}</button>)}
      </div>
      <label className="social-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Tìm mã hoặc chủ đề</span><input type="search" value={feed.filters.q} maxLength={120} placeholder="Tìm mã hoặc chủ đề…" onChange={e => filters({ q: e.target.value })} /></label>
      <label><span className="sr-only">Lọc nền tảng</span><select aria-label="Lọc nền tảng" value={feed.filters.platform} onChange={e => filters({ platform: e.target.value })}><option value="all">Mọi nền tảng</option>{socialPlatforms.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
      <label><span className="sr-only">Khoảng thời gian</span><select aria-label="Khoảng thời gian" disabled={feed.filters.scope === 'saved'} value={feed.filters.scope === 'saved' ? 'saved' : feed.filters.hours} onChange={e => filters({ hours: e.target.value })}>{feed.filters.scope === 'saved' && <option value="saved">Mọi thời điểm</option>}<option value="24">24 giờ</option><option value="168">7 ngày</option></select></label>
      {hasFilters && <button className="social-clear" onClick={() => filters({ market: 'all', platform: 'all', hours: '168', q: '' })}><X size={14} />Xóa bộ lọc</button>}
    </div>
    <div className="social-scope-bar"><div className="social-scopes" role="group" aria-label="Danh sách bài">
      {[['all', 'Khám phá'], ['watchlist', 'Theo watchlist'], ['saved', 'Đã lưu']].map(([value, label]) => <button key={value} aria-pressed={feed.filters.scope === value} onClick={() => filters({ scope: value })}>{label}</button>)}
    </div><span>Bài công khai từ 6 nền tảng · Mẫu tìm kiếm, chưa đại diện toàn thị trường</span></div>
    <div className={`social-grid${mobileReader ? ' is-reading' : ''}`}>
      <div className="social-stream"><SocialFeed {...feed} selected={activeId} scope={feed.filters.scope} filtered={hasFilters}
        onSelect={(id, button) => { selectedButton.current = button; setSelected({ id, scope: filterKey }); setReadingScope(filterKey) }}
        onMore={feed.loadMore} onRetry={feed.refresh} onCollect={collect} collectDisabled={collectDisabled}
        onClear={() => filters({ market: 'all', platform: 'all', hours: '168', q: '' })} /></div>
      <div className="social-detail" ref={readerRef} tabIndex={-1} aria-label="Khung đọc thảo luận">
        <button type="button" className="social-back" onClick={backToList}><ArrowLeft size={16} />Trở lại danh sách</button>
        <SocialReader topic={topic} loading={detailLoading} error={detailError?.message}
          onSave={save} saving={saving} saveFeedback={saveFeedback} retryLabel={detailError?.status === 410 ? 'Tải lại danh sách' : 'Thử lại'}
          onRetry={() => detailError?.status === 410 ? feed.refresh() : setDetailVersion(v => v + 1)} />
      </div>
    </div>
  </section>
}
