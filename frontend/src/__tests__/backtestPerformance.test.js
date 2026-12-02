import test from 'node:test'
import assert from 'node:assert/strict'
import { runQuantaSimulation } from '../features/simulation-lab/utils/quantaBacktestSimulator.js'
import { drawdownHistory } from '../features/simulation-lab/utils/quantaDrawdown.js'
import { backtestReport, pct } from '../features/simulation-lab/utils/backtestReport.js'

const strategy = `strategy "Report"
params:
  take_profit_pct = 8
detect:
  c = market.close
act:
  when not position.is_long:
    enter long with wnav 50pct
  when position.is_long and (gain >= take_profit_pct or c < 99):
    close long`

function prices(values) {
  return values.map(([open, close], i) => ({
    time: '2025-01-' + String(i + 2).padStart(2, '0'),
    open,
    close,
    high: Math.max(open, close),
    low: Math.min(open, close),
    volume: 100000,
  }))
}

test('drawdown records the last peak, deepest trough and first subsequent recovery', () => {
  const curve = [100, 125, 125, 100, 90, 110, 125, 122].map((equity, time) => ({ equity, time }))
  const d = drawdownHistory(curve, 100)
  assert.deepEqual([d.from, d.trough, d.recovered, d.worst], [2, 4, 6, 28])
  assert.equal(d.series[4].value, -28)
  assert.equal(drawdownHistory(curve.slice(0, 6), 100).recovered, null)
  assert.equal(pct(-0), '0%')
})
test('a true TP at the signal close survives T+2 and a losing exit fill', () => {
  const bars = prices([
    [100, 100],
    [100, 100],
    [100, 100],
    [100, 110],
    [95, 96],
    [90, 91],
    [89, 90],
  ])
  const run = runQuantaSimulation({ code: strategy, bars })
  const t = run.trades[0]
  assert.ok(t.pnl < 0)
  assert.equal(t.exitSignal, bars[3].time)
  assert.equal(t.exitDate, bars[6].time)
  assert.deepEqual(t.exitReasons, ['take_profit'])
  const r = backtestReport(run)
  assert.deepEqual([r.target, r.targetHits, r.wins, r.losses], ['8%', 1, 0, 1])
  assert.equal(r.fees, t.entryFee + t.exitFee)
})
test('an unused positive TP branch does not classify a winning gap as TP', () => {
  const bars = prices([
    [100, 100],
    [100, 100],
    [100, 100],
    [100, 97],
    [99, 98],
    [115, 115],
    [114, 114],
  ])
  const run = runQuantaSimulation({ code: strategy, bars })
  assert.ok(run.trades[0].pnl > 0)
  assert.deepEqual(run.trades[0].exitReasons, ['rule'])
  assert.equal(backtestReport(run).targetHits, 0)
})
test('an explicit TP exit tag represents a signal rule without inventing a percentage', () => {
  const bars = prices([
    [100, 100],
    [100, 100],
    [100, 100],
    [100, 97],
    [99, 98],
    [115, 115],
    [114, 114],
  ])
  const code = strategy
    .replace('(gain >= take_profit_pct or c < 99)', 'c < 99')
    .replace('close long', 'close long tag "TP"')
  const r = backtestReport(runQuantaSimulation({ code, bars }))
  assert.deepEqual([r.target, r.targetHits], ['Theo tín hiệu', 1])
})
test('old runs keep unknown exits; breakeven and open-position fees remain separate', () => {
  const r = backtestReport({
    equityCurve: [{ time: 1, equity: 1000, benchmark: 1000 }],
    trades: [{ pnl: 0, entryFee: 2, exitFee: 3 }],
    openPosition: { cost: 101, shares: 1, entryPrice: 100 },
  })
  assert.deepEqual([r.flat, r.losses, r.unknownExits, r.policyKnown, r.fees], [1, 0, 1, false, 6])
})
test('a flat run has no defined Sharpe, profit factor or trade expectancy', () => {
  const r = runQuantaSimulation({
    code: strategy.replace('when not position.is_long:', 'when c > 200:'),
    bars: prices(Array(7).fill([100, 100])),
  })
  assert.equal(r.metrics.sharpeRatio, null)
  const report = backtestReport(r)
  assert.deepEqual([report.closed, report.factor, report.expectancy, report.dd.worst], [0, '—', null, 0])
})

test('daily fills wait through zero volume and through the morning of T+2', () => {
  const bars = prices([[100,100],[100,100],[100,100],[100,100],[101,110],[105,106],[102,100],[101,100],[99,100]])
  bars[3].volume = 0
  bars[7].volume = 0
  const result = runQuantaSimulation({code:strategy, bars})
  const trade = result.trades[0]
  assert.equal(trade.entryDate, bars[4].time)
  assert.equal(trade.exitSignal, bars[4].time)
  assert.equal(trade.exitDate, bars[8].time)
  assert.equal(trade.exitPrice, 99)
})
