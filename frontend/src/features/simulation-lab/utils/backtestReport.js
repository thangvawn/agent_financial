import { drawdownHistory } from './quantaDrawdown.js'

const decimal = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const currency = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })
export const number = (n) => (Number.isFinite(n) ? decimal.format(n || 0) : '—')
export const pct = (n, signed = false) =>
  Number.isFinite(n) ? (signed && n > 0 ? '+' : '') + number(n) + '%' : '—'
export const vnd = (n) => (Number.isFinite(n) ? currency.format(n) + ' ₫' : '—')
export const periodDate = (t) =>
  t == null
    ? '—'
    : new Date(typeof t === 'number' ? t * 1000 : t).toLocaleDateString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
      })

export const reasonLabels = {
  take_profit: 'Chốt lời',
  stop_loss: 'Cắt lỗ',
  trailing_stop: 'Dừng lỗ từ đỉnh',
  rule: 'Tín hiệu chiến lược',
}

export function backtestReport(result, initialCapital) {
  const curve = result.equityCurve ?? [],
    trades = result.trades ?? []
  const capital = initialCapital ?? curve[0]?.benchmark ?? curve[0]?.equity
  const dd = drawdownHistory(curve, capital)
  const wins = trades.filter((t) => t.pnl > 0).length
  const losses = trades.filter((t) => t.pnl < 0).length
  const grossWins = trades.reduce((sum, t) => sum + Math.max(0, t.pnl), 0)
  const grossLosses = trades.reduce((sum, t) => sum + Math.max(0, -t.pnl), 0)
  const knownReasons = trades.filter((t) => Array.isArray(t.exitReasons))
  const targetHits = knownReasons.filter((t) => t.exitReasons.includes('take_profit')).length
  const policy = result.takeProfit
  const levels = policy?.thresholds?.map((n) => pct(n)).join(' / ')
  const target = levels || (policy?.bySignal ? 'Theo tín hiệu' : policy ? 'Chưa đặt' : '—')
  let fees = trades.every((t) => Number.isFinite(t.entryFee) && Number.isFinite(t.exitFee))
    ? trades.reduce((sum, t) => sum + t.entryFee + t.exitFee, 0)
    : null
  const open = result.openPosition
  if (open && fees !== null) {
    const entryFee = open.cost - open.shares * open.entryPrice
    fees = Number.isFinite(entryFee) ? fees + entryFee : null
  }
  const first = curve[0],
    last = curve.at(-1)
  return {
    curve,
    capital,
    dd,
    wins,
    losses,
    flat: trades.length - wins - losses,
    closed: trades.length,
    target,
    targetHits,
    unknownExits: trades.length - knownReasons.length,
    policyKnown: Boolean(policy),
    fees,
    expectancy: trades.length ? (grossWins - grossLosses) / trades.length : null,
    factor: grossLosses > 0 ? number(grossWins / grossLosses) : grossWins > 0 ? '∞' : '—',
    net: Number.isFinite(capital) && last ? last.equity - capital : null,
    hold:
      first?.benchmark > 0 && Number.isFinite(last?.benchmark)
        ? 100 * (last.benchmark / first.benchmark - 1)
        : null,
  }
}
