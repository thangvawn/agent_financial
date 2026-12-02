import assert from 'node:assert/strict'
import test from 'node:test'
import { measureFrozenIdea } from '../features/simulation-lab/utils/quantaIdeaDiscovery.js'

test('frozen event study uses next open, disjoint five-bar windows and only forward labels inside the evaluated period', () => {
  const bars = Array.from({ length: 33 }, (_, i) => ({
    time: i, open: 100, close: 100, high: 125, low: 95, volume: 1000,
  }))
  bars[21].close = 110 // prior-window signal
  bars[22].close = 105 // entry at open 23, exit at close 27: +10%
  bars[23].close = 108 // overlaps the observation at 22
  bars[27].close = 110 // entry at open 28, exit at close 32: +20%
  bars[32].close = 120 // no forward window
  const code = 'detect:\n  enter_rule = market.close > 104\nact:\n  when enter_rule:\n    enter long with wnav 30pct\n  when true:\n    close long'
  const result = measureFrozenIdea(code, bars, 22)
  assert.equal(result.events, 2)
  assert.ok(Math.abs(result.mean_pct - 15) < 1e-8)
  assert.ok(Math.abs(result.baseline_pct - 5) < 1e-8)
  assert.ok(Math.abs(result.lift_pp - 10) < 1e-8)
  assert.deepEqual(measureFrozenIdea(code, bars, 32), { events:0, mean_pct:null, baseline_pct:null, lift_pp:null })
})
