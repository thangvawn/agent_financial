import assert from 'node:assert/strict'
import test from 'node:test'
import { discoverIdeas } from '../features/simulation-lab/utils/quantaIdeaDiscovery.js'
import { compileStrategy } from '../features/simulation-lab/utils/quantaStrategy.js'

function market(kind, length = 360) {
  let previous = 10000
  return Array.from({ length }, (_, i) => {
    const phase = i % 24
    let close = 10000
    if (kind === 'breakout') {
      const move = phase < 12 ? 0.002 * Math.sin(phase) : phase < 19 ? 0.015 * (phase - 11) : 0.1 - (phase - 19) * 0.022
      close *= 1 + move
    }
    if (kind === 'pullback') close *= 1 + i * 0.0025 + 0.045 * Math.sin(i * 2 * Math.PI / 18)
    const open = previous
    previous = close
    return { time: new Date(Date.UTC(2024, 0, i + 1)).toISOString().slice(0, 10),
      open, close, high: Math.max(open, close) * 1.002, low: Math.min(open, close) * 0.998,
      volume: phase === 12 ? 220000 : 100000 }
  })
}

test('breakout requires prior resistance and contemporaneous volume, with funded risk and scored exits', () => {
  const bars = market('breakout')
  const plan = discoverIdeas(bars)
  assert.deepEqual(discoverIdeas(bars), plan)
  const breakout = plan.ideas.find(idea => idea.family === 'volume_breakout')
  assert.ok(breakout)
  assert.ok(plan.ideas.some(idea => idea.family === 'range_reversion'))
  assert.ok(plan.examined === 6 && plan.candidates.length <= plan.examined)
  assert.ok(breakout.folds.every(fold => fold.events >= 2 && fold.lift_pp > 0 && fold.account_return_pct > 0))
  const code = plan.candidates.find(trial => trial.id === breakout.representative_id).code
  const compiled = compileStrategy(code, bars)
  assert.equal(compiled.params.stop_loss_pct, breakout.stop_pct)
  assert.equal(compiled.params.take_profit_pct, breakout.take_pct)
  assert.equal(compiled.params.position_size, breakout.size_pct)
  assert.ok(breakout.size_pct * breakout.stop_pct / 100 <= 0.65)
  const i = bars.findIndex((_, j) => compiled.signal(j)?.side === 'buy' && j > 36)
  assert.ok(i > 0)
  assert.equal(compiled.signal(i).allocation, breakout.size_pct / 100)
  const quiet = bars.slice(0, i + 1).map(b => ({ ...b }))
  quiet[i].volume = 1000
  assert.equal(compileStrategy(code, quiet).signal(i), null)
  assert.equal(compileStrategy(code, bars.slice(0, i + 1)).signal(i).side, 'buy')
  assert.ok(compiled.signal(i, { position: true, loss: breakout.stop_pct, gain: -breakout.stop_pct }).exitReasons.includes('stop_loss'))
  assert.ok(compiled.signal(i, { position: true, loss: -breakout.take_pct, gain: breakout.take_pct }).exitReasons.includes('take_profit'))
})

test('pullback trades must occur in two fit periods; a quiet second period cannot qualify', () => {
  const bars = market('pullback')
  assert.ok(discoverIdeas(bars).ideas.some(idea => idea.family === 'trend_pullback'))
  const quiet = bars.map((bar, i) => i >= 185 ? { ...bar, volume: 0 } : bar)
  const plan = discoverIdeas(quiet)
  assert.deepEqual(plan.candidates, [])
  assert.ok(plan.diagnostics.some(trial => trial.reason === 'concentrated_in_one_period'))
  assert.ok(plan.empty_message)
})

test('short or flat fit data returns an explained empty plan without placeholder candidates', () => {
  for (const bars of [[], market('flat', 32), market('flat')]) {
    const plan = discoverIdeas(bars)
    assert.equal(plan.method, 'quanta-mechanism-discovery-v2')
    assert.deepEqual(plan.ideas, [])
    assert.deepEqual(plan.candidates, [])
    assert.ok(plan.empty_message)
    if (bars.length >= 60) assert.ok(plan.diagnostics.every(trial => trial.events === 0))
  }
})

test('the configured risk budget changes sizing in the generated executable rules', () => {
  const bars = market('breakout')
  const small = discoverIdeas(bars, { riskBudgetPct: 0.25 })
  const regular = discoverIdeas(bars, { riskBudgetPct: 0.75 })
  const reduced = small.candidates.find(c => c.family === 'volume_breakout')
  const normal = regular.candidates.find(c => c.id === reduced?.id)
  assert.ok(reduced && normal)
  assert.ok(reduced.size_pct < normal.size_pct)
  assert.ok(reduced.size_pct * reduced.stop_pct / 100 <= 0.25)
  assert.equal(compileStrategy(reduced.code, bars).params.position_size, reduced.size_pct)
})
