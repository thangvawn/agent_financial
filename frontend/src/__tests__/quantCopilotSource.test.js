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
