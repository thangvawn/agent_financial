import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const output = path.resolve(root, '../../../output/qa/earnings-quality-preview/revision-2')
await fs.mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
const page = await context.newPage()
const errors = [], checks = []
page.on('pageerror', error => errors.push(error.message))
const record = name => { checks.push(name); console.log('PASS', name) }
const open = async target => { await target.goto('http://127.0.0.1:5193'); await target.getByRole('heading', { name: 'Lợi nhuận tăng, dòng tiền kinh doanh giảm', exact: true }).waitFor() }
const field = (name, target = page) => target.getByRole('textbox', { name: new RegExp(name) })
const note = target => field('Bạn nhận thấy', target)
const preview = target => target.getByRole('button', { name: 'Xem bản nhận định', exact: true })
const refresh = () => page.getByRole('button', { name: 'Cập nhật số liệu', exact: true })
const texts = {
  observation: 'Lợi nhuận tăng, dòng tiền giảm.',
  hypothesis: 'Tôi muốn đọc kỹ các khoản phải thu trước khi giải thích nguyên nhân.',
  followup: 'Đối chiếu báo cáo lưu chuyển tiền tệ và thuyết minh năm 2025.',
}
const fixture = JSON.parse(await fs.readFile(path.join(root, 'public/case-data/fpt-workspace.json'), 'utf8'))
try {
  await open(page)
  assert.deepEqual(await page.getByRole('combobox', { name: 'Năm phân tích' }).locator('option').allTextContents(), ['2022', '2023', '2024', '2025'])
  assert.match(await page.locator('.eq-readout').innerText(), /90,2 đồng/)
  assert.equal(await preview(page).isDisabled(), true)
  assert.equal(await field('Nguyên nhân nào').isVisible(), false)
  await page.getByRole('button', { name: 'Ghi lại ý kiến của bạn', exact: true }).click()
  assert.equal(await note(page).evaluate(element => element === document.activeElement), true)
  await page.getByRole('button', { name: 'Về đầu trang ↑' }).click()
  record('Clear takeaway, historical periods, short writing flow and keyboard focus')

  const sourceLink = page.getByRole('button', { name: 'Xem cách tính tỷ lệ', exact: true })
  await sourceLink.click()
  await page.getByRole('dialog').waitFor()
  assert.match(await page.getByRole('dialog').innerText(), /Không tính khi lợi nhuận bằng 0 hoặc âm/)
  await page.screenshot({ path: path.join(output, 'source-dialog.png') })
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  assert.equal(await sourceLink.evaluate(element => element === document.activeElement), true)
  await page.getByRole('button', { name: 'Xem bảng số liệu', exact: true }).click()
  assert.equal(await page.locator('.eq-chart-table tbody tr').count(), 4)
  await page.getByRole('button', { name: 'Xem biểu đồ', exact: true }).click()
  record('Source explanation, Escape focus restoration and accessible chart table')

  await note(page).fill(texts.observation)
  await preview(page).click()
  await page.getByRole('dialog', { name: 'Lợi nhuận và dòng tiền', exact: true }).waitFor()
  assert.equal(await page.locator('.eq-report-paper dl > div').count(), 2)
  assert.match(await page.locator('.eq-report-paper').innerText(), /Chưa ghi thêm/)
  await page.keyboard.press('Escape')
  assert.equal(await preview(page).evaluate(element => element === document.activeElement), true)
  record('A short observation opens the report; two figures are attached and other fields are optional')

  await page.locator('.eq-optional-notes summary').click()
  await field('Nguyên nhân nào').fill(texts.hypothesis)
  await field('Bạn sẽ kiểm tra').fill(texts.followup)
  await page.locator('.eq-question summary').first().click()
  await page.getByRole('button', { name: 'Thêm hướng kiểm tra này vào ghi chú', exact: true }).click()
  assert.ok((await field('Nguyên nhân nào').inputValue()).startsWith(texts.hypothesis))
  assert.ok((await field('Bạn sẽ kiểm tra').inputValue()).startsWith(texts.followup))
  const afterSuggestion = await field('Nguyên nhân nào').inputValue()
  await page.getByRole('button', { name: 'Thêm hướng kiểm tra này vào ghi chú', exact: true }).click()
  assert.equal(await field('Nguyên nhân nào').inputValue(), afterSuggestion)
  await page.locator('.eq-example summary').click()
  await page.getByRole('button', { name: 'Thêm ví dụ vào nháp, giữ nội dung đã viết' }).click()
  const authored = await note(page).inputValue()
  assert.ok(authored.startsWith(texts.observation))
  assert.match(authored, /11.232 tỷ đồng/)
  await preview(page).click()
  await page.getByRole('dialog').waitFor()
  await page.screenshot({ path: path.join(output, 'report-preview.png') })
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Tải bản nhận định', exact: true }).click()
  const download = await downloaded
  assert.match(download.suggestedFilename(), /\.html$/)
  await download.saveAs(path.join(output, 'sample-analysis.html'))
  const html = await fs.readFile(path.join(output, 'sample-analysis.html'), 'utf8')
  assert.ok(html.includes(authored)); assert.match(html, /Nguồn và giới hạn/)
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.locator('#root').isVisible(), false)
  assert.equal(await page.locator('.eq-report-paper').isVisible(), true)
  await page.pdf({ path: path.join(output, 'sample-analysis.pdf'), preferCSSPageSize: true, printBackground: true })
  await page.emulateMedia({ media: 'screen' })
  await page.keyboard.press('Escape')
  record('Examples and reading hints preserve writing; actual HTML download and PDF generation')

  await page.reload(); await note(page).waitFor()
  assert.equal(await note(page).inputValue(), authored)
  const year = page.getByRole('combobox', { name: 'Năm phân tích' })
  await year.selectOption('2024')
  assert.equal(await note(page).inputValue(), '')
  await page.getByRole('heading', { name: 'Lợi nhuận và dòng tiền kinh doanh cùng tăng', exact: true }).waitFor()
  await year.selectOption('2025')
  assert.equal(await note(page).inputValue(), authored)
  await page.getByRole('switch', { name: 'Chế độ tối' }).click()
  assert.equal(await note(page).inputValue(), authored)
  record('Draft survives reload, year changes and themes; headline follows the selected data')

  const response = page.waitForResponse(response => response.url().includes('/financials/FPT/company-workspace'))
  await refresh().click()
  const actualResponse = await response
  assert.equal(actualResponse.status(), 200)
  await refresh().waitFor()
  record('Actual local application API refresh returns 200')

  await page.route('**/financials/FPT/company-workspace?*', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }))
  await refresh().click()
  await page.getByRole('alert').filter({ hasText: 'Chưa cập nhật được dữ liệu' }).waitFor()
  assert.equal(await note(page).inputValue(), authored)
  assert.match(await page.locator('.eq-readout').innerText(), /90,2 đồng/)
  await page.unroute('**/financials/FPT/company-workspace?*')
  record('Provider failure retains visible data and writing')

  const changed = structuredClone(fixture)
  changed.trend.series.find(series => series.key === 'operating_cash_flow').values.find(point => point.period === '2025').value = 9e12
  await page.route('**/financials/FPT/company-workspace?*', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(changed) }))
  await refresh().click()
  await page.getByText('Số liệu đã đổi từ lần bạn viết nháp.', { exact: true }).waitFor()
  assert.equal(await note(page).inputValue(), authored)
  assert.equal(await preview(page).isDisabled(), true)
  await page.getByRole('button', { name: 'Tôi đã xem lại số liệu mới', exact: true }).click()
  assert.equal(await preview(page).isEnabled(), true)
  await page.unroute('**/financials/FPT/company-workspace?*')
  record('Changed data asks for review without discarding the previous draft')

  const storageContext = await browser.newContext()
  await storageContext.addInitScript(() => { Storage.prototype.setItem = function () { throw new DOMException('Storage disabled', 'QuotaExceededError') } })
  const storagePage = await storageContext.newPage(); await open(storagePage)
  await note(storagePage).fill(texts.observation)
  await storagePage.getByText('Chưa lưu được trên trình duyệt. Ghi chú vẫn có thể xem và tải về.', { exact: true }).waitFor()
  await preview(storagePage).click()
  await storagePage.getByRole('dialog').waitFor()
  assert.match(await storagePage.locator('.eq-report-paper').innerText(), /Lợi nhuận tăng, dòng tiền giảm/)
  await storageContext.close()
  record('Storage failure is visible and keeps the report usable')

  const legacyContext = await browser.newContext()
  await legacyContext.addInitScript(({ fixture, texts }) => {
    const value = key => fixture.trend.series.find(series => series.key === key).values.find(point => point.period === '2025').value
    localStorage.setItem('northstar:earnings-preview:v1:FPT:2025', JSON.stringify({ ...texts, evidenceIds: ['conversion'], signature: JSON.stringify(['FPT', '2025', value('net_income'), value('operating_cash_flow'), fixture.data_provenance.fetched_at]), completedAt: '2026-11-12T10:00:00Z' }))
  }, { fixture, texts })
  const legacy = await legacyContext.newPage(); await open(legacy)
  assert.equal(await note(legacy).inputValue(), texts.observation)
  assert.equal(await field('Nguyên nhân nào', legacy).inputValue(), texts.hypothesis)
  await preview(legacy).click()
  assert.equal(await legacy.locator('.eq-report-paper dl > div').count(), 1)
  assert.match(await legacy.locator('.eq-report-paper dl').innerText(), /90,2%/)
  await legacyContext.close()
  record('Existing v1 drafts keep their writing and selected figures')

  const fresh = await browser.newContext({ reducedMotion: 'reduce' })
  const responsive = await fresh.newPage(); await open(responsive)
  for (const width of [320, 390, 768, 1440]) {
    await responsive.setViewportSize({ width, height: width < 500 ? 844 : 1000 })
    for (const theme of ['dark', 'light']) {
      if (await responsive.locator('html').getAttribute('data-theme') !== theme) await responsive.getByRole('switch', { name: 'Chế độ tối' }).click()
      assert.equal(await responsive.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `overflow at ${width}/${theme}`)
      if (width === 390 || width === 1440) {
        await responsive.screenshot({ path: path.join(output, `${width}-${theme}-viewport.png`) })
        await responsive.screenshot({ path: path.join(output, `${width}-${theme}-full.png`), fullPage: true })
      }
    }
  }
  await responsive.setViewportSize({ width: 390, height: 844 })
  await responsive.getByRole('button', { name: 'Xem nguồn: Lợi nhuận sau thuế', exact: true }).click()
  await responsive.getByRole('dialog').waitFor()
  assert.equal(await responsive.getByRole('button', { name: 'Đóng nguồn dữ liệu', exact: true }).isVisible(), true)
  await responsive.screenshot({ path: path.join(output, 'mobile-source.png') })
  await responsive.keyboard.press('Escape')
  await note(responsive).fill('Tôi cần đọc thêm báo cáo gốc trước khi kết luận.')
  await preview(responsive).click()
  assert.equal(await responsive.getByRole('button', { name: 'Đóng bản nhận định', exact: true }).isVisible(), true)
  await responsive.screenshot({ path: path.join(output, 'mobile-report.png') })
  await fresh.close()
  record('Responsive 320/390/768/1440 in both themes, mobile source and report dialogs')
  assert.deepEqual(errors, [])
  record('No JavaScript page errors during the primary workflow')
  await fs.writeFile(path.join(output, 'browser-checks.json'), JSON.stringify({ status: 'passed', checks, pageErrors: errors, fixtureChecks: ['provider failure', 'changed data', 'storage failure', 'legacy draft'], actualApiStatus: actualResponse.status() }, null, 2))
} catch (error) {
  await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true }).catch(() => {})
  await fs.writeFile(path.join(output, 'browser-checks.json'), JSON.stringify({ status: 'failed', checks, error: error.message, pageErrors: errors }, null, 2))
  throw error
} finally { await browser.close() }
