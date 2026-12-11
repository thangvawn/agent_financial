import { compileStrategy } from './quantaStrategy.js'
import { advanceAccount, newAccount, BUY_FEE, SELL_FEE } from './quantaExecution.js'
import { atr } from './quantaIndicators.js'

const MIN_EVENTS = 6
const CALIBRATION_BARS = 36
const clamp = (value, lo, hi) => Math.max(lo, Math.min(value, hi))
const round = value => Number(value.toFixed(2))
const mean = values => values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null

function percentile(values, q) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b)
  return sorted.length ? sorted[Math.floor((sorted.length - 1) * q)] : null
}

function calibrate(bars) {
  // Freeze magnitude and volume thresholds before the two scored segments.
  const close = bars.map(b => b.close)
  const ranges = atr(bars.map(b => b.high), bars.map(b => b.low), close, 14)
  const atrPct = percentile(ranges.map((r, i) => r === null ? null : 100 * r / close[i]), 0.5)
  const ratios = []
  for (let i = 15; i < bars.length; i++) {
    const previous = mean(bars.slice(i - 15, i).map(b => b.volume))
    if (previous > 0) ratios.push(bars[i].volume / previous)
  }
  return { atrPct, volumeRatio: round(clamp(percentile(ratios, 0.7) ?? 1.15, 1.05, 1.6)) }
}

function mechanisms({ atrPct, volumeRatio }) {
  return [
    {
      family: 'trend_pullback', name: 'Hồi phục sau nhịp điều chỉnh', regime: 'Xu hướng tăng',
      rationale: 'Trong xu hướng tăng, một nhịp điều chỉnh về EMA ngắn có thể thu hút lực mua trở lại.',
      entry: 'EMA24 đi lên, giá trên EMA24, đáy phiên trước chạm EMA8 và giá đóng cửa vượt EMA8 và cao hơn giá đóng cửa phiên trước.',
      definitions: ['slow = ema(market.close, 24)', 'fast = ema(market.close, 8)',
        'enter_rule = slow > slow[4] and market.close > slow and market.low[1] <= fast[1] and market.close > fast and market.close > market.close[1]'],
      exits: [['fast', 'Giá đóng cửa mất EMA8', 'market.close < fast'], ['slow', 'Giá đóng cửa mất EMA24', 'market.close < slow']],
      stop: clamp(atrPct * 1.5, 2, 6), reward: 1.8, budget: 0.75,
    },
    {
      family: 'volume_breakout', name: 'Vượt đỉnh có khối lượng xác nhận', regime: 'Mở rộng biên độ',
      rationale: 'Giá vượt vùng cung cũ cùng khối lượng cao hơn thường lệ có thể báo hiệu nhu cầu mua tiếp diễn.',
      entry: `Giá đóng cửa vượt đỉnh 12 phiên trước, nằm ở nửa trên biên độ ngày và khối lượng đạt ít nhất ${volumeRatio} lần trung bình 15 phiên trước.`,
      definitions: ['channel = donchian(market.high, market.low, 12)', 'fast = ema(market.close, 8)',
        'floor_line = donchian(market.high, market.low, 5)', 'vol_avg = sma(market.volume, 15)',
        `enter_rule = market.close > channel.upper[1] and market.close >= (market.high + market.low) / 2 and vol_avg[1] > 0 and market.volume >= vol_avg[1] * ${volumeRatio}`],
      exits: [['ema', 'Giá đóng cửa mất EMA8', 'market.close < fast'], ['floor', 'Giá đóng cửa thủng đáy 5 phiên trước', 'market.close < floor_line.lower[1]']],
      stop: clamp(atrPct * 1.8, 2.5, 7), reward: 2.2, budget: 0.65,
    },
    {
      family: 'range_reversion', name: 'Bật lại từ dải dưới', regime: 'Đi ngang',
      rationale: 'Khi đường trung bình dài hạn ít thay đổi, giá bật lên sau khi chạm dải dưới có thể quay về vùng giá trung bình.',
      entry: 'Biến động EMA24 trong 5 phiên dưới một ATR14, giá chạm dải Bollinger dưới ở một trong hai phiên trước rồi đóng cửa tăng dưới đường giữa.',
      definitions: ['slow = ema(market.close, 24)', 'range_atr = atr(market.high, market.low, market.close, 14)',
        'band = bbands(market.close, 14, 1.4)', 'drift = slow - slow[5]',
        'enter_rule = drift < range_atr and drift > -range_atr and (market.low[1] <= band.lower[1] or market.low[2] <= band.lower[2]) and market.close > market.close[1] and market.close < band.middle'],
      exits: [['mean', 'Giá trở lại đường giữa hoặc mất dải dưới', 'market.close >= band.middle or market.close < band.lower'],
        ['upper', 'Giá chạm dải trên hoặc mất dải dưới', 'market.close >= band.upper or market.close < band.lower']],
      stop: clamp(atrPct * 1.1, 1.5, 5), reward: 1.5, budget: 0.55,
    },
  ]
}

