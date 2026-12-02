import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { requireDependency, startHarness } from './browser-harness.mjs'

const { chromium } = requireDependency('playwright')
const output = process.env.SCENE_QA_OUTPUT || '/tmp/northstar-scene-qa'
await mkdir(output, { recursive: true })
const { server, url } = await startHarness()
const browser = await chromium.launch()
const errors = []
try {
  const context = await browser.newContext({ viewport: { width: 1000, height: 760 }, deviceScaleFactor: 3, reducedMotion: 'no-preference' })
  await context.addInitScript(() => {
    window.sceneDraws = 0
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const original = WebGL2RenderingContext.prototype[name]
      WebGL2RenderingContext.prototype[name] = function (...args) {
        window.sceneDraws += 1
        return original.apply(this, args)
      }
    }
  })
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(url)
  const canvas = page.locator('.qa-scene canvas')
  await canvas.waitFor({ state: 'visible', timeout: 10000 })
  const dimensions = await canvas.evaluate(node => ({ width: node.width, height: node.height, css: node.clientWidth }))
  assert.ok(dimensions.width <= dimensions.css * 1.5, 'DPR is capped at 1.5')
  assert.ok(dimensions.width > 500 && dimensions.height > 500, 'Canvas fills its parent')
  assert.ok(await canvas.evaluate(node => {
    const gl = node.getContext('webgl2')
    return gl instanceof WebGL2RenderingContext && !gl.isContextLost()
  }), 'Scene uses a real live WebGL2 context')
  let draws = await page.evaluate(() => window.sceneDraws)
  await page.waitForFunction(previous => window.sceneDraws > previous, draws, { timeout: 10000 })
  assert.ok(await page.evaluate(() => window.sceneDraws) > draws, 'Animation starts automatically')
  assert.equal(await page.locator('.home-market-scene__motion').count(), 0, 'No manual motion toggle button rendered')
  await page.screenshot({ path: resolve(output, 'dark-desktop.png') })
  const initialFrame = await canvas.screenshot()
  await page.evaluate(() => window.mountScene('HPG'))
  await page.waitForTimeout(200)
  assert.notDeepEqual(await canvas.screenshot(), initialFrame, 'Ticker changes update the visible accent')
  const identity = await canvas.elementHandle()
  await page.evaluate(() => window.mountScene('VCB', 'light'))
  await page.waitForTimeout(200)
  assert.ok(await identity.evaluate(node => node.isConnected), 'Theme/ticker updates reuse the canvas')
  await page.screenshot({ path: resolve(output, 'light-desktop.png') })
  await page.evaluate(() => window.scrollTo(0, 1100))
  // IntersectionObserver delivery and the last submitted GPU frame are async.
  // Wait for an actual idle window, then verify no work resumes afterwards.
  await page.waitForFunction(() => {
    if (document.querySelector('.qa-scene canvas').getBoundingClientRect().bottom > 0) return false
    const now = performance.now()
    const sample = window.sceneIdleSample
    if (!sample || sample.draws !== window.sceneDraws) {
      window.sceneIdleSample = { draws: window.sceneDraws, since: now }
      return false
    }
    return now - sample.since > 350
  }, null, { timeout: 5000 })
  draws = await page.evaluate(() => window.sceneDraws)
  await page.waitForTimeout(250)
  assert.equal(await page.evaluate(() => window.sceneDraws), draws, 'Offscreen scene stops rendering')
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(200)
  assert.ok(await page.evaluate(() => window.sceneDraws) > draws, 'Returning onscreen resumes motion')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(150)
  draws = await page.evaluate(() => window.sceneDraws)
  await page.waitForTimeout(250)
  assert.equal(await page.evaluate(() => window.sceneDraws), draws, 'Reduced motion renders a static frame')
  assert.equal(await page.getByRole('button', { name: /chuyển động/ }).count(), 0, 'Reduced motion does not offer a misleading play control')
  await page.setViewportSize({ width: 360, height: 720 })
  await page.waitForTimeout(150)
  assert.ok((await canvas.boundingBox()).width <= 360, 'Mobile canvas fits the viewport')
  await page.screenshot({ path: resolve(output, 'mobile.png') })
  await page.evaluate(() => window.unmountScene())
  await page.waitForTimeout(200)
  assert.equal(await canvas.count(), 0, 'Unmount removes the canvas')
  assert.ok(await identity.evaluate(node => node.getContext('webgl2').isContextLost()), 'Unmount releases the WebGL context')
  draws = await page.evaluate(() => window.sceneDraws)
  await page.waitForTimeout(200)
  assert.equal(await page.evaluate(() => window.sceneDraws), draws, 'Unmount leaves no rendering loop')
  await page.evaluate(() => window.mountScene())
  await canvas.waitFor({ state: 'visible' })
  await canvas.evaluate(node => node.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await page.getByText('Chế độ minh họa tĩnh').waitFor({ state: 'visible' })
  await page.screenshot({ path: resolve(output, 'context-loss.png') })
  const fallback = await browser.newContext()
  await fallback.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind.startsWith('webgl') ? null : original.call(this, kind, ...args)
    }
  })
  const fallbackPage = await fallback.newPage()
  fallbackPage.on('pageerror', error => errors.push(error.message))
  await fallbackPage.goto(url)
  await fallbackPage.getByText('Chế độ minh họa tĩnh').waitFor({ state: 'visible' })
  assert.equal(await fallbackPage.locator('canvas').count(), 0, 'Unavailable WebGL leaves a visible fallback without a broken canvas')
  assert.deepEqual(errors, [], 'No uncaught browser errors')
  console.log('PASS: real WebGL, auto motion, pause, ticker/theme updates, DPR, offscreen, reduced motion, resize, teardown, context loss and unavailable-WebGL fallback.')
  console.log(`Artifacts: ${output}`)
} finally {
  await browser.close()
  await server.close()
}
