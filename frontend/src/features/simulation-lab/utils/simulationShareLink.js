const VALID_TICKER = /^[A-Z0-9]{2,10}$/
const VALID_INTERVALS = new Set(['1h', '1d', '1wk'])
const VALID_PERIODS = new Set(['3mo', '6mo', '1y', '2y', '3y', '5y', '10y', 'max'])
const VALID_STUDIES = new Set(['sma', 'ema', 'bb', 'volume', 'rsi', 'macd'])
const MAX_CODE_BYTES = 4000

function encodeCode(text) {
  if (!text) return ''
  const bytes = new TextEncoder().encode(text)
  if (bytes.length > MAX_CODE_BYTES) return ''
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodeCode(encoded) {
  if (!encoded || encoded.length > 6000) return ''
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4)
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    if (bytes.length > MAX_CODE_BYTES) return ''
    return new TextDecoder().decode(bytes)
  } catch {
    return ''
  }
}

export function buildSimulationShareUrl({
  mode = 'paper', ticker, interval, period, studies = [], code = '',
  origin = globalThis.location?.origin || '', pathname = globalThis.location?.pathname || '/simulation-lab',
}) {
  const params = new URLSearchParams()
  params.set('mode', mode)
  if (VALID_TICKER.test(String(ticker || '').toUpperCase())) params.set('t', String(ticker).toUpperCase())
  if (VALID_INTERVALS.has(interval)) params.set('i', interval)
  if (VALID_PERIODS.has(period)) params.set('p', period)
  const cleanStudies = [...new Set((studies || []).filter((id) => VALID_STUDIES.has(id)))]
  if (cleanStudies.length) params.set('ind', cleanStudies.join(','))
  if (mode === 'studio' && code) {
    const encoded = encodeCode(code)
    if (encoded) params.set('s', encoded)
  }
  return `${origin}${pathname}?${params.toString()}`
}

export function readSharedSimulationState(search = '') {
  const params = new URLSearchParams(search || '')
  const rawTicker = (params.get('t') || '').trim().toUpperCase()
  const rawInterval = (params.get('i') || '').trim()
  const rawPeriod = (params.get('p') || '').trim()
  const rawStudies = (params.get('ind') || '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => VALID_STUDIES.has(item))
  const code = decodeCode((params.get('s') || '').trim())
  const ticker = VALID_TICKER.test(rawTicker) ? rawTicker : ''
  const interval = VALID_INTERVALS.has(rawInterval) ? rawInterval : ''
  const period = VALID_PERIODS.has(rawPeriod) ? rawPeriod : ''
  const studies = [...new Set(rawStudies)]
  return {
    ticker,
    interval,
    period,
    studies,
    code,
    isShared: Boolean(ticker || interval || period || studies.length || code),
  }
}
