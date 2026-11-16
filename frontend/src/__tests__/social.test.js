import assert from 'node:assert/strict'
import { test, after } from 'node:test'
import { getViteServer, closeViteServer, React, renderToString } from './test-helpers.js'

after(closeViteServer)

test('social route and URL filters survive reload; unsupported values are normalized', async () => {
  const server = await getViteServer()
  const { resolveDomainRoute } = await server.ssrLoadModule('/src/app/domainRoutes.js')
  const { socialFilters } = await server.ssrLoadModule('/src/features/news/pages/hooks/useSocialFeed.js')
  assert.equal(resolveDomainRoute('/news/social'), 'news_social')
  assert.deepEqual(socialFilters('?market=global&scope=saved&platform=reddit&hours=24&q=FPT'), {
    market: 'global', scope: 'saved', platform: 'reddit', hours: '24', q: 'FPT',
  })
  for (const platform of ['facebook', 'tiktok', 'x', 'threads']) {
    assert.equal(socialFilters(`?platform=${platform}`).platform, platform)
  }
  assert.equal(socialFilters('?platform=unsupported&hours=-1').platform, 'all')
})

test('social URLs reject scripts and lookalike hosts; dates do not invent publication times', async () => {
  const server = await getViteServer()
  const { safeSocialUrl } = await server.ssrLoadModule('/src/features/news/services/socialApi.js')
  const { socialDate } = await server.ssrLoadModule('/src/features/news/pages/socialLabels.js')
  assert.equal(safeSocialUrl('javascript:alert(1)'), null)
  assert.equal(safeSocialUrl('https://www.youtube.com.evil.test/watch?v=1'), null)
  for (const host of ['www.facebook.com', 'www.tiktok.com', 'x.com', 'www.threads.com']) {
    assert.equal(safeSocialUrl(`https://${host}/post`), `https://${host}/post`)
    assert.equal(safeSocialUrl(`https://${host}.evil.test/post`), null)
  }
  assert.equal(socialDate({ published_at: null, fetched_at: 1 }), 'Chưa rõ ngày đăng')
  assert.equal(socialDate({ published_at: '2026-11-02', time_precision: 'day' }), '02/11/2026')
})

test('reader escapes source markup and distinguishes unavailable subtitles', async () => {
  const server = await getViteServer()
  const { default: Reader } = await server.ssrLoadModule('/src/features/news/pages/components/SocialReader.jsx')
  const post = { id: 'one', platform: 'youtube', title: '<script>unsafe()</script>', text: '<img onerror="bad()">',
    url: 'https://www.youtube.com/watch?v=12345678901', saved: false, content_kind: 'description', transcript_status: 'unavailable' }
  const markup = renderToString(React.createElement(Reader, { topic: { title: post.title, posts: [post], evidence: [], related_news: [], post_count: 1, author_count: 0 } }))
  assert.ok(!markup.includes('<script>unsafe()'))
  assert.ok(markup.includes('&lt;script&gt;'))
  assert.ok(markup.includes('Chưa đọc được phụ đề'))
  assert.ok(markup.includes('Chưa xác minh độc lập'))
})

test('filtered empty feed offers filter recovery instead of implying no saved posts', async () => {
  const server = await getViteServer()
  const { default: Feed } = await server.ssrLoadModule('/src/features/news/pages/components/SocialFeed.jsx')
  const filtered = renderToString(React.createElement(Feed, { data: { topics: [] }, scope: 'saved', filtered: true }))
  assert.ok(filtered.includes('Không có thảo luận khớp bộ lọc'))
  assert.ok(filtered.includes('Xóa bộ lọc'))
  assert.ok(!filtered.includes('Chưa có bài đã lưu'))
  const empty = renderToString(React.createElement(Feed, { data: { topics: [] }, scope: 'all', collectDisabled: true }))
  assert.match(empty, /<button[^>]*disabled=""[^>]*>Thu thập bài viết/)
})

test('collection history exposes failures even when the newest job succeeded', async () => {
  const server = await getViteServer()
  const { default: Activity } = await server.ssrLoadModule('/src/features/news/pages/components/SocialActivity.jsx')
  const { jobLabel } = await server.ssrLoadModule('/src/features/news/pages/socialLabels.js')
  const status = { collector_configured: true, worker_active: false, sources: [{ id: 'source', label: 'Nguồn đã chọn', enabled: 1 }], jobs: [
    { id: 'new', source_id: 'source', platform: 'youtube', status: 'succeeded', result_count: 0, updated_at: 1700000000 },
    { id: 'old', action: 'read', platform: 'reddit', status: 'failed', message: 'Nguồn đang chặn truy cập.', updated_at: 1700000000 },
  ] }
  const markup = renderToString(React.createElement(Activity, { status }))
  assert.ok(markup.includes('Không tìm thấy bài phù hợp'))
  assert.ok(markup.includes('Nguồn đang chặn truy cập.'))
  assert.ok(markup.includes('Liên kết Reddit'))
  assert.ok(markup.includes('1 lượt chưa thành công'))
  assert.equal(jobLabel({ status: 'queued', attempts: 0 }, false), 'Đang chờ bộ thu thập hoạt động')
  assert.match(jobLabel({ status: 'queued', attempts: 1, next_run_at: 1700000000 }, true), /^Đang chờ thử lại/)
})

test('reader names snapshot recovery and pagination preserves the retry location', async () => {
  const server = await getViteServer()
  const { default: Reader } = await server.ssrLoadModule('/src/features/news/pages/components/SocialReader.jsx')
  const { default: Feed } = await server.ssrLoadModule('/src/features/news/pages/components/SocialFeed.jsx')
  const markup = renderToString(React.createElement(Reader, { error: 'Danh sách đã hết hạn.', retryLabel: 'Tải lại danh sách' }))
  assert.ok(markup.includes('Tải lại danh sách'))
  const feed = renderToString(React.createElement(Feed, { data: { topics: [], has_more: true }, error: 'Danh sách đã hết hạn.', moreError: 'Danh sách đã hết hạn.', expired: true }))
  assert.ok(feed.includes('Tải lại danh sách'))
})
