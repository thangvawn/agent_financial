// Uses an authenticated QA account on localhost; both explicit clicks save a backtest.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const origin = 'http://localhost:8000'
const session = process.env.QUANTA_QA_SESSION
if (!session) throw new Error('Set QUANTA_QA_SESSION to a local QA login session.')
const browser = await chromium.launch()
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 920 } })
    await page.addInitScript(token => {
      if (location.origin === 'http://localhost:8000') localStorage.setItem('public-beta.session_id', token)
    }, session)
    await page.goto(origin + '/simulation-lab', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Thiết kế backtest', exact: true }).click()
    const designer = page.getByRole('dialog', { name: 'Thiết kế backtest' })
    await designer.waitFor()
    assert.equal(new URL(page.url()).searchParams.get('mode'), 'studio')
    await designer.getByLabel('Mô hình tín hiệu').selectOption('bb_breakout')
    await designer.getByLabel('Từ ngày').fill('2024-01-02')
    await designer.getByLabel('Đến ngày').fill('2025-12-31')
    async function verifyRun(button) {
      const [response] = await Promise.all([
        page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/public/simulation/workspace/backtests'),
        button.click(),
      ])
      assert.equal(response.status(), 200)
      const data = await response.json()
      assert.ok(data.manifest.bar_count > 0 && Number.isFinite(data.result.metrics.finalEquity))
    }
    await verifyRun(designer.getByRole('button', { name: 'Chạy backtest', exact: true }))
    await page.getByRole('button', { name: 'Xem báo cáo backtest' }).click()
    const run = page.locator(width === 390 ? '.pt-mobilebar' : '.pt-toolbar').getByRole('button', { name: 'Chạy backtest', exact: true })
    await verifyRun(run)
    await page.locator('.studio-report').getByRole('status').filter({ hasText: 'Đã chạy' }).waitFor()
    await page.reload({ waitUntil: 'domcontentloaded' })
    const studio = page.getByRole('link', { name: 'Studio · Backtest', exact: true })
    await studio.waitFor()
    assert.equal(await studio.getAttribute('aria-current'), 'page')
    await page.goto(origin + '/backtest-studio', { waitUntil: 'domcontentloaded' })
    await page.getByRole('dialog', { name: 'Thiết kế backtest' }).waitFor()
    console.log('PASS backtest entry and execution', width)
    await page.close()
  }
} finally { await browser.close() }
