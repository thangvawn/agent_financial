// Local browser check of account-owned credentials. All submitted values are dummy strings.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const [base, output] = process.argv.slice(2)
if (!output || !['localhost', '127.0.0.1'].includes(new URL(base).hostname))
  throw new Error('Provide local base URL and output directory.')
await mkdir(output, { recursive: true })
async function account() {
  const r = await fetch(base + '/api/v1/public/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'keys-' + randomUUID() + '@example.com',
      name: 'Research QA',
      password: randomUUID(),
    }),
  })
  assert.equal(r.status, 200)
  return r.json()
}
const alice = await account()
const bob = await account()
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 840 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.addInitScript(({ session_id, profile }) => {
  if (window.top !== window) return
  localStorage.setItem('public-beta.session_id', session_id)
  localStorage.setItem('public-beta.user_profile', JSON.stringify(profile))
}, alice)
const keys = base + '/api/v1/public/learning/research/keys'
const headers = (u) => ({ Authorization: 'Bearer ' + u.session_id })
const sample = 'qa-only-' + randomUUID()
try {
  await page.goto(base + '/learn?tab=research')
  await page.getByRole('button', { name: 'Thêm paper' }).click()
  await page.getByText('Dịch vụ dịch · Gateway local').waitFor()
  await page.waitForFunction(
    () =>
      ![...document.querySelectorAll('button')].find((b) => b.textContent === 'Thêm và dịch')?.disabled,
  )
  await page.getByRole('button', { name: 'Đổi dịch vụ AI', exact: true }).click()
  const form = page.getByRole('form', { name: 'Khóa API cá nhân' })
  for (const [id, label] of [
    ['openai', 'OpenAI'],
    ['gemini', 'Google Gemini'],
    ['anthropic', 'Anthropic'],
  ]) {
    await form.getByLabel('Nhà cung cấp').selectOption(id)
    const input = form.getByLabel('API key')
    assert.equal(await input.getAttribute('type'), 'password')
    await input.fill(sample + '-' + id)
    await form.getByRole('button', { name: 'Lưu khóa' }).click()
    await form.getByText('Đã lưu khóa ' + label + '.').waitFor()
    assert.equal(await form.getByLabel('Khóa mới').inputValue(), '')
  }
  await form.getByLabel('Khóa mới').fill(sample + '-replacement')
  await form.getByRole('button', { name: 'Thay khóa' }).click()
  await form.getByText('Đã lưu khóa Anthropic.').waitFor()
  assert.ok((await (await fetch(keys, { headers: headers(alice) })).json()).every((p) => !p.active))
  await form.getByLabel('Nhà cung cấp').selectOption('gemini')
  await form.getByRole('button', { name: 'Kích hoạt Google Gemini' }).click()
  await form.getByText('Đã kích hoạt Google Gemini.').waitFor()
  const bootstrap = async (user) =>
    (
      await (
        await fetch(base + '/api/v1/public/simulation/office/bootstrap', { headers: headers(user) })
      ).json()
    ).defaults.provider
  assert.equal(await bootstrap(alice), 'gemini')
  assert.equal(await bootstrap(bob), 'local')
  await form.getByRole('button', { name: 'Dùng gateway local' }).click()
  await form.getByText('Đã chuyển sang gateway local.').waitFor()
  assert.equal(await bootstrap(alice), 'local')
  await form.getByRole('button', { name: 'Đóng' }).click()
  await page.getByText('Dịch vụ dịch · Gateway local').waitFor()
  await page.reload()
  await page.getByRole('button', { name: 'Khóa API cá nhân' }).click()
  await form.getByLabel('Khóa mới').waitFor()
  const a = await (await fetch(keys, { headers: headers(alice) })).json()
  const b = await (await fetch(keys, { headers: headers(bob) })).json()
  assert.ok(a.length === 3 && a.every((p) => p.configured))
  assert.ok(b.length === 3 && b.every((p) => !p.configured))
  assert.ok(!JSON.stringify(a).includes(sample))
  assert.ok(
    !(await page.evaluate(
      (value) =>
        JSON.stringify(localStorage).includes(value) || JSON.stringify(sessionStorage).includes(value),
      sample,
    )),
  )
  await page.screenshot({ path: join(output, 'desktop.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: join(output, 'mobile.png') })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  for (const id of ['openai', 'gemini', 'anthropic']) {
    await form.getByLabel('Nhà cung cấp').selectOption(id)
    await form.getByRole('button', { name: 'Xóa khóa', exact: true }).click()
    await form.getByRole('button', { name: 'Xác nhận xóa khóa' }).click()
    await form.getByLabel('API key').waitFor()
  }
  const denied = await fetch(base + '/api/v1/public/learning/research/papers/import', {
    method: 'POST',
    headers: { ...headers(alice), 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: '1706.03762', provider: 'gemini' }),
  })
  assert.equal(denied.status, 409)
  assert.deepEqual(errors, [])
  await writeFile(
    join(output, 'verified.json'),
    JSON.stringify(
      {
        providers: a.map((p) => p.id),
        saved: true,
        replaced: true,
        reloaded: true,
        otherAccountIsolated: true,
        deleted: true,
        rejectsInactiveProvider: true,
        defaultLocal: true,
        activationIsAccountScoped: true,
        providerCalls: 0,
        pageErrors: errors,
      },
      null,
      2,
    ),
  )
  console.log(
    'PASS: save, activate, return to local, reload, isolate users and delete keys.',
  )
} finally {
  await Promise.all(
    ['openai', 'gemini', 'anthropic'].map((id) =>
      fetch(keys + '/' + id, { method: 'DELETE', headers: headers(alice) }),
    ),
  )
  await browser.close()
}
