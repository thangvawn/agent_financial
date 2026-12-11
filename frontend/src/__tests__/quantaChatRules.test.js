import test from 'node:test'
import assert from 'node:assert/strict'
import { explicitCrossStrategy, quantRuleIntent } from '../features/simulation-lab/utils/quantaChatRules.js'
import { compileStrategy } from '../features/simulation-lab/utils/quantaStrategy.js'
import { newAccount, advanceAccount } from '../features/simulation-lab/utils/quantaExecution.js'
import { strategyPlots } from '../features/simulation-lab/utils/quantaPlots.js'

const prompt = 'mua vào khi ema 20 cắt lên ema 50 và bán khi ema 50 cắt xuống ema 200'

test('the original Vietnamese rule creates a long-only strategy before any candles arrive', () => {
  const reply = explicitCrossStrategy(prompt)
  assert.equal(quantRuleIntent(prompt), 'strategy')
  assert.equal(reply.mode, 'strategy')
  assert.equal(reply.suggested_order, null)
  assert.match([reply.answer, ...reply.bullets].join(' '), /30%/)
  assert.doesNotThrow(() => compileStrategy(reply.suggested_dsl, []))
})

test('buy, hold through the 20/50 down-cross, then sell on the later 50/200 down-cross', () => {
  const prices = [
    ...Array.from({length: 240}, (_, i) => 500 - i),
    ...Array.from({length: 120}, (_, i) => 261 + 2 * (i + 1)),
    ...Array.from({length: 180}, (_, i) => 501 - 2 * (i + 1)),
  ]
  const bars = prices.map((price, index) => ({
    time: 1_650_000_000 + index * 86400, open: price, high: price, low: price, close: price, volume: 100000,
  }))
  const dsl = explicitCrossStrategy(prompt).suggested_dsl
  const strategy = compileStrategy(dsl, bars)
  const plots = strategyPlots(dsl, bars, strategy)
  assert.deepEqual(plots.map(p => p.title), ['EMA 20', 'EMA 50', 'EMA 200'])
  const [fast, mid, slow] = plots.map(p => p.values.map(point => point.value))
  const crossed = (left, right, above, start) => left.findIndex((value, i) => i > start &&
    (above ? value > right[i] && left[i-1] <= right[i-1] : value < right[i] && left[i-1] >= right[i-1]))
  const buy = crossed(fast, mid, true, strategy.warmup)
  const early = crossed(fast, mid, false, buy)
  const exit = crossed(mid, slow, false, early)
  assert.ok(buy > 240 && early > buy && exit > early)
  const account = newAccount(10000000)
  const fills = []
  bars.forEach((bar, i) => {
    const {events} = advanceAccount(account, bar, i, strategy)
    fills.push(...events.filter(event => event.type === 'fill').map(event => [event.side, i]))
    if (i === early + 1) assert.ok(account.position)
  })
  assert.deepEqual(fills, [['buy', buy + 1], ['sell', exit + 1]])
  assert.equal(account.position, null)
  assert.equal(strategy.signal(buy).allocation, 0.30)
})

test('compact, parenthesized and mixed averages preserve the direction of each leg', () => {
  for (const text of [
    'Tạo chiến lược: mua khi SMA(100) cắt xuống EMA4, bán ra khi EMA(4) cắt lên SMA10.',
    'Write a strategy: Buy when SMA100 crosses below EMA(4); sell when EMA4 crosses above SMA 10.',
    'mua khi sma 100 cat xuong ema 4 va ban khi ema4 cat len sma10',
  ]) {
    assert.equal(quantRuleIntent(text), 'strategy')
    const dsl = explicitCrossStrategy(text).suggested_dsl
    assert.match(dsl, /sma100 crossunder ema4/)
    assert.match(dsl, /ema4 crossover sma10/)
    const market = [{time: 1, close: 100}]
    assert.deepEqual(strategyPlots(dsl, market, compileStrategy(dsl, market)).map(p => p.title),
      ['SMA 100', 'EMA 4', 'SMA 10'])
  }
})

test('signal questions, explanations, negation and actual orders are distinct from authoring rules', () => {
  for (const text of [
    'Hôm nay EMA20 đã cắt lên EMA50 chưa?', 'Tôi có nên mua khi EMA 20 cắt lên EMA 50?',
    'Giải thích chiến lược ' + prompt, 'Đừng tạo chiến lược ' + prompt,
    'Đặt lệnh ' + prompt, prompt + ', hãy đặt lệnh ngay',
    prompt + ' có đúng không', prompt + ' — explain this rule', 'Do not write a strategy: ' + prompt,
    'Place a buy order when EMA20 crosses above EMA50 and sell when EMA50 crosses below EMA200',
  ]) {
    assert.equal(quantRuleIntent(text), null, text)
    assert.equal(explicitCrossStrategy(text), null, text)
  }
})

test('custom risk, sizing, qualifiers and other indicators never silently disappear', () => {
  for (const text of [
    prompt + ', dừng lỗ 3%', prompt + ' với tỷ trọng 5%', prompt + ' trong phiên tuần',
    prompt.replace('và bán', 'và RSI < 70 và bán'), prompt + ' only if volume rises',
    'mua khi RSI < 30 và bán khi RSI > 70',
  ]) {
    assert.equal(quantRuleIntent(text), 'strategy', text)
    assert.equal(explicitCrossStrategy(text), null, text)
  }
  for (const text of [prompt.replace('ema 20 ', 'ema 0 '), prompt.replace('200', '2001'),
    prompt.replace('ema 20', 'ema(20'), prompt.replace('ema 20', 'ema 2.5')]) {
    assert.equal(explicitCrossStrategy(text), null, text)
  }
})
