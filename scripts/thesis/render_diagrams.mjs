import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../..')
const DIAGRAMS_DIR = path.join(REPO_ROOT, 'docs/thesis/diagrams')
const OUT_DIR = path.join(REPO_ROOT, 'docs/thesis/assets/diagrams')
const MERMAID_CDN = 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js'

async function loadPlaywright() {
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

function buildHtml(mmdSource) {
  const escaped = mmdSource
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: "Inter", "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    #wrap {
      display: inline-block;
      padding: 28px 32px;
      background: #ffffff;
    }
    .mermaid svg {
      max-width: none !important;
      height: auto;
    }
  </style>
</head>
<body>
  <div id="wrap"><pre class="mermaid">${escaped}</pre></div>
  <script src="${MERMAID_CDN}"></script>
  <script>
    window.__renderDone = false;
    window.__renderError = null;
    (async () => {
      try {
        mermaid.initialize({
          startOnLoad: false,
          theme: 'default',
          securityLevel: 'loose',
          flowchart: { useMaxWidth: false, htmlLabels: true, curve: 'basis' },
          sequence: { useMaxWidth: false },
          er: { useMaxWidth: false },
          themeVariables: {
            background: '#ffffff',
            primaryColor: '#eef2ff',
            primaryBorderColor: '#4f46e5',
            primaryTextColor: '#0f172a',
            lineColor: '#475569',
            secondaryColor: '#f8fafc',
            tertiaryColor: '#f1f5f9',
            fontFamily: 'Inter, "Be Vietnam Pro", "Segoe UI", sans-serif',
            fontSize: '14px',
          },
        });
        await mermaid.run({ querySelector: '.mermaid' });
        window.__renderDone = true;
      } catch (err) {
        window.__renderError = err?.message || String(err);
        window.__renderDone = true;
      }
    })();
  </script>
</body>
</html>`
}

async function renderOne(page, mmdPath, outPath) {
  const source = fs.readFileSync(mmdPath, 'utf8')
  await page.setContent(buildHtml(source), { waitUntil: 'load', timeout: 25000 })
  await page.waitForFunction(() => window.__renderDone === true, { timeout: 20000 })
  const err = await page.evaluate(() => window.__renderError)
  if (err) throw new Error(`Mermaid error in ${path.basename(mmdPath)}: ${err}`)

  await page.waitForTimeout(250)
  const box = await page.evaluate(() => {
    const svg = document.querySelector('#wrap svg')
    const wrap = document.querySelector('#wrap')
    if (!svg || !wrap) return null
    const rect = wrap.getBoundingClientRect()
    return {
      width: Math.ceil(rect.width),
      height: Math.ceil(rect.height),
    }
  })
  if (!box || box.width < 50 || box.height < 50) {
    throw new Error(`Invalid SVG dimensions for ${path.basename(mmdPath)}: ${JSON.stringify(box)}`)
  }
  await page.setViewportSize({
    width: Math.max(1200, Math.min(3600, box.width + 20)),
    height: Math.max(800, Math.min(3600, box.height + 20)),
  })
  await page.locator('#wrap').screenshot({ path: outPath })
  const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1)
  console.log(`[OK] ${path.basename(outPath)} | ${sizeKb} KB | ${box.width}x${box.height}px`)
}

async function main() {
  if (!fs.existsSync(DIAGRAMS_DIR)) {
    console.log('No diagrams directory found at', DIAGRAMS_DIR)
    return
  }
  const files = fs.readdirSync(DIAGRAMS_DIR).filter((f) => f.endsWith('.mmd')).sort()
  if (!files.length) {
    console.log('No .mmd files found in', DIAGRAMS_DIR)
    return
  }
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const playwright = await loadPlaywright()
  const browser = await playwright.chromium.launch({ headless: true })
  try {
    const context = await browser.newContext({
      viewport: { width: 1800, height: 1200 },
      deviceScaleFactor: 2,
    })
    const page = await context.newPage()
    for (const file of files) {
      const name = file.replace(/\.mmd$/, '.png')
      await renderOne(page, path.join(DIAGRAMS_DIR, file), path.join(OUT_DIR, name))
    }
    console.log(`\nRendered ${files.length} diagrams successfully.`)
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
