export const BUY_FEE = 0.0015
export const SELL_FEE = 0.0025

export function newAccount(capital) {
  return {
    cash: capital,
    position: null,
    pending: null,
    session: 0,
    previousDay: '',
    realized: 0,
    peakEquity: capital,
    drawdown: 0,
  }
}

export function positionContext(position, price) {
  const gain = position ? (price / position.entryPrice - 1) * 100 : null
  return {
    position: Boolean(position),
    gain,
    loss: gain === null ? null : -gain,
    drawdown_from_peak: position ? (1 - price / position.peak) * 100 : null,
  }
}

// Call once for each observed bar in chronological order. Both the browser and the
// server use this transition; callers commit the checkpoint and its events together.
export function advanceAccount(
  account,
  bar,
  index,
  strategy,
  { slippageBps = 0, trading = true, openingOnly = false, dailyV2 = true } = {},
) {
  const day =
    typeof bar.time === 'number'
      ? new Date(bar.time * 1000).toISOString().slice(0, 10)
      : bar.time.slice(0, 10)
  if (day !== account.previousDay) {
    account.session++
    account.previousDay = day
  }
  const events = []
  let trade = null
  // Daily OHLCV cannot supply an afternoon fill. Use the next eligible opening.
  // Volume is an execution availability check, never an input to an earlier signal.
  const tradable = !dailyV2 || (Number.isFinite(bar.volume) && bar.volume > 0)
  const order = tradable && account.pending && bar.time > account.pending.signalTime ? account.pending : null
  const rate = slippageBps / 10000
  if (order?.side === 'buy' && !account.position) {
    const price = bar.open * (1 + rate)
    const shares = Math.floor((account.cash * order.allocation) / (price * (1 + BUY_FEE) * 100)) * 100
    const cost = shares * price * (1 + BUY_FEE)
    if (shares > 0) {
      account.cash -= cost
      account.position = {
        shares,
        entryPrice: price,
        entryDate: bar.time,
        entryIndex: index,
        entrySession: account.session,
        entrySignal: order.signalTime,
        entryRule: order.rule,
        cost,
        peak: bar.open,
      }
    }
    events.push({
      ...order,
      time: bar.time,
      type: shares ? 'fill' : 'rejected',
      shares,
      price,
      rawPrice: bar.open,
      fee: shares * price * BUY_FEE,
    })
    account.pending = null
  } else if (
    order?.side === 'sell' &&
    account.position &&
    account.session - account.position.entrySession >= (dailyV2 ? 3 : 2)
  ) {
    const p = account.position,
      price = bar.open * (1 - rate)
    const fee = p.shares * price * SELL_FEE
    const proceeds = p.shares * price - fee,
      pnl = proceeds - p.cost
    const ms = (t) => (typeof t === 'number' ? t * 1000 : Date.parse(t))
    account.cash += proceeds
    account.realized += pnl
    trade = {
      type: 'LONG',
      entryDate: p.entryDate,
      entryPrice: p.entryPrice,
      entrySignal: p.entrySignal,
      entryRule: p.entryRule,
      exitSignal: order.signalTime,
      exitRule: order.rule,
      exitReasons: order.exitReasons,
      exitDate: bar.time,
      exitPrice: price,
      shares: p.shares,
      volume: p.shares,
      pnl,
      retPct: (pnl / p.cost) * 100,
      returnPct: (pnl / p.cost) * 100,
      barsHeld: index - p.entryIndex,
      holdingDays: (ms(bar.time) - ms(p.entryDate)) / 86400000,
      entryFee: p.shares * p.entryPrice * BUY_FEE,
      exitFee: fee,
    }
    events.push({
      ...order,
      time: bar.time,
      type: 'fill',
      shares: p.shares,
      price,
      rawPrice: bar.open,
      fee,
      pnl,
    })
    account.pending = null
    account.position = null
  }
  if (openingOnly) return { trade, events, equity: account.cash + (account.position?.shares || 0) * bar.open }
  if (account.position) account.position.peak = Math.max(account.position.peak, bar.close)
  if (trading && !account.pending && index >= strategy.warmup) {
    const rule = strategy.signal(index, positionContext(account.position, bar.close))
    if (rule) {
      account.pending = {
        side: rule.side,
        allocation: rule.allocation,
        signalTime: bar.time,
        rule: rule.label,
        ...(rule.exitReasons && { exitReasons: rule.exitReasons }),
      }
      events.push({ ...account.pending, type: 'signal', time: bar.time, price: bar.close })
    }
  }
  const equity = account.cash + (account.position?.shares || 0) * bar.close
  account.peakEquity = Math.max(account.peakEquity, equity)
  account.drawdown = Math.max(account.drawdown, (1 - equity / account.peakEquity) * 100)
  return { trade, events, equity }
}
