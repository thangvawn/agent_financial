import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { Worker } from 'node:worker_threads'
import { DEFAULT_QUANTA_CODE } from '../features/simulation-lab/content/quantaStrategyPresets.js'
import { generateSyntheticOHLCV, runDeterministicBacktest } from '../features/simulation-lab/utils/quantaBacktestSimulator.js'
import { parseQuantaParams } from '../features/simulation-lab/utils/quantaParamParser.js'

test('Studio worker previews multiple drafts against the same bars and recovers from invalid DSL', async (t) => {
  const moduleUrl = new URL('../features/simulation-lab/workers/quantaPreview.js', import.meta.url)
  const adapter = `
    import { parentPort } from 'node:worker_threads'
    globalThis.self = { postMessage: message => parentPort.postMessage(message) }
    await import(${JSON.stringify(moduleUrl.href)})
    parentPort.on('message', data => self.onmessage({ data }))
  `
  const worker = new Worker(new URL('data:text/javascript,' + encodeURIComponent(adapter)))
  t.after(() => worker.terminate())
  const submit = async payload => {
    const response = once(worker, 'message')
    worker.postMessage(payload)
    return (await response)[0]
  }

  const bars = generateSyntheticOHLCV('FPT', 360)
  const options = { interval: '1d', capital: 123456789, slippageBps: 37 }
  const invalid = await submit({ bars, code: 'invalid draft', options })
  assert.ok(invalid.error)
  for (const code of [DEFAULT_QUANTA_CODE, DEFAULT_QUANTA_CODE.replace('fast_len = 21', 'fast_len = 7')]) {
    const { result, error } = await submit({ code, options })
    assert.equal(error, undefined)
    assert.ok(!('bars' in result || 'ohlc' in result))
    const expected = runDeterministicBacktest(code, parseQuantaParams(code), bars, options)
    assert.deepEqual({ ...result, bars, ohlc: bars }, expected)
  }
})
