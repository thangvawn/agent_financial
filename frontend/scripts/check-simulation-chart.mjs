// Run against a signed-in QA session on a local Northstar instance.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const origin = new URL(process.env.QUANTA_QA_ORIGIN || 'http://localhost:8000').origin
const session = process.env.QUANTA_QA_SESSION
if (!['localhost', '127.0.0.1'].includes(new URL(origin).hostname) || !session) {
  throw new Error('Set QUANTA_QA_SESSION and a local QUANTA_QA_ORIGIN.')
}
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  await page.addInitScript(({ origin, session }) => {
    if (self === top && location.origin === origin) localStorage.setItem('public-beta.session_id', session)
  }, { origin, session })
  const failures = []
  page.on('pageerror', err => failures.push(err.message))
  await page.goto(origin + '/simulation-lab?mode=paper')
  const button = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
  const host = page.locator('.pt-primary-pane .pt-canvas')
  await page.locator('.pt-bar-date').waitFor()
  const original = await host.locator('canvas').first().elementHandle()
  await button('Replay').click()
  await button('Phóng to biểu đồ').click()
  const barAt = async (fraction) => {
    const plot = await host.locator('canvas').first().boundingBox()
    await page.mouse.move(plot.x + plot.width * fraction, plot.y + plot.height * .55)
    await page.waitForFunction(() => /^\d+\/\d+\/\d+/.test(document.querySelector('.pt-bar-date')?.textContent || ''))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const [day, month, year] = (await page.locator('.pt-bar-date').innerText()).split(' · ')[0].split('/').map(Number)
    return Date.UTC(year, month - 1, day)
  }
  const span = async () => (await barAt(.8)) - (await barAt(.2))
  const before = await span()
  assert(before > 0, 'The legend follows historical candles under the cursor')
  await button('Tiến 1 nến').click()
  assert(await original.evaluate(el => el.isConnected), 'Replay must preserve the price canvas')
  assert(Math.abs(await span() - before) < before * .15, 'Replay must preserve the zoomed historical range')
  await button('Thoát Replay').click()
  await button('2 khung').click()
  await page.locator('.pt-compare-canvas canvas').first().waitFor()
  assert(await original.evaluate(el => el.isConnected), 'Opening a comparison must keep the main chart')
  await button('Đóng khung đối chiếu').click()
  await button('Cài đặt biểu đồ').click()
  const settings = page.getByRole('dialog', { name: 'Cài đặt biểu đồ' })
  await settings.getByRole('radio', { name: 'Đường', exact: true }).check()
  await settings.getByRole('switch', { name: 'Đường lưới', exact: true }).uncheck()
  await page.keyboard.press('Escape')
  assert(await original.evaluate(el => el.isConnected), 'Changing appearance must keep the price canvas')
  await page.reload()
  await button('Cài đặt biểu đồ').click()
  assert(await settings.getByRole('radio', { name: 'Đường', exact: true }).isChecked())
  assert.equal(await settings.getByRole('switch', { name: 'Đường lưới', exact: true }).isChecked(), false)
  await settings.getByRole('button', { name: 'Khôi phục mặc định' }).click()
  assert(await settings.getByRole('radio', { name: 'Nến', exact: true }).isChecked())
  assert.deepEqual(failures, [])
  console.log('PASS price viewport, replay canvas, comparison and saved chart settings')
} finally {
  await browser.close()
}