function riskFor(rule, riskBudgetPct) {
  const stop_pct = round(rule.stop)
  return { stop_pct, take_pct: round(stop_pct * rule.reward),
    size_pct: Math.min(35, Math.floor(100 * riskBudgetPct * rule.budget / (0.75 * stop_pct))) }
}

function candidate(rule, [suffix, exit, expression], risk) {
  const name = rule.name + ' · ' + exit
  const code = [
    `strategy "${name}"`, 'params:', `  position_size = ${risk.size_pct}pct in [1pct..35pct]`,
    `  stop_loss_pct = ${risk.stop_pct}pct in [1pct..7pct]`, `  take_profit_pct = ${risk.take_pct}pct in [1pct..16pct]`,
    'detect:', ...rule.definitions.map(line => '  ' + line), '  exit_rule = ' + expression,
    'act:', '  when enter_rule and market.volume > 0 and not position.is_long:', '    enter long with wnav position_size',
    '  when position.is_long and (loss >= stop_loss_pct or gain >= take_profit_pct or exit_rule):', '    close long',
  ].join('\n')
  return { id: rule.family + '-' + suffix, family: rule.family, name, exit_rule: exit, ...risk, code }
}

function fitSegment(bars, strategy, start, end, { capital, slippageBps }) {
  // Two independent cash accounts. Pending orders and positions never cross a fold.
  const account = newAccount(capital)
  let equity = capital
  const fills = []
  const baselines = new Map()
  for (let i = start; i < end; i++) {
    const step = advanceAccount(account, bars[i], i, strategy, { slippageBps })
    equity = step.equity
    const trade = step.trade
    if (!trade) continue
    const duration = trade.barsHeld
    if (!baselines.has(duration)) {
      const net = []
      const slip = slippageBps / 10000
      for (let j = start + 1; j + duration < end; j++) {
        const entry = bars[j], exit = bars[j + duration]
        if (entry.volume > 0 && exit.volume > 0) {
          net.push(100 * (exit.open * (1 - slip) * (1 - SELL_FEE) /
            (entry.open * (1 + slip) * (1 + BUY_FEE)) - 1))
        }
      }
      baselines.set(duration, mean(net))
    }
    fills.push({ net: trade.retPct, lift: trade.retPct - baselines.get(duration) })
  }
  return { from: bars[start].time, to: bars[end - 1].time, events: fills.length,
    mean_pct: mean(fills.map(f => f.net)), lift_pp: mean(fills.map(f => f.lift)),
    account_return_pct: 100 * (equity / capital - 1), open_position: Boolean(account.position) }
}

