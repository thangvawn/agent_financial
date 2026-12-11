import { measureFrozenIdea } from './quantaIdeaDiscovery.js'
import { runQuantaSimulation } from './quantaBacktestSimulator.js'
import { DEFAULT_RULES, visualBacktestCode } from './quantaVisualBacktest.js'

function compileTemplate(candidate) {
  const { family, params, name } = candidate
  const model = family === 'rsi' ? 'rsi_reversion' : 'ema_cross'
  const rules = { ...DEFAULT_RULES, ...params, volumeFilter: family === 'ema_volume' }
  return visualBacktestCode(model, rules).replace(/^strategy "[^"]+"/, () => 'strategy "' + name + '"')
}

function benchmarkReturn(task, sizePct, start) {
  // Buy once at the next tradable open, using the same lot rounding, fees,
  // slippage and end-of-window mark as the strategy's open positions.
  const code = [
    'act:', '  when true:', `    enter long with wnav ${sizePct}pct`,
    '  when false:', '    close long',
  ].join('\n')
  return runQuantaSimulation({
    code, bars: task.bars, evaluationStart: start,
    capital: task.capital, slippageBps: task.slippageBps,
  }).metrics.totalReturnPct
}

function validateMechanism(task, run, validation, benchmark) {
  const { validationPolicy: policy, validationStart: start, bars, capital } = task
  const width = bars.length - start
  const windows = Array.from({ length: policy.window_count }, (_, index) => {
    const from = start + Math.floor(width * index / policy.window_count)
    const end = start + Math.floor(width * (index + 1) / policy.window_count)
    // Keep the full warm-up prefix for indicators. The simulator opens a fresh
    // account at "from", so neither positions nor pending orders cross folds.
    const { metrics } = run(bars.slice(0, end), from)
    return { from: bars[from].time, to: bars[end - 1].time,
      bar_count: end - from, closed_trades: metrics.totalTrades, net_return_pct: metrics.totalReturnPct }
  })
  const stressSlippage = task.slippageBps + policy.extra_slippage_bps
  const stress = run(bars, start, stressSlippage)
  const realized = validation.trades.reduce((sum, trade) => sum + trade.pnl, 0)
  const bestProfit = validation.trades.reduce((best, trade) => Math.max(best, trade.pnl), 0)
  const stressRealized = stress.trades.reduce((sum, trade) => sum + trade.pnl, 0)
  const net = validation.metrics.totalReturnPct
  const hurdleBase = Math.max(policy.cash_return_pct, benchmark)
  const excess = net - hurdleBase
  const failures = []
  if (validation.trades.length < policy.min_closed_trades) failures.push('closed_trades')
  if (excess < policy.min_excess_pp) failures.push('economic_hurdle')
  if (!windows.every(w => w.closed_trades > 0 && w.net_return_pct > 0)) failures.push('stable_windows')
  if (realized <= bestProfit) failures.push('realized_without_best')
  if (stress.metrics.totalReturnPct <= 0 || stressRealized <= 0) failures.push('adverse_slippage')
  return {
    passed: failures.length === 0, failed_checks: failures, windows,
    net_return_pct: net, closed_trades: validation.trades.length,
    benchmark_return_pct: benchmark, required_return_pct: hurdleBase + policy.min_excess_pp,
    excess_pp: excess, realized_without_best_pct: 100 * (realized - bestProfit) / capital,
    stress_slippage_bps: stressSlippage, stress_return_pct: stress.metrics.totalReturnPct,
    stress_realized_pct: 100 * stressRealized / capital,
  }
}

export function evaluateResearch(task) {
  if (task.mode === 'research_plan') {
    return task.candidates.map(candidate => ({ ...candidate, code: compileTemplate(candidate) }))
  }
  const benchmarksBySize = new Map()
  return task.candidates.map(candidate => {
    const code = candidate.code
    const run = (bars, evaluationStart, slippageBps = task.slippageBps) => runQuantaSimulation({
      code, bars, evaluationStart, capital: task.capital, slippageBps,
    })
    if (task.mode === 'research_dev') {
      const fit = run(task.bars.slice(0, task.fitEnd), 0)
      const validation = run(task.bars, task.validationStart)
      const trial = { id: candidate.id, fit: fit.metrics, validation: validation.metrics }
      if (task.validationPolicy) {
        const size = candidate.size_pct
        if (!benchmarksBySize.has(size)) benchmarksBySize.set(size, benchmarkReturn(task, size, task.validationStart))
        trial.validation_checks = {
          benchmark_size_pct: size, ...validateMechanism(task, run, validation, benchmarksBySize.get(size)),
        }
      }
      if (task.measureIdeas) trial.event_study = measureFrozenIdea(code, task.bars, task.validationStart)
      return trial
    }
    const { ohlc: _ohlc, bars: _bars, ...result } = run(task.bars, task.evaluationStart)
    const finalist = { id: candidate.id, code, result }
    if (task.validationPolicy) finalist.benchmark_return_pct = benchmarkReturn(task, candidate.size_pct, task.evaluationStart)
    if (task.measureIdeas) finalist.event_study = measureFrozenIdea(code, task.bars, task.evaluationStart)
    return finalist
  })
}
