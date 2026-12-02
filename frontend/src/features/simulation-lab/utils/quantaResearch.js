import { measureFrozenIdea } from './quantaIdeaDiscovery.js'
import { runQuantaSimulation } from './quantaBacktestSimulator.js'
import { DEFAULT_RULES, visualBacktestCode } from './quantaVisualBacktest.js'

function compileTemplate(candidate) {
  const { family, params, name } = candidate
  const model = family === 'rsi' ? 'rsi_reversion' : 'ema_cross'
  const rules = { ...DEFAULT_RULES, ...params, volumeFilter: family === 'ema_volume' }
  return visualBacktestCode(model, rules).replace(/^strategy "[^"]+"/, () => 'strategy "' + name + '"')
}

export function evaluateResearch(task) {
  if (task.mode === 'research_plan') {
    return task.candidates.map(candidate => ({ ...candidate, code: compileTemplate(candidate) }))
  }
  return task.candidates.map(candidate => {
    const code = candidate.code
    const run = (bars, evaluationStart) => runQuantaSimulation({
      code, bars, evaluationStart, capital: task.capital, slippageBps: task.slippageBps,
    })
    if (task.mode === 'research_dev') {
      const fit = run(task.bars.slice(0, task.fitEnd), 0)
      const validation = run(task.bars, task.validationStart)
      const trial = { id: candidate.id, fit: fit.metrics, validation: validation.metrics }
      if (task.measureIdeas) trial.event_study = measureFrozenIdea(code, task.bars, task.validationStart)
      return trial
    }
    const { ohlc: _ohlc, bars: _bars, ...result } = run(task.bars, task.evaluationStart)
    const finalist = { id: candidate.id, code, result }
    if (task.measureIdeas) finalist.event_study = measureFrozenIdea(code, task.bars, task.evaluationStart)
    return finalist
  })
}
