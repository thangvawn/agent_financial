// Run against an isolated local DB with the real worker, model and sandbox image.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { chromium } from 'playwright'

const [base, pdfPath, arxiv, output] = process.argv.slice(2)
if (
  !base ||
  !pdfPath ||
  !arxiv ||
  !output ||
  !['localhost', '127.0.0.1'].includes(new URL(base).hostname)
) {
  throw new Error(
    'Usage: node scripts/qa/research_hub_e2e.mjs http://127.0.0.1:PORT paper.pdf ARXIV_ID output-dir',
  )
}
await mkdir(output, { recursive: true })
async function account() {
  const r = await fetch(base + '/api/v1/public/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'research-' + randomUUID() + '@example.com',
      name: 'Research QA',
      password: randomUUID(),
    }),
  })
  assert.equal(r.status, 200, 'registration')
  return r.json()
}
const qaProviderKey = process.env.RESEARCH_E2E_PERSONAL_KEY
const user = await account()
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.addInitScript(({ session_id, profile }) => {
  if (window !== window.top) return
  localStorage.setItem('public-beta.session_id', session_id)
  localStorage.setItem('public-beta.user_profile', JSON.stringify(profile))
}, user)
const root = base + '/api/v1/public/learning/research/papers'
async function get(path = '', token = user.session_id) {
  return fetch(root + path, { headers: { Authorization: 'Bearer ' + token } })
}
const results = []
try {
  await page.goto(base + '/learn')
  await page.getByRole('tab', { name: 'Research Hub' }).click()
  await page.getByText('Thư viện chưa có bài nghiên cứu').waitFor()
  await page.screenshot({ path: join(output, 'library-empty.png') })
  if (qaProviderKey) {
    await page.getByRole('button', { name: 'Khóa API cá nhân' }).click()
    const form = page.getByRole('form', { name: 'Khóa API cá nhân' })
    await form.getByLabel('Nhà cung cấp').selectOption('openai')
    await form.getByLabel('API key').fill(qaProviderKey)
    await form.getByRole('button', { name: 'Lưu khóa' }).click()
    await form.getByText('Đã lưu khóa OpenAI.').waitFor()
    await form.getByRole('button', { name: 'Kích hoạt OpenAI' }).click()
    await form.getByText('Đã kích hoạt OpenAI.').waitFor()
    await form.getByRole('button', { name: 'Đóng' }).click()
  }
  for (const source of ['upload', 'arxiv']) {
    await page.getByRole('button', { name: 'Thêm paper' }).click()
    if (source === 'upload') await page.locator('input[type=file]').setInputFiles(pdfPath)
    else {
      await page.getByLabel('Nguồn tài liệu').selectOption('link')
      await page.getByPlaceholder(/10.21105/).fill(arxiv)
    }
    const submitted = page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().includes('/research/papers/'),
    )
    await page.getByRole('button', { name: 'Thêm và dịch' }).click()
    const response = await submitted
    assert.equal(response.status(), 202)
    const library = await (await get()).json()
    const { id } = library.find((p) =>
      source === 'upload' ? p.source === 'upload' : p.source.startsWith('arxiv:'),
    )
    console.log('Submitted', source, id)
    results.push({ source, id })
  }
  const other = await account()
  const deadline = Date.now() + 32 * 60000
  for (const result of results) {
    let paper
    const observed = []
    while (Date.now() < deadline) {
      paper = await (await get('/' + result.id)).json()
      if (observed.at(-1) !== paper.status) {
        observed.push(paper.status)
        console.log(result.source, paper.status)
      }
      if (['failed', 'completed', 'cancelled'].includes(paper.status)) break
      await new Promise((resolve) => setTimeout(resolve, 1800))
    }
    assert.equal(paper.status, 'completed', paper.error || 'Translation timeout')
    assert.equal(paper.review.checked, true)
    assert.ok(paper.review.segments > 0 && paper.input_tokens > 0 && paper.output_tokens > 0)
    assert.equal(paper.route, result.source === 'arxiv' ? 'tex' : 'pdf')
    Object.assign(result, {
      title: paper.title,
      route: paper.route,
      pages: paper.pages,
      translatedPages: paper.translated_pages,
      observed,
      review: paper.review,
      warnings: paper.warnings,
      inputTokens: paper.input_tokens,
      outputTokens: paper.output_tokens,
    })
    for (const kind of ['original', 'translated']) {
      const url = '/' + paper.id + '/files/' + kind + '.pdf'
      assert.equal((await get(url, other.session_id)).status, 404)
      const r = await get(url + '?download=true')
      assert.equal(r.status, 200)
      assert.match(r.headers.get('content-disposition'), /attachment/)
      const bytes = Buffer.from(await r.arrayBuffer())
      assert.equal(bytes.subarray(0, 5).toString(), '%PDF-')
      await writeFile(join(output, result.source + '-' + kind + '.pdf'), bytes)
    }
  }
  await page.reload()
  await page.getByRole('button', { name: 'Đọc bản dịch' }).first().waitFor()
  assert.equal(await page.locator('.rh-list > li').count(), 2)
  await page.screenshot({ path: join(output, 'library.png') })
  const readRequests = Promise.all(
    ['original', 'translated'].map((kind) =>
      page.waitForResponse((r) => r.url().endsWith('/' + kind + '.pdf') && r.status() === 200),
    ),
  )
  await page.getByRole('button', { name: 'Đọc bản dịch' }).first().click()
  await readRequests
  const reader = page.getByRole('dialog', { name: 'Trình đọc nghiên cứu' })
  const documents = reader.locator('.rh-reader__document')
  await documents.nth(1).locator('canvas').first().waitFor()
  const bounds = await reader.boundingBox()
  assert.equal(bounds.width, 1440)
  assert.equal(bounds.height, 900)
  await reader.getByRole('button', { name: 'Bản dịch', exact: true }).click()
  assert.equal(await documents.count(), 1)
  await reader.getByRole('button', { name: 'Song song', exact: true }).click()
  await documents.nth(0).locator('canvas').first().waitFor()
  const originalPage = reader.getByLabel('Trang Bản gốc', { exact: true })
  const next = reader.getByRole('button', { name: 'Trang sau · Bản gốc' })
  if (await next.isEnabled()) {
    await next.click()
    assert.equal(await originalPage.inputValue(), '2')
    await originalPage.fill('1')
    await originalPage.press('Enter')
  }
  const paperWidth = await documents.first().locator('canvas').first().evaluate(el => el.getBoundingClientRect().width)
  await reader.getByLabel('Thu phóng').selectOption('125')
  await page.waitForFunction(before =>
    [...document.querySelectorAll('.rh-reader__document canvas')].some(el => Math.abs(el.getBoundingClientRect().width - before) > 2),
    paperWidth,
  )
  await page.screenshot({ path: join(output, 'reader.png') })
  const download = page.waitForEvent('download')
  await reader.getByRole('button', { name: 'Tải PDF · Bản dịch' }).click()
  assert.match((await download).suggestedFilename(), /vi\.pdf$/)
  await reader.getByRole('button', { name: 'Về thư viện' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Đọc bản dịch' }).first().click()
  await reader.getByRole('button', { name: 'Bản dịch', exact: true, pressed: true }).waitFor()
  assert.equal(await documents.count(), 1)
  await documents.first().locator('canvas').first().waitFor()
  await page.screenshot({ path: join(output, 'reader-mobile.png') })
  await reader.getByRole('button', { name: 'Về thư viện' }).click()
  await page.getByLabel('Tìm paper').fill(results[0].title)
  await page.waitForFunction(() => document.querySelectorAll('.rh-list > li').length === 1)
  assert.equal(await page.locator('.rh-list > li').count(), 1)
  await page.screenshot({ path: join(output, 'mobile.png') })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await page.getByRole('button', { name: 'Xóa', exact: true }).click()
  await page.getByRole('button', { name: 'Xác nhận xóa tài liệu' }).click()
  await page.getByText('Không có tài liệu khớp bộ lọc').waitFor()
  assert.equal((await get('/' + results[0].id)).status, 404)
  assert.deepEqual(errors, [])
  await writeFile(
    join(output, 'verified.json'),
    JSON.stringify(
      {
        pdf: basename(pdfPath),
        arxiv,
        results,
        reload: true,
        isolated: true,
        download: true,
        deleted: true,
        pageErrors: errors,
      },
      null,
      2,
    ),
  )
} finally {
  try {
    const r = await fetch(base + '/api/v1/public/learning/research/keys/openai', {
      method: 'DELETE',
      headers: { Authorization: 'Bearer ' + user.session_id },
    })
    assert.equal(r.status, 204, 'remove the personal test key')
  } finally {
    await browser.close()
  }
}
