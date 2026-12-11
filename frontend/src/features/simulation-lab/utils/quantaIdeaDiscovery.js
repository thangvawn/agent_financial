// Five-session event study retained for replaying previously saved research.
import { compileStrategy } from './quantaStrategy.js'
export { discoverIdeas } from './quantaMechanismDiscovery.js'

const horizon = 5

function forwardObservations(bars, start) {
  const observations = []
  for (let i = Math.max(start, 20); i + horizon < bars.length; i++) {
    if (bars[i + 1].volume > 0 && bars[i + horizon].volume > 0) {
      const gross = (bars[i + horizon].close / bars[i + 1].open - 1) * 100
      observations.push({ i, gross })
    }
  }
  return observations
}

function meanReturn(observations) {
  return observations.length ? observations.reduce((sum, o) => sum + o.gross, 0) / observations.length : null
}

function measure(observations, matches) {
  const days = []
  let total = 0
  for (const { i, gross } of observations) {
    if (matches(i) && (!days.length || i - days.at(-1) >= horizon)) {
      days.push(i)
      total += gross
    }
  }
  return { days, mean: days.length ? total / days.length : null }
}

export function measureFrozenIdea(code, bars, start) {
  const strategy = compileStrategy(code, bars)
  const signals = strategy.values('enter_rule')
  const observations = forwardObservations(bars, Math.max(start, strategy.warmup))
  const { days, mean } = measure(observations, i => signals[i] === true)
  const baseline = meanReturn(observations)
  return { events: days.length, mean_pct: mean, baseline_pct: baseline, lift_pp: mean === null ? null : mean - baseline }
}
