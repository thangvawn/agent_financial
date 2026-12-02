import { strategyPlots } from './quantaPlots.js'
import { advanceAccount, newAccount, positionContext, BUY_FEE, SELL_FEE } from './quantaExecution.js'
import { computeTodaySignal } from './quantaTodaySignalEngine.js'
import { ema } from './quantaIndicators.js'
import { compileStrategy, emaStrategy } from './quantaStrategy.js'
import { performanceMetrics, barTimestamp } from './quantaMetrics.js'

export function generateSyntheticOHLCV(ticker = 'FPT', numBars = 180) {
  const bars = []
  const basePrices = { FPT: 135000, VNM: 68000, HPG: 26000, SSI: 32000, VCB: 91000, VIC: 43000 }
  let currentPrice = basePrices[ticker] || 50000
  const now = new Date('2026-10-10')

  for (let i = numBars; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i * 1.4)
    if (d.getDay() === 0 || d.getDay() === 6) continue

    const change = (Math.sin(i * 0.15) * 0.015 + (Math.sin(i * 0.3) * 0.01))
    const open = Math.round(currentPrice)
    const close = Math.round(open * (1 + change))
    const high = Math.round(Math.max(open, close) * (1 + Math.abs(Math.cos(i)) * 0.012))
    const low = Math.round(Math.min(open, close) * (1 - Math.abs(Math.sin(i)) * 0.012))
    const volume = Math.round(800000 + Math.abs(Math.sin(i * 0.5)) * 1200000)

    const dateStr = d.toISOString().split('T')[0]
    bars.push({ time: dateStr, open, high, low, close, volume })
    currentPrice = close
  }
  return bars
}

export const calcEMA = (data, length) => ema(data.map(b => b.close), length)
export const calculateEMA = ema
export const generateSampleOHLC = generateSyntheticOHLCV

export function runQuantaSimulation({ params = {}, bars, code = '', interval = '1d', slippageBps = 0, capital = 100000000, evaluationStart = 0, dailyV2 = interval === '1d' }) {
  if (!Array.isArray(bars) || bars.length < 2) throw new Error('Chưa đủ dữ liệu lịch sử để mô phỏng.')
  const data = bars.map(bar => ({ ...bar }))
  data.forEach((bar, i) => {
    if (![bar.open, bar.high, bar.low, bar.close].every(v => Number.isFinite(v) && v > 0) || !Number.isFinite(barTimestamp(bar.time)) || (i && barTimestamp(bar.time) <= barTimestamp(data[i - 1].time))) throw new Error('Dữ liệu nến không hợp lệ hoặc trùng thời gian.')
  })
  const strategy = compileStrategy(code.trim() || emaStrategy(params), data)
  if (data.length <= strategy.warmup) throw new Error(`Cần ít nhất ${strategy.warmup + 1} nến lịch sử cho chiến lược này; hiện có ${data.length}.`)
  if (!Number.isInteger(evaluationStart) || evaluationStart < 0 || evaluationStart >= data.length - 1)
    throw new Error('Khoảng đánh giá cần ít nhất hai nến.')
  const account = newAccount(capital)
  const cleanSlippageBps = Math.max(0, Number(slippageBps) || 0)
  const trades = [], equityCurve = []
  for (let index = evaluationStart; index < data.length; index++) {
    const bar = data[index]
    const step = advanceAccount(account, bar, index, strategy, { slippageBps: cleanSlippageBps, dailyV2 })
    if (step.trade) trades.push({ id: 'TR-' + (trades.length + 1), ...step.trade })
    equityCurve.push({ time: bar.time, equity: step.equity, benchmark: capital * bar.close / data[evaluationStart].close, close: bar.close })
  }
  const position = account.position
  const lastPrice = data.at(-1).close
  const openPosition = position ? { ...position, unrealizedPnl: position.shares * lastPrice - position.cost } : null
  const todaySignal = computeTodaySignal({ bars: data, params: strategy.params, openPosition, strategy, context: positionContext(position, lastPrice) })
  const markers = trades.flatMap(t => [{ time: t.entryDate, position: 'belowBar', color: '#10b981', shape: 'arrowUp', text: 'BUY' }, { time: t.exitDate, position: 'aboveBar', color: '#ef4444', shape: 'arrowDown', text: 'SELL' }])
  if (openPosition) markers.push({ time: openPosition.entryDate, position: 'belowBar', color: '#10b981', shape: 'arrowUp', text: 'BUY' })
  return {
    takeProfit: strategy.takeProfit,
    plots: strategyPlots(code, data, strategy),
    metrics: performanceMetrics(equityCurve, trades, capital, { interval }), trades, markers, equityCurve, bars: data, ohlc: data, todaySignal, openPosition,
    assumptions: { execution: 'next_bar_open', buyFee: BUY_FEE, sellFee: SELL_FEE, settlement: dailyV2 ? 'next eligible open from T+3' : '2 observed trading sessions', dailyV2, slippage: cleanSlippageBps / 10000, slippageBps: cleanSlippageBps, interval },
  }
}
export const runDeterministicBacktest = (code, params, bars, options = {}) => runQuantaSimulation({ code, params, bars, ...options })
