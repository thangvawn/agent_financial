import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { requireDependency, startHarness } from './browser-harness.mjs'
import { installResourceProbe } from './resource-probe.mjs'

const { chromium } = requireDependency('playwright')
const output = process.env.SCENE_QA_OUTPUT || '/tmp/northstar-scene-error-paths'
await mkdir(output, { recursive: true })
const sceneRoot = process.env.SCENE_QA_OVERRIDE ||
  resolve(process.env.SCENE_QA_ROOT || process.cwd(), 'src/features/home/pages/scene')
const hashes = {}
for (const name of ['lifecycle.js', 'environment.js']) {
  hashes[name] = createHash('sha256').update(await readFile(resolve(sceneRoot, name))).digest('hex')
}
const { server, url } = await startHarness()
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const report = { sceneRoot, hashes, browser: browser.version(), cases: [] }
try {
  for (const mode of ['render', 'size']) {
    const context = await browser.newContext({
      viewport: { width: 1000, height: 760 }, reducedMotion: 'no-preference',
    })
    const errors = []
    const result = { mode }
    try {
      await context.addInitScript(installResourceProbe, mode)
      const page = await context.newPage()
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(url)
      if (mode === 'render') {
        await page.locator('[data-scene-status="ready"] canvas').waitFor({ state: 'visible' })
        await page.evaluate(() => { window.sceneProbe.failRender = true })
      }
      await page.getByText('Chế độ minh họa tĩnh').waitFor({ state: 'visible' })
      assert.equal(await page.locator('canvas').count(), 0, 'Fallback removes the failed canvas')
      assert.ok(await page.locator('.home-market-scene__fallback').isVisible(), 'Static illustration stays visible')
      await page.screenshot({ path: resolve(output, mode + '-fallback.png') })
      await page.waitForTimeout(100)
      result.before = await page.evaluate(() => window.sceneProbe.snapshot())
      await page.evaluate(() => window.sceneProbe.stimulate())
      await page.waitForTimeout(250)
      result.after = await page.evaluate(() => window.sceneProbe.snapshot())
      result.errors = errors
      console.log(JSON.stringify(result))
      assert.equal(result.before.failures, 1, 'Failure injection reaches the actual renderer exactly once')
      assert.equal(result.before.pending, 0, 'No pending scene RAF after the callback unwinds')
      assert.equal(result.after.scheduled, result.before.scheduled, 'No continuing RAF scheduling after fallback')
      assert.equal(result.after.frames, result.before.frames, 'No continuing RAF callbacks after fallback')
      assert.equal(result.after.draws, result.before.draws, 'No GPU work after fallback')
      assert.equal(result.before.observers, 0, 'Both real observers disconnected on failure')
      assert.deepEqual(result.before.listeners, { window: 0, document: 0, host: 0 }, 'All environment listeners removed')
      assert.equal(result.after.events, result.before.events, 'DOM signals cannot call disposed scene callbacks')
      assert.equal(result.after.callbacks, result.before.callbacks, 'No observer delivery after failed setup')
      assert.deepEqual(errors, [], 'No uncaught browser errors')
      result.pass = true
    } catch (error) {
      result.pass = false
      result.failure = error.message
      console.error('FAIL ' + mode + ': ' + error.message)
    } finally {
      report.cases.push(result)
      await context.close()
    }
  }
} finally {
  await browser.close()
  await server.close()
  await writeFile(resolve(output, 'error-path-results.json'), JSON.stringify(report, null, 2) + '\n')
}
console.log(JSON.stringify({ hashes, passed: report.cases.filter(item => item.pass).length, total: 2, output }))
if (report.cases.some(item => !item.pass)) process.exitCode = 1
