import { explicitCrossStrategy, quantRuleIntent } from './quantaChatRules.js'
import { discoverIdeas } from './quantaIdeaDiscovery.js'
import { evaluateResearch } from './quantaResearch.js'
import { readFileSync } from 'node:fs'
import { compileStrategy } from './quantaStrategy.js'
import { advanceAccount } from './quantaExecution.js'
import { runQuantaSimulation } from './quantaBacktestSimulator.js'

try {
  const task = JSON.parse(readFileSync(0, 'utf8'))
  const { code, bars, slippageBps, dailyV2 = true } = task
  if (task.mode === 'chat_rule') {
    const strategy = explicitCrossStrategy(task.prompt)
    if (strategy) compileStrategy(strategy.suggested_dsl, [])
    process.stdout.write(JSON.stringify({ intent: quantRuleIntent(task.prompt), strategy }))
  } else if (task.mode === 'discover_ideas') {
    process.stdout.write(JSON.stringify(discoverIdeas(bars, { capital: task.capital, slippageBps, riskBudgetPct: task.riskBudgetPct })))
  } else if (['research_plan', 'research_dev', 'research_holdout'].includes(task.mode)) {
    process.stdout.write(JSON.stringify(evaluateResearch(task)))
  } else if (task.mode === 'validate') {
    const probe = [1, 2].map((n) => ({ time: n, open: 1, high: 1, low: 1, close: 1, volume: 0 }))
    const { warmup } = compileStrategy(code, probe)
    process.stdout.write(JSON.stringify({ warmup }))
  } else if (task.mode === 'backtest') {
    const r = runQuantaSimulation({ code, bars, capital: task.capital, slippageBps, dailyV2, evaluationStart: task.evaluationStart ?? 0 })
    const { ohlc, bars: inputBars, ...result } = r
    process.stdout.write(JSON.stringify(result))
  } else if (task.mode === 'open') {
    const account = task.account
    const { events, equity } = advanceAccount(account, task.bar, task.index, null, {
      trading: false,
      openingOnly: true, dailyV2,
      slippageBps,
    })
    account.lastOpen = { time: task.bar.time, price: task.bar.open, equity }
    process.stdout.write(JSON.stringify({ account, events }))
  } else if (task.mode === 'advance') {
    const strategy = compileStrategy(code, bars)
    const account = task.account
    delete account.lastOpen
    const events = [],
      curve = []
    let ended = false
    for (let i = task.startIndex; i < bars.length; i++) {
      const bar = bars[i]
      const trading = task.status === 'running' && bar.time > task.signalAfter
      const step = advanceAccount(account, bar, i, strategy, { trading, slippageBps, dailyV2 })
      events.push(...step.events)
      curve.push({ time: bar.time, equity: step.equity, price: bar.close })
      if (task.status === 'closing' && !account.position) {
        ended = true
        break
      }
    }
    process.stdout.write(JSON.stringify({ account, events, curve, ended }))
  } else {
    throw new Error('Unknown execution mode')
  }
} catch (err) {
  process.stderr.write(String(err.message).slice(0, 700))
  process.exitCode = 1
}
