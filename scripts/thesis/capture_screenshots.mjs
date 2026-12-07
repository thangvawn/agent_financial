import fs from 'node:fs'
import path from 'node:path'
import {
  REPO_ROOT,
  clearProxyEnv,
  createAuthedContext,
  ensureAuthSession,
  gotoAndWait,
  loadPlaywright,
  saveScreenshot,
} from './capture_helpers.mjs'

clearProxyEnv()

const BASE_URL = process.env.THESIS_APP_URL || 'http://127.0.0.1:8000'
const OUT_DIR = path.join(REPO_ROOT, 'docs/thesis/assets/screenshots')

async function captureHome(page) {
  await gotoAndWait(page, `${BASE_URL}/home`, () => {
    const h1 = document.querySelector('h1')
    return Boolean(h1 && h1.textContent.trim().length > 5)
  })
  return saveScreenshot(page, OUT_DIR, '01_home_dashboard.png')
}

async function captureMarketHeatmap(page) {
  await gotoAndWait(page, `${BASE_URL}/markets`, () => {
    return document.querySelectorAll('.vn-heatmap svg g[data-cell-id]').length > 10
  }, 15000)
  await page.evaluate(() => {
    const hm = document.querySelector('.vn-heatmap')
    if (hm) hm.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  await page.waitForTimeout(700)
  return saveScreenshot(page, OUT_DIR, '02_market_heatmap.png')
}

async function captureBctcFpt(page) {
  await gotoAndWait(page, `${BASE_URL}/bctc`, () => {
    return document.querySelector('#bcl-ticker') !== null
  })
  const input = page.locator('#bcl-ticker')
  await input.fill('FPT')
  await page.locator('button[aria-label="Tra cứu mã doanh nghiệp"]').click()
  await page.waitForFunction(() => {
    const text = document.body.innerText || ''
    const rows = document.querySelectorAll('.bcl-table tbody tr').length
    return text.includes('FPT') && rows >= 5
  }, { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(900)
  return saveScreenshot(page, OUT_DIR, '03_bctc_analysis.png')
}

async function captureLearnHub(page) {
  await gotoAndWait(page, `${BASE_URL}/learn`, () => {
    return document.querySelectorAll('article, .lh-course-card, .course-card, h2, h3').length >= 4
  })
  return saveScreenshot(page, OUT_DIR, '04_learn_hub.png')
}

async function captureNewsIntelligence(page) {
  await gotoAndWait(page, `${BASE_URL}/news`, () => {
    return document.querySelectorAll('.news-feed-item, .news-card, article').length >= 2
  }, 20000)
  return saveScreenshot(page, OUT_DIR, '05_news_intelligence.png')
}

async function captureSimLabPaper(page) {
  await gotoAndWait(page, `${BASE_URL}/simulation-lab?mode=paper`, () => {
    return document.querySelectorAll('canvas').length >= 1
  }, 20000)
  const tradeBtn = page.getByRole('button', { name: /Giao dịch/i }).first()
  if (await tradeBtn.count()) {
    await tradeBtn.click().catch(() => {})
    await page.waitForTimeout(700)
  }
  await page.waitForTimeout(600)
  return saveScreenshot(page, OUT_DIR, '06_simlab_paper_trading.png')
}

async function captureSimLabStudio(page) {
  await gotoAndWait(page, `${BASE_URL}/simulation-lab?mode=studio`, () => {
    return document.querySelectorAll('canvas').length >= 1
  }, 20000)
  const reportBtn = page.getByRole('button', { name: /Báo cáo|Mã chiến lược/i }).first()
  if (await reportBtn.count()) {
    await reportBtn.click().catch(() => {})
    await page.waitForTimeout(900)
  }
  return saveScreenshot(page, OUT_DIR, '07_simlab_quanta_studio.png')
}

async function captureSimLabAutoQuant(page) {
  await gotoAndWait(page, `${BASE_URL}/simulation-lab?mode=research`, () => {
    return (document.body.innerText || '').includes('Nghiên cứu chiến lược')
  }, 20000)
  const existing = page.locator('.aq-saved button, .aq-study-list button').first()
  if (await existing.count()) {
    await existing.click().catch(() => {})
  } else {
    const runBtn = page.getByRole('button', { name: /Sinh và kiểm định/i }).first()
    if (await runBtn.count()) await runBtn.click().catch(() => {})
  }
  await page.waitForFunction(() => {
    return document.querySelectorAll('table tbody tr, svg.aq-chart, .aq-report, .aq-comparison').length >= 1
      || (document.body.innerText || '').includes('Ngoài mẫu')
  }, { timeout: 25000 }).catch(() => {})
  await page.waitForTimeout(900)
  return saveScreenshot(page, OUT_DIR, '08_simlab_autoquant.png')
}

async function captureAiSpecialistChat(page) {
  await gotoAndWait(page, `${BASE_URL}/bctc`, () => document.querySelector('#bcl-ticker') !== null)
  await page.locator('#bcl-ticker').fill('FPT')
  await page.locator('button[aria-label="Tra cứu mã doanh nghiệp"]').click()
  await page.waitForFunction(() => document.querySelectorAll('.bcl-table tbody tr').length >= 5, { timeout: 20000 }).catch(() => {})
  await page.locator('.sc-launch').first().click()
  await page.waitForSelector('.sc-dialog', { timeout: 8000 })
  await page.waitForTimeout(600)
  const hasTurns = await page.locator('.sc-dialog article').count()
  if (!hasTurns) {
    const starterBtn = page.locator('.sc-suggestions button').first()
    if (await starterBtn.count()) {
      await starterBtn.click()
      await page.waitForFunction(() => {
        const articles = document.querySelectorAll('.sc-dialog article')
        return articles.length >= 1 && !document.querySelector('.sc-dialog [aria-live="polite"]')
      }, { timeout: 20000 }).catch(() => {})
      await page.waitForTimeout(600)
    }
  }
  await page.evaluate(() => {
    const t = document.querySelector('.sc-thread')
    if (t) t.scrollTop = 0
  })
  await page.waitForTimeout(300)
  return saveScreenshot(page, OUT_DIR, '09_ai_specialist_chat.png')
}

async function main() {
  const playwright = await loadPlaywright()
  const auth = await ensureAuthSession(BASE_URL)
  const browser = await playwright.chromium.launch({
    headless: true,
    args: ['--no-proxy-server'],
  })
  const results = []
  try {
    const context = await createAuthedContext(browser, BASE_URL, auth)
    const page = await context.newPage()
    const tasks = [
      captureHome,
      captureMarketHeatmap,
      captureBctcFpt,
      captureLearnHub,
      captureNewsIntelligence,
      captureSimLabPaper,
      captureSimLabStudio,
      captureSimLabAutoQuant,
      captureAiSpecialistChat,
    ]
    for (const task of tasks) {
      results.push(await task(page))
    }
    const manifestPath = path.join(OUT_DIR, '_manifest.json')
    fs.writeFileSync(manifestPath, JSON.stringify(results, null, 2))
    console.log(`\nCaptured ${results.length} screenshots successfully.`)
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
