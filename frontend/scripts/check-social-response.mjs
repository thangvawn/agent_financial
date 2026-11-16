// UI regression checks with a paused browser clock: not a live API latency benchmark.
// Requires the same Playwright/Chromium setup as check-a11y.mjs.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { chromium } from 'playwright'

const runtime = await mkdtemp(join(tmpdir(), 'northstar-social-response-'))
const root = fileURLToPath(new URL('..', import.meta.url))
const api = '/api/v1/public/news/social'
const template = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Social response QA</title></head>
<body><div id="root"></div><script type="module">
import React from 'react'
import { createRoot } from 'react-dom/client'
import SocialPage from '/src/features/news/pages/SocialPage.jsx'
createRoot(document.getElementById('root')).render(
  React.createElement(React.StrictMode, null, React.createElement(SocialPage, { sessionId: 'qa-social' }))
)
</script></body></html>`
let server
let browser

try {
  // Do not inherit the project's proxy to the real backend.
  server = await createServer({
    configFile: false, root, base: '/', appType: 'custom', cacheDir: join(runtime, 'vite'),
    // Keep the transport available: Vite 8's client still sends custom messages
    // when HMR updates are disabled. Disabling ws leaves that transport unusable.
    server: { host: '127.0.0.1', port: 0, open: false, hmr: false },
    plugins: [react(), tailwindcss(), {
      name: 'social-response-qa',
      configureServer(vite) {
        vite.middlewares.use(async (req, res, next) => {
          const url = new URL(req.url, 'http://localhost')
          const path = url.pathname
          if (path.startsWith('/api/')) {
            res.statusCode = 503
            res.end('QA requires intercepted API requests; no backend is connected.')
            return
          }
          if (path !== '/__social-response' || url.searchParams.has('html-proxy')) return next()
          try {
            const html = await vite.transformIndexHtml(req.url, template)
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.end(html)
          } catch (error) { next(error) }
        })
      },
    }],
  })
  await server.listen()
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`
  browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const requests = []
  const unexpected = []
  const errors = []
  let failNext = false
  await context.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin) {
      unexpected.push(request.url())
      return route.abort()
    }
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (request.method() === 'GET' && url.pathname === `${api}/sources`) {
      return route.fulfill({ json: { collector_configured: false, worker_active: false, sources: [], jobs: [] } })
    }
    if (request.method() === 'GET' && url.pathname === `${api}/feed`) {
      requests.push(Object.fromEntries(url.searchParams))
      if (failNext) {
        failNext = false
        return route.fulfill({ status: 503, json: { detail: 'Lỗi kết nối QA.' } })
      }
      return route.fulfill({ json: { topics: [], total: 0, post_count: 0, snapshot_id: `qa-${requests.length}`, has_more: false, next_cursor: null } })
    }
    unexpected.push(`${request.method()} ${request.url()}`)
    return route.fulfill({ status: 501, json: { detail: 'Unexpected QA request.' } })
  })
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(5000)
  await page.clock.install({ time: new Date('2026-11-12T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-11-12T00:00:01Z'))

  async function requestAfter(action, filters = {}) {
    const response = page.waitForResponse(response => {
      const url = new URL(response.url())
      return url.pathname === `${api}/feed`
        && Object.entries(filters).every(([key, value]) => url.searchParams.get(key) === value)
    })
    await Promise.all([response, action()])
    await page.locator('.social-stream .social-empty h2').waitFor()
  }

  // No clock advancement: mounting must not depend on the search debounce timer.
  await requestAfter(() => page.goto(`${origin}/__social-response`), { q: '' })
  console.log('PASS: opening Social requests the feed without advancing timers')
  const search = page.getByRole('searchbox', { name: 'Tìm mã hoặc chủ đề' })
  let before = requests.length
  for (const query of ['F', 'FP']) {
    await search.fill(query)
    await page.clock.runFor(200)
    assert.equal(requests.length, before, 'typing must reset the debounce, not request each prefix')
  }
  await search.fill('FPT')
  await page.clock.runFor(249)
  assert.equal(requests.length, before, 'search must wait until the typing debounce expires')
  await requestAfter(() => page.clock.runFor(1), { q: 'FPT' })
  assert.equal(requests.length, before + 1)
  console.log('PASS: rapid typing sends only the final search after 250 ms of quiet')

  await search.fill('SSI')
  before = requests.length
  await requestAfter(() => page.getByRole('combobox', { name: 'Lọc nền tảng' }).selectOption('reddit'), { q: 'SSI', platform: 'reddit' })
  await page.clock.runFor(300)
  assert.equal(requests.length, before + 1, 'changing a discrete filter must cancel the pending search request')
  console.log('PASS: platform changes request immediately and cancel pending search')

  await requestAfter(() => search.fill(''), { q: '', platform: 'reddit' })
  await requestAfter(() => page.getByRole('button', { name: 'Việt Nam', exact: true }).click(), { market: 'vietnam' })
  await requestAfter(() => page.getByRole('combobox', { name: 'Khoảng thời gian' }).selectOption('24'), { hours: '24' })
  await requestAfter(() => page.getByRole('button', { name: 'Đã lưu', exact: true }).click(), { scope: 'saved' })
  console.log('PASS: clearing search, market, time window and scope changes do not wait')

  failNext = true
  await requestAfter(() => page.getByRole('button', { name: 'Quốc tế', exact: true }).click(), { market: 'global' })
  assert.equal(await page.getByRole('alert').textContent(), 'Lỗi kết nối QA.')
  await requestAfter(() => page.getByRole('button', { name: 'Thử lại', exact: true }).click(), { market: 'global' })
  assert.equal(await page.getByRole('alert').count(), 0)
  console.log('PASS: retry requests immediately and recovers the visible error state')

  await requestAfter(() => page.goto(`${origin}/__social-response?q=FPT&market=vietnam`), { q: 'FPT', market: 'vietnam' })
  assert.equal(await search.inputValue(), 'FPT')
  console.log('PASS: opening a URL with a search query does not debounce initial loading')
  assert.deepEqual(unexpected, [], 'QA must not contact real APIs or external services')
  assert.deepEqual(errors, [], 'Social must not raise browser page errors')
  console.log('Social response checks passed. Live latency, visual layout and backend behavior were not benchmarked.')
} finally {
  try { await browser?.close() }
  finally {
    try { await server?.close() }
    finally { await rm(runtime, { recursive: true, force: true }) }
  }
}
