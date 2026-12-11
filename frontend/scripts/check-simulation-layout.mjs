// Run with QUANTA_QA_SESSION against an authenticated local Simulation Lab.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const local = new URL(process.env.QUANTA_QA_ORIGIN || 'http://localhost:8000')
const session = process.env.QUANTA_QA_SESSION
if (!['localhost', '127.0.0.1'].includes(local.hostname) || !session) {
  throw new Error('Set QUANTA_QA_SESSION and use a localhost QUANTA_QA_ORIGIN.')
}

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.addInitScript(({ origin, session }) => {
    if (window === top && location.origin === origin) localStorage.setItem('public-beta.session_id', session)
  }, { origin: local.origin, session })
  await page.goto(local.origin + '/simulation-lab?mode=studio')
  const studio = page.getByRole('region', { name: 'Quanta Studio', exact: true })
  const dock = studio.getByRole('navigation', { name: 'Công cụ Quanta Studio' })
  await dock.getByRole('button', { name: 'Mã chiến lược', exact: true }).click()
  await studio.getByRole('button', { name: 'Mở hoặc đóng AI Quant' }).click()
  const draft = studio.getByRole('textbox', { name: 'Hỏi Quant AI Agent' })
  await draft.fill('Bản nháp khi kéo cửa sổ')
  await studio.getByRole('button', { name: 'Tách Quant Agent' }).click()
  await studio.getByRole('button', { name: 'Ghim Quant Agent' }).click()
  assert.equal(await draft.inputValue(), 'Bản nháp khi kéo cửa sổ')

  await dock.getByRole('button', { name: 'Báo cáo', exact: true }).click()
  const report = studio.getByRole('region', { name: 'Báo cáo backtest' })
  await report.waitFor()
  await report.getByRole('button', { name: 'Đặt báo cáo cạnh biểu đồ' }).click()
  const splitter = studio.getByRole('separator', { name: 'Độ rộng bảng chiến lược' })
  await splitter.press('ArrowLeft')
  const changed = await splitter.getAttribute('aria-valuenow')
  await page.reload()
  await splitter.waitFor()
  assert.equal(await splitter.getAttribute('aria-valuenow'), changed)
  assert(await report.isVisible())
  assert(await draft.isVisible())

  for (const width of [1024, 990, 761]) {
    await page.setViewportSize({ width, height: 840 })
    for (const name of ['Sao chép mã', 'Đóng bảng chiến lược']) {
      await studio.getByRole('button', { name, exact: true }).click({ trial: true })
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  const tools = studio.getByRole('navigation', { name: 'Công cụ Studio di động' })
  await tools.getByRole('button', { name: 'Báo cáo', exact: true }).click()
  await report.waitFor()
  const handle = studio.getByRole('separator', { name: 'Chiều cao bảng di động' })
  const before = await report.boundingBox()
  await handle.press('ArrowUp')
  await page.waitForFunction(height => document.querySelector('.studio-report')?.getBoundingClientRect().height > height, before.height)
  await tools.getByRole('button', { name: 'Biểu đồ giá' }).click()
  await report.waitFor({ state: 'hidden' })
  console.log('PASS adjustable Studio panels, saved layout and mobile tools')
} finally {
  await browser.close()
}
