import test from 'node:test'
import assert from 'node:assert/strict'
import {askQuantCopilot} from '../features/simulation-lab/services/quantCopilotService.js'
import {compileStrategy} from '../features/simulation-lab/utils/quantaStrategy.js'

test('offline RSI quick action returns an executable RSI rule and identifies its source', async t => {
  t.mock.method(globalThis,'fetch',async()=>{throw Error('offline')})
  const input={action_type:'strategy',prompt:'Viết chiến lược RSI',ticker:'FPT',bars:[]}
  const reply=await askQuantCopilot('qa',input)
  assert.equal(reply.source,'quant_local')
  assert.match(reply.suggested_dsl,/rsi\(/)
  assert.doesNotMatch(reply.suggested_dsl,/ema\(/)
  const history=Array.from({length:40},(_,i)=>({time:i,open:100-i,high:101-i,low:99-i,close:100-i,volume:1000}))
  const compiled=compileStrategy(reply.suggested_dsl,history)
  assert.equal(compiled.values('enter_rule').at(-1),true)
  const optimize=await askQuantCopilot('qa',{...input,action_type:'optimize',prompt:'Tối ưu DSL hiện tại'})
  assert.equal(optimize.suggested_dsl,undefined)
})

test('indicator mismatch and rejected API request do not produce runnable suggestions', async t=>{
  const wrong='detect:\n  e = ema(market.close,9)\nact:\n  when market.close > e:\n    enter long with wnav 30pct\n  when market.close < e:\n    close long'
  const net=t.mock.method(globalThis,'fetch',async()=>Response.json({source:'openai',suggested_dsl:wrong}))
  const input={prompt:'Viết chiến lược RSI',action_type:'strategy',ticker:'FPT'}
  assert.equal((await askQuantCopilot('qa',input)).suggested_dsl,undefined)
  net.mock.mockImplementation(async()=>new Response(null,{status:403}))
  assert.equal((await askQuantCopilot('qa',input)).source,'request_error')
})

test('offline free-form rules retain the exact legs and never replace custom clauses with a preset', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw Error('offline') })
  const prompt = 'Mua vào khi EMA20 cắt lên EMA50 và bán khi EMA50 cắt xuống EMA200'
  const input = { action_type: 'analyze', prompt, ticker: 'FPT', bars: [] }
  const reply = await askQuantCopilot('qa', input)
  assert.equal(reply.mode, 'strategy')
  assert.equal(reply.source, 'quant_local')
  assert.match(reply.suggested_dsl, /ema20 crossover ema50/)
  assert.match(reply.suggested_dsl, /ema50 crossunder ema200/)
  assert.equal(reply.suggested_order, null)

  for (const custom of [prompt + ', dừng lỗ 3%', 'Viết chiến lược RSI mua dưới 15, bán trên 85']) {
    const unsupported = await askQuantCopilot('qa', { ...input, prompt: custom })
    assert.equal(unsupported.suggested_dsl, null)
    assert.equal(unsupported.suggested_order, null)
  }
})

test('chart context sends up to 260 OHLCV bars through the visible replay date and supports EMA200 analysis', async t => {
  const allBars = Array.from({length: 500}, (_, i) => ({
    time: 1_500_000_000 + i * 86400, open: 100, high: 101, low: 99, close: 100, volume: 2000, privateField: 'omit',
  }))
  const visible = allBars.slice(0, 315)
  let context
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    context = JSON.parse(init.body)
    throw Error('offline')
  })
  const reply = await askQuantCopilot('qa', { ticker: 'FPT', prompt: 'Giá hiện tại so với EMA200?', bars: visible })
  assert.deepEqual(context.bars.map(b => b.time), visible.slice(-260).map(b => b.time))
  assert.deepEqual(Object.keys(context.bars[0]).sort(), ['close','high','low','open','time','volume'])
  assert.equal(reply.mode, 'analysis')
  assert.match(reply.answer, /EMA\(200\): 100/)
  assert.equal(reply.suggested_dsl, null)
  const short = await askQuantCopilot('qa', { ticker: 'FPT', prompt: 'EMA200 hiện tại?', bars: visible.slice(0,199) })
  assert.match(short.answer, /Chưa đủ nến/)
})

test('chat includes the visible chart EMA seed when trimming to 260 candles', async () => {
  const {quantContext} = await import('../features/simulation-lab/services/quantCopilotService.js')
  const bars = Array.from({length:300}, (_, time)=>({ time, close: time < 40 ? 100 : 150 }))
  const context = quantContext({bars, action_type:'analyze'}, 'EMA 20/50/200 đã giao cắt chưa?')
  assert.equal(context.bars.length, 260)
  assert.equal(context.ema_prefix.close_count, 40)
  assert.deepEqual(Object.keys(context.ema_prefix.seeds), ['20', '50', '200'])
  assert.ok(Object.values(context.ema_prefix.seeds).every(v => Math.abs(v - 100) < 1e-10))
  assert.equal(quantContext({bars, action_type:'strategy'}, 'Viết chiến lược EMA200').ema_prefix, undefined)
})
