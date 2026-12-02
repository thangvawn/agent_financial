// Realistic multi-regime intraday market data generator (15m bars) for TradingView Lightweight Charts.
export const QUICK_PROMPTS = [
  'BCTC 3 kỳ',
  'DuPont ROE',
  'Dòng tiền CFO',
  'Định giá DCF',
  'So sánh ngành',
  'Hồ sơ A4',
]

// Market structure waypoints [anchorIndex, relativeDriftBias, volatilityMult]
const STRUCTURE_A = [
  { until: 22, drift: 0.09, vol: 0.7 },
  { until: 38, drift: 0.14, vol: 0.95 },
  { until: 54, drift: -0.02, vol: 0.55 },
  { until: 74, drift: -0.22, vol: 1.35 },
  { until: 92, drift: -0.28, vol: 1.75 },
  { until: 108, drift: 0.26, vol: 1.45 },
  { until: 128, drift: 0.08, vol: 0.85 },
  { until: 145, drift: -0.06, vol: 0.72 },
  { until: 170, drift: 0.12, vol: 0.92 },
]

const STRUCTURE_B = [
  { until: 26, drift: -0.08, vol: 0.85 },
  { until: 48, drift: 0.04, vol: 0.52 },
  { until: 68, drift: 0.21, vol: 1.3 },
  { until: 88, drift: -0.09, vol: 0.9 },
  { until: 110, drift: 0.16, vol: 1.15 },
  { until: 132, drift: -0.14, vol: 1.1 },
  { until: 150, drift: 0.11, vol: 0.88 },
  { until: 170, drift: 0.07, vol: 0.78 },
]

const STRUCTURE_C = [
  { until: 30, drift: 0.11, vol: 0.8 },
  { until: 55, drift: -0.15, vol: 1.1 },
  { until: 78, drift: -0.04, vol: 0.6 },
  { until: 102, drift: 0.22, vol: 1.35 },
  { until: 124, drift: -0.08, vol: 0.9 },
  { until: 146, drift: 0.13, vol: 1.0 },
  { until: 170, drift: -0.05, vol: 0.82 },
]

function buildRealisticSeries(seedInit, startPrice, stepVol, structure) {
  let s = seedInit
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
  const gaussian = () => {
    const u = Math.max(1e-6, rand())
    const v = rand()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }

  const bars = []
  let price = startPrice
  let prevDelta = 0
  const startUnix = 1762912800 // 15m ascending timestamps

  for (let i = 0; i < 168; i++) {
    const seg = structure.find((item) => i < item.until) || structure[structure.length - 1]
    const microGap = rand() > 0.84 ? gaussian() * stepVol * 0.35 : 0
    const open = +(price + microGap).toFixed(2)
    const shock = gaussian() * stepVol * seg.vol
    const momentum = prevDelta * 0.18
    const delta = seg.drift * stepVol + shock + momentum
    const close = +Math.max(startPrice * 0.78, open + delta).toFixed(2)

    const body = Math.abs(close - open)
    const upWick = (0.18 + Math.pow(rand(), 1.6) * 0.95) * stepVol * seg.vol
    const dnWick = (0.18 + Math.pow(rand(), 1.6) * 0.95) * stepVol * seg.vol
    const high = +(Math.max(open, close) + upWick).toFixed(2)
    const low = +(Math.min(open, close) - dnWick).toFixed(2)
    const volBoost = body > stepVol * 1.1 ? 2.4 : 1.0
    const volume = Math.round((42 + rand() * 88 + (body / stepVol) * 95) * seg.vol * volBoost)

    bars.push({ time: startUnix + i * 900, open, high, low, close, volume })
    price = close
    prevDelta = delta
  }
  return bars
}

export const LAB_SCENARIOS = [
  {
    ticker: 'FPT',
    exchange: 'HOSE',
    timeframe: '15m',
    prompt: 'Chất lượng lợi nhuận FPT',
    activeChip: 'BCTC 3 kỳ',
    bars: buildRealisticSeries(918273, 138.4, 0.58, STRUCTURE_A),
  },
  {
    ticker: 'HPG',
    exchange: 'HOSE',
    timeframe: '15m',
    prompt: 'Chu kỳ biên lãi gộp HPG',
    activeChip: 'DuPont ROE',
    bars: buildRealisticSeries(442917, 26.85, 0.16, STRUCTURE_B),
  },
  {
    ticker: 'VCB',
    exchange: 'HOSE',
    timeframe: '15m',
    prompt: 'NIM & chất lượng nợ VCB',
    activeChip: 'Định giá DCF',
    bars: buildRealisticSeries(731905, 92.6, 0.36, STRUCTURE_C),
  },
]