function evidence(code, bars, start, split, execution) {
  const compiled = compileStrategy(code, bars)
  const folds = [fitSegment(bars, compiled, start, split, execution), fitSegment(bars, compiled, split, bars.length, execution)]
  const events = folds.reduce((sum, f) => sum + f.events, 0)
  const weighted = key => events ? folds.reduce((sum, f) => sum + (f[key] ?? 0) * f.events, 0) / events : null
  const mean_pct = weighted('mean_pct'), lift_pp = weighted('lift_pp')
  const conservativeLift = Math.min(...folds.map(f => f.lift_pp ?? 0))
  let reason = null
  if (events < MIN_EVENTS) reason = 'insufficient_closed_trades'
  else if (folds.some(f => f.events < 2)) reason = 'concentrated_in_one_period'
  else if (folds.some(f => f.mean_pct <= 0 || f.account_return_pct <= 0)) reason = 'nonpositive_period_return'
  else if (conservativeLift <= 0) reason = 'nonpositive_period_lift'
  return { events, mean_pct, lift_pp, folds, reason,
    score: reason ? null : (0.5 * conservativeLift + 0.5 * lift_pp) * events / (events + MIN_EVENTS) }
}

export function discoverIdeas(bars, { capital = 100_000_000, slippageBps = 5, riskBudgetPct = 0.75 } = {}) {
  const plan = { method: 'quanta-mechanism-discovery-v2', fit_from: bars[0]?.time ?? null,
    fit_to: bars.at(-1)?.time ?? null, horizon: 5, min_events: MIN_EVENTS, examined: 0,
    evidence_basis: 'closed_trades_net_matched_duration', fit_capital: capital, fit_slippage_bps: slippageBps, risk_budget_pct: riskBudgetPct,
    ideas: [], candidates: [], diagnostics: [], empty_reason: null }
  if (bars.length < CALIBRATION_BARS + 24) {
    plan.empty_reason = 'insufficient_fit_bars'
    plan.empty_message = 'Cần ít nhất 60 nến huấn luyện để hiệu chỉnh tham số và đánh giá hai giai đoạn.'
    return plan
  }
  const calibration = calibrate(bars.slice(0, CALIBRATION_BARS))
  plan.calibration_to = bars[CALIBRATION_BARS - 1].time
  const split = Math.floor((CALIBRATION_BARS + bars.length) / 2)
  for (const rule of mechanisms(calibration)) {
    const risk = riskFor(rule, riskBudgetPct)
    const eligible = []
    for (const exit of rule.exits) {
      const trial = candidate(rule, exit, risk)
      const fit = evidence(trial.code, bars, CALIBRATION_BARS, split, { capital, slippageBps })
      plan.examined++
      plan.diagnostics.push({ id: trial.id, name: trial.name, entry: rule.entry, exit_rule: exit[1], family: rule.family,
        ...(fit.reason ? { code: trial.code, ...risk } : {}), ...fit })
      if (!fit.reason) eligible.push({ trial, fit })
    }
    eligible.sort((a, b) => b.fit.score - a.fit.score)
    if (!eligible.length) continue
    const { fit, trial } = eligible[0]
    plan.ideas.push({ family: rule.family, name: rule.name, hypothesis: rule.rationale, rationale: rule.rationale,
      regime: rule.regime, entry: rule.entry, ...risk, events: fit.events, mean_pct: fit.mean_pct,
      baseline_pct: fit.mean_pct - fit.lift_pp, lift_pp: fit.lift_pp, folds: fit.folds, score: fit.score,
      representative_id: trial.id })
    plan.candidates.push(...eligible.map(item => item.trial))
  }
  if (!plan.ideas.length) {
    plan.empty_reason = 'no_mechanism_passed_fit'
    const maxTrades = Math.max(...plan.diagnostics.map(trial => trial.events))
    plan.empty_message = maxTrades < MIN_EVENTS
      ? `Biến thể có nhiều giao dịch nhất đóng được ${maxTrades}/${MIN_EVENTS} lệnh cần thiết trong hai giai đoạn huấn luyện.`
      : 'Chưa có biến thể đạt đủ giao dịch, lợi suất ròng dương và vượt nền cùng thời gian nắm giữ trong cả hai giai đoạn huấn luyện.'
  }
  return plan
}
