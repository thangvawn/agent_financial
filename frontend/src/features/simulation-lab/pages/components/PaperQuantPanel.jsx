import { useState } from 'react'
import { Activity, ArrowLeftRight, ArrowUp, Loader2, Play, Sparkles, X } from 'lucide-react'
import TutorMessageContent from '../../../learn-hub/components/TutorMessageContent'
import ChatHistoryControls from '../../../../shared/agentic/ChatHistoryControls'
import {useSpecialistChat} from '../../../../shared/agentic/useSpecialistChat'
import { buildOfflineFallback, quantContext } from '../../services/quantCopilotService'
import { detectQuantStudies } from '../../utils/quantChartActions'
import { formatVnd } from '../../../market-portfolio/pages/formatMoney'
import '../styles/simlab-quant-drawer.css'

const SOURCES = { openai:'AI', quant_engine:'Định lượng', quant_local:'Định lượng', request_error:'Lỗi yêu cầu' }

const QUICK_ACTIONS = [
  ['analyze', 'Phân tích biểu đồ'],
  ['strategy', 'Viết chiến lược RSI'],
  ['optimize', 'Tối ưu DSL hiện tại'],
  ['order_idea', 'Gợi ý điểm vào LO'],
]

export default function PaperQuantPanel({
  sessionId,
  replaying = false,
  ticker,
  interval = '1d',
  feed,
  position,
  cashBalance,
  currentCode,
  metrics,
  onApplyStrategy,
  onApplyOrderIdea,
  onApplyStudies,
  onClose,
}) {
  const lastBar = feed?.bars?.at(-1)
  const replayDate = replaying && lastBar ? new Date(typeof lastBar.time === 'number' ? lastBar.time*1000 : lastBar.time).toLocaleDateString('vi-VN') : null
  const [query, setQuery] = useState('')
  const history=useSpecialistChat('quant',sessionId,replaying ? `replay:${ticker}:${interval}:${lastBar?.time}` : '')
  const [local,setLocal]=useState(null)
  const [pending,setPending]=useState('')
  const subject = ticker+' · '+interval
  const busy=history.busy
  const turns=history.chat?.turns || []
  const visible=local && local.chatId===(history.chat?.id || '') ? [...turns,local] : turns
  const messages=visible.flatMap(turn=>[
    {id:turn.sequence+'u',role:'user',text:turn.question},
    {...turn.reply,id:turn.sequence+'a',role:'assistant',subject:turn.subject},
  ])

  async function submitPrompt(text, actionType='analyze') {
    const clean=text.trim()
    if(!clean || busy) return
    setPending(clean)
    setLocal(null)
    const context=quantContext({
      action_type:actionType,ticker,interval,bars:feed?.bars || [],
      position:position ? {quantity:position.quantity,avg_cost:position.avg_cost,mark_price:position.mark_price} : null,
      cash_balance:cashBalance ?? null,current_code:currentCode || null,metrics:metrics || null,
    })
    const sent=await history.send(clean,context,chatId=>{
      setLocal({sequence:'offline',question:clean,subject,chatId,
        reply:buildOfflineFallback({...context,prompt:clean},context.bars)})
    })
    setPending('')
    if(sent) setQuery('')
  }

  return (
    <aside className="pt-quant" aria-label="Quant AI Agent">
      <header className="pt-panel-head">
        <b><Sparkles size={14} /> Quant Agent</b>
        <div className="pt-quant-head-actions">
          {replayDate && <span className="pt-quant-source">Replay · {replayDate}</span>}
          <span className="pt-quant-source">{ticker} · {interval.toUpperCase()}</span>
          <button type="button" className="pt-tool" aria-label="Đóng Quant" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
      </header>

      <ChatHistoryControls state={history} onSwitch={()=>{setQuery('');setLocal(null)}}/>
      <div className="pt-quant-thread" role="log" aria-label="Trao đổi Quant">
        {messages.length === 0 ? (
          <div className="pt-quant-welcome">
            <Sparkles size={24} strokeWidth={1.5} style={{ margin: '0 auto', color: 'var(--pt-ink)' }} />
            <h2>Phân tích {ticker} cùng Quant</h2>
            <div className="pt-prompts">
              {QUICK_ACTIONS.map(([type, label]) => (
                <button key={label} type="button" disabled={busy} onClick={() => submitPrompt(label, type)}>{label}</button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const detectedStudies = msg.subject === subject && onApplyStudies ? detectQuantStudies(msg) : []
            return (
              <div key={msg.id} className={`pt-quant-msg ${msg.role === 'user' ? 'is-user' : 'is-assistant'}`}>
                {msg.role === 'user' ? (
                  <p>{msg.text}</p>
                ) : (
                  <>
                    <small className="pt-quant-source">{SOURCES[msg.source] || 'Chưa xác định nguồn'}{msg.source === 'openai' && msg.model && ' · '+msg.model} · {msg.subject}{msg.source==='quant_local' && ' · Chưa lưu'}</small>
                    <TutorMessageContent content={msg.answer}/>
                    {msg.bullets?.length > 0 && (
                      <ul className="pt-quant-bullets">
                        {msg.bullets.map((b, idx) => <li key={idx}><TutorMessageContent content={b} /></li>)}
                      </ul>
                    )}
                    {detectedStudies.length > 0 && (
                      <button type="button" className="pt-quant-cta" onClick={() => onApplyStudies(detectedStudies.map((s) => s.id))}>
                        <Activity size={12} /> Bật chỉ báo: {detectedStudies.map((s) => s.label).join(', ')}
                      </button>
                    )}
                    {msg.suggested_dsl && (
                      <>
                        <pre className="pt-quant-code">{msg.suggested_dsl.trim()}</pre>
                        {msg.subject===subject && onApplyStrategy && (
                          <button type="button" className="pt-quant-cta" onClick={() => onApplyStrategy(msg.suggested_dsl)}>
                            <Play size={12} /> Chạy chiến lược trên biểu đồ
                          </button>
                        )}
                      </>
                    )}
                    {msg.subject===subject && msg.suggested_order && onApplyOrderIdea && (
                      <button type="button" className="pt-quant-cta" onClick={() => onApplyOrderIdea(msg.suggested_order)}>
                        <ArrowLeftRight size={12} />
                        Điền lệnh {msg.suggested_order.side === 'SELL' ? 'Bán' : 'Mua'} LO {formatVnd(msg.suggested_order.limitPrice)} đ
                      </button>
                    )}
                  </>
                )}
              </div>
            )
          })
        )}
        {pending && <p className="pt-quant-bullets" role="status">{pending} · Quant đang phân tích…</p>}
      </div>

      <div className="pt-quant-composer">
        <form onSubmit={(e) => { e.preventDefault(); submitPrompt(query) }}>
          <textarea
            aria-label="Hỏi Quant AI Agent"
            placeholder={`Hỏi về nến ${ticker}, tạo chiến lược DSL hoặc gợi ý điểm vào…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitPrompt(query) }
            }}
          />
          <div className="pt-quant-compose-foot">
            <span className="pt-quant-model-tag">Tự động · {ticker}</span>
            <button type="submit" className="pt-quant-send" aria-label="Gửi cho Quant" disabled={!query.trim() || busy}>
              {busy ? <Loader2 size={13} className="animate-spin" /> : <ArrowUp size={13} />}
            </button>
          </div>
        </form>
        <small className="pt-quant-foot">Quant hỗ trợ phân tích &amp; tạo mã; hãy kiểm chứng trước khi đặt lệnh.</small>
      </div>
    </aside>
  )
}
