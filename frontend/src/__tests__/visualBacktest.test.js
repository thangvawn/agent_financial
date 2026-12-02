import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_RULES, VISUAL_MODELS, visualBacktestCode } from '../features/simulation-lab/utils/visualBacktest.js'
import { runQuantaSimulation, generateSyntheticOHLCV } from '../features/simulation-lab/utils/quantaBacktestSimulator.js'

describe('Visual backtest designer and the Quanta execution engine', () => {
  for (const model of Object.keys(VISUAL_MODELS)) {
    it('executes ' + model + ' and renders its configured indicators', () => {
      const code = visualBacktestCode(model, DEFAULT_RULES)
      const r = runQuantaSimulation({ code, bars: generateSyntheticOHLCV('FPT', 250) })
      assert.ok(Number.isFinite(r.metrics.finalEquity))
      const titles = r.plots.map(plot => plot.title)
      assert.deepEqual(titles, {
        ema_cross: ['EMA nhanh', 'EMA chậm'],
        rsi_reversion: ['RSI'],
        bb_breakout: ['Bollinger upper', 'Bollinger middle', 'Bollinger lower'],
      }[model])
    })
  }
  it('rejects reversed EMA periods and RSI thresholds before submission', () => {
    assert.throws(() => visualBacktestCode('ema_cross', { ...DEFAULT_RULES, fast: 40 }), /EMA nhanh/)
    assert.throws(() => visualBacktestCode('rsi_reversion', { ...DEFAULT_RULES, oversold: 80 }), /quá bán/)
  })
})
