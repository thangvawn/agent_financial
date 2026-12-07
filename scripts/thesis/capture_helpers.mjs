import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = path.resolve(__dirname, '../..')

export function clearProxyEnv() {
  for (const key of ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy']) {
    delete process.env[key]
  }
  process.env.NO_PROXY = 'localhost,127.0.0.1'
  process.env.no_proxy = 'localhost,127.0.0.1'
}

export async function loadPlaywright() {
  const candidates = [
    path.join(REPO_ROOT, 'frontend/node_modules/playwright/index.mjs'),
    path.join(REPO_ROOT, 'node_modules/playwright/index.mjs'),
    path.join(REPO_ROOT, 'frontend/node_modules/playwright-core/index.mjs'),
    path.join(REPO_ROOT, 'node_modules/playwright-core/index.mjs'),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const mod = await import(pathToFileURL(candidate).href)
      return mod.default || mod
    }
  }
  throw new Error('Playwright not found in frontend/node_modules or node_modules')
}

function postJsonLocal(urlStr, payload) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr)
    const body = Buffer.from(JSON.stringify(payload), 'utf8')
    const req = http.request(
      {
        hostname: url.hostname,
        port: Number(url.port || 80),
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': body.length,
        },
      },
      (res) => {
        const chunks = []
        res.on('data', (c) => chunks.push(c))
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8')
          let json = null
          try { json = JSON.parse(text) } catch { /* ignore */ }
          resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, data: json, text })
        })
      },
    )
    req.on('error', reject)
    req.write(body)
    req.end()
  })
}

export async function ensureAuthSession(baseUrl) {
  const credentials = {
    name: 'QA Thesis Viewer',
    email: 'qa-thesis@northstar.local',
    password: 'ThesisPassword123!',
  }
  const loginRes = await postJsonLocal(`${baseUrl}/api/v1/public/auth/login`, {
    email: credentials.email,
    password: credentials.password,
  })
  if (loginRes.ok && loginRes.data?.session_id) return loginRes.data

  const regRes = await postJsonLocal(`${baseUrl}/api/v1/public/auth/register`, credentials)
  if (regRes.ok && regRes.data?.session_id) return regRes.data
  throw new Error(`Auth failed: login=${loginRes.status}, register=${regRes.status}`)
}

export async function createAuthedContext(browser, baseUrl, auth) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    locale: 'vi-VN',
  })
  await context.addInitScript(({ sessionId, profile }) => {
    window.localStorage.setItem('public-beta.session_id', sessionId)
    window.localStorage.setItem('public-beta.user_profile', JSON.stringify(profile))
  }, { sessionId: auth.session_id, profile: auth.profile })
  return context
}

export async function gotoAndWait(page, url, readyCheck, timeoutMs = 15000) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 })
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
  await page.waitForFunction(() => {
    const bodyText = document.body?.innerText || ''
    return !bodyText.includes('Đang xác minh phiên…')
  }, { timeout: 10000 }).catch(() => {})
  if (readyCheck) {
    await page.waitForFunction(readyCheck, { timeout: timeoutMs }).catch(() => {})
  }
  await page.evaluate(() => document.fonts?.ready).catch(() => {})
  await page.waitForTimeout(800)
}

export async function saveScreenshot(page, outDir, filename) {
  fs.mkdirSync(outDir, { recursive: true })
  const outPath = path.join(outDir, filename)
  await page.screenshot({ path: outPath, fullPage: false })
  const size = fs.statSync(outPath).size
  const sizeKb = (size / 1024).toFixed(1)
  if (size < 20 * 1024) {
    throw new Error(`Screenshot ${filename} too small (${sizeKb} KB < 20 KB)`)
  }
  const summary = await page.evaluate(() => ({
    path: window.location.pathname + window.location.search,
    textLen: (document.body?.innerText || '').trim().length,
    title: document.querySelector('h1, h2')?.textContent?.trim() || document.title,
  }))
  console.log(`[OK] ${filename} | ${sizeKb} KB | ${summary.path} | "${summary.title}" (${summary.textLen} chars)`)
  return { filename, outPath, sizeBytes: size, sizeKb, ...summary }
}
