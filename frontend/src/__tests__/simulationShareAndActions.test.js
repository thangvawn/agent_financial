import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSimulationShareUrl, readSharedSimulationState } from '../features/simulation-lab/utils/simulationShareLink.js'
import { detectQuantStudies } from '../features/simulation-lab/utils/quantChartActions.js'

test('Simulation share link round-trips Paper state and Studio Vietnamese DSL cleanly', () => {
  const paperUrl = buildSimulationShareUrl({
    mode: 'paper',
    ticker: 'fpt',
    interval: '1h',
    period: '1y',
    studies: ['ema', 'rsi', 'invalid_study', 'ema'],
    origin: 'https://northstar.vn',
    pathname: '/simulation-lab',
  })
  const parsedPaper = readSharedSimulationState(new URL(paperUrl).search)
  assert.equal(parsedPaper.isShared, true)
  assert.equal(parsedPaper.ticker, 'FPT')
  assert.equal(parsedPaper.interval, '1h')
  assert.equal(parsedPaper.period, '1y')
  assert.deepEqual(parsedPaper.studies, ['ema', 'rsi'])
  assert.equal(parsedPaper.code, '')

  const dsl = 'strategy "Chiến lược EMA" {\n  param fast = 9\n}'
  const studioUrl = buildSimulationShareUrl({
    mode: 'studio',
    ticker: 'VCB',
    interval: '1d',
    period: '3y',
    code: dsl,
    origin: 'https://northstar.vn',
    pathname: '/simulation-lab',
  })
  const parsedStudio = readSharedSimulationState(new URL(studioUrl).search)
  assert.equal(parsedStudio.ticker, 'VCB')
  assert.equal(parsedStudio.code, dsl)
})

test('readSharedSimulationState safely rejects invalid params and malformed payloads', () => {
  const parsed = readSharedSimulationState('?t=<script>&i=5s&p=forever&ind=evil,bb&s=%%%notbase64%%%')
  assert.equal(parsed.ticker, '')
  assert.equal(parsed.interval, '')
  assert.equal(parsed.period, '')
  assert.deepEqual(parsed.studies, ['bb'])
  assert.equal(parsed.code, '')
})

test('detectQuantStudies extracts supported chart indicators and ignores unrelated prose', () => {
  const detected = detectQuantStudies({
    answer: 'Khuyến nghị kết hợp EMA và dải Bollinger để xác nhận xu hướng.',
    bullets: ['RSI 14 đang ở vùng quá bán', 'MACD cắt lên đường tín hiệu'],
    suggested_dsl: 'buy when ema(close, 21) > sma(close, 50)',
  })
  assert.deepEqual(
    detected.map((item) => item.id),
    ['ema', 'sma', 'bb', 'rsi', 'macd'],
  )

  const empty = detectQuantStudies({
    answer: 'VN-Index đóng cửa đi ngang với thanh khoản ổn định.',
    bullets: ['Chưa có tín hiệu rõ ràng'],
  })
  assert.deepEqual(empty, [])
})
