// Learn entry conditions from the fit window only. Both the feature series and
// the eventual backtest use Quanta's own causal expression interpreter.
import { compileStrategy } from './quantaStrategy.js'

const features = [
  { id: 'impulse', name: 'Động lượng 3 phiên', expr: '(market.close / market.close[3] - 1) * 100', unit: '%' },
  { id: 'trend_gap', name: 'Độ lệch EMA20', expr: '(market.close / ema(market.close, 20) - 1) * 100', unit: '%' },
  { id: 'strength', name: 'RSI14', expr: 'rsi(market.close, 14)', unit: '' },
  { id: 'activity', name: 'Khối lượng tương đối', expr: 'market.volume / sma(market.volume, 20)', unit: '×' },
  { id: 'volatility', name: 'ATR14 trên giá', expr: 'atr(market.high, market.low, market.close, 14) / market.close * 100', unit: '%' },
  { id: 'close_range', name: 'Vị trí đóng cửa', expr: '(market.close - market.low) / (market.high - market.low) * 100', unit: '%' },
]
const horizon = 5
const minEvents = 3
const risk = { size_pct: 30, take_pct: 8, stop_pct: 4 }

function definitions(fields) {
  return fields.map(f => '  ' + f.id + ' = ' + f.expr).join('\n')
}

function quantile(sorted, q) {
  return Number(sorted[Math.floor((sorted.length - 1) * q)].toFixed(3))
}

function predicateText(p) {
  return p.field.name + ' ' + p.op + ' ' + p.cut + p.field.unit
}

function strategy(name, pair, exit) {
  const entry = pair.map(p => p.field.id + ' ' + p.op + ' ' + p.cut).join(' and ')
  const reverse = exit.op === '>' ? '<' : '>'
  return [
    'strategy "' + name + '"',
    'params:', `  position_size = ${risk.size_pct}pct in [1pct..100pct]`,
    `  take_profit_pct = ${risk.take_pct}pct in [0.1pct..100pct]`, `  stop_loss_pct = ${risk.stop_pct}pct in [0.1pct..100pct]`,
    'detect:', definitions(pair.map(p => p.field)),
    '  enter_rule = ' + entry, '  exit_rule = ' + exit.field.id + ' ' + reverse + ' ' + exit.median,
    'act:', '  when enter_rule and not position.is_long:', '    enter long with wnav position_size',
    '  when position.is_long and (exit_rule or gain >= take_profit_pct or loss >= stop_loss_pct):',
    '    close long',
  ].join('\n')
}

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

export function discoverIdeas(bars) {
  const probe = compileStrategy('detect:\n' + definitions(features) +
    '\nact:\n  when true:\n    enter long with wnav 1pct\n  when true:\n    close long', bars)
  // A signal at close i can only be entered at open i+1. Every feature shares
  // the same post-warmup baseline and every label ends inside the fit window.
  const observations = forwardObservations(bars, 20)
  const predicates = []
  for (const field of features) {
    const values = probe.values(field.id)
    const sorted = observations.map(o => values[o.i]).filter(Number.isFinite).sort((a, b) => a - b)
    if (!sorted.length || sorted[0] === sorted.at(-1)) continue
    for (const [op, pct] of [['<', .33], ['>', .67]]) {
      const cut = quantile(sorted, pct)
      const matches = new Set(observations.filter(({ i }) =>
        Number.isFinite(values[i]) && (op === '>' ? values[i] > cut : values[i] < cut)).map(o => o.i))
      predicates.push({ field, op, cut, median: quantile(sorted, .5), matches })
    }
  }

  const baseline = meanReturn(observations)
  const pool = []
  let examined = 0
  for (let a = 0; a < predicates.length; a++) {
    for (const b of predicates.slice(a + 1)) {
      const first = predicates[a]
      if (first.field === b.field) continue
      examined++
      const { days, mean } = measure(observations, i => first.matches.has(i) && b.matches.has(i))
      if (days.length < minEvents) continue
      const lift = mean - baseline
      if (lift <= 0) continue
      pool.push({ pair: [first, b], days, mean, lift, score: lift * days.length / (days.length + minEvents) })
    }
  }
  pool.sort((a, b) => b.score - a.score || b.days.length - a.days.length)
  const ideas = [], candidates = [], usedFamilies = new Set(), usedSignals = new Set()
  for (const rule of pool) {
    const family = rule.pair.map(p => p.field.id).join('_')
    const signals = rule.days.join(',')
    if (usedFamilies.has(family) || usedSignals.has(signals)) continue
    usedFamilies.add(family)
    usedSignals.add(signals)
    const name = rule.pair.map(p => p.field.name + (p.op === '>' ? ' cao' : ' thấp')).join(' + ')
    const entry = rule.pair.map(predicateText).join(' và ')
    ideas.push({ family, name, entry, hypothesis: 'Khi ' + entry + ', lợi suất 5 phiên sau tín hiệu có thể cao hơn mức nền của mã.',
      events: rule.days.length, mean_pct: rule.mean, lift_pp: rule.lift })
    for (const exit of rule.pair) {
      const id = family + '-exit-' + exit.field.id
      const title = name + ' · thoát ' + exit.field.name
      const exitRule = exit.field.name + ' ' + (exit.op === '>' ? '<' : '>') + ' ' + exit.median + exit.field.unit
      candidates.push({ id, family, name: title, exit_rule: exitRule, code: strategy(title, rule.pair, exit) })
    }
    if (ideas.length === 3) break
  }
  return { method: 'quanta-rule-discovery-v1', fit_from: bars[0].time, fit_to: bars.at(-1).time,
    ...risk, horizon, min_events: minEvents, examined, baseline_pct: baseline, ideas, candidates }
}
