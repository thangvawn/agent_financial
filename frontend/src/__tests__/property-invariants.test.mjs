import assert from 'node:assert/strict'
import test from 'node:test'

import { formatChange, formatMetric, priceState } from '../features/market-portfolio/services/marketHeatmapModel.js'

function makeRng(seed) {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 0x100000000
  }
}

test('property HM-02: positive metric values never format as zero or missing', () => {
  const rng = makeRng(20261204)
  const metrics = ['value', 'volume', 'market_cap']
  for (const metric of metrics) {
    for (let i = 0; i < 80; i += 1) {
      const exp = rng() * 14
      const val = Math.max(1, Math.pow(10, exp) * (0.1 + rng() * 0.9))
      const formatted = formatMetric(val, metric)
      assert.ok(!formatted.startsWith('—'), `unexpected missing marker for ${metric}=${val}: ${formatted}`)
      assert.ok(!/^0(\s|$)/.test(formatted), `positive ${metric}=${val} collapsed to zero: ${formatted}`)
    }
  }
})

test('property HM-02: tiny nonzero percentage changes retain nonzero digits and sign', () => {
  const rng = makeRng(20261205)
  for (let i = 0; i < 120; i += 1) {
    const magnitude = Math.pow(10, -5 + rng() * 2.99) // 1e-5 .. ~0.0098
    const sign = i % 2 === 0 ? 1 : -1
    const pct = sign * magnitude
    const out = formatChange(pct)
    assert.ok(out.endsWith('%'), `missing % suffix for ${pct}: ${out}`)
    assert.ok(/[1-9]/.test(out), `tiny change ${pct} lost all significant digits: ${out}`)
    if (sign > 0) assert.ok(out.startsWith('+'), `positive change ${pct} missing + sign: ${out}`)
    else assert.ok(out.startsWith('-'), `negative change ${pct} missing - sign: ${out}`)
  }
})

test('property: non-aggregate quotes with invalid price or zero volume always map to unknown state', () => {
  const rng = makeRng(20261206)
  for (let i = 0; i < 80; i += 1) {
    const pct = (rng() - 0.5) * 14
    const badPrice = i % 3 === 0 ? 0 : i % 3 === 1 ? -rng() * 100 : null
    assert.equal(priceState({ price: badPrice, change_pct: pct, volume: 1000 }), 'unknown')
    assert.equal(priceState({ price: 25 + rng() * 50, change_pct: pct, volume: 0 }), 'unknown')
  }
})
