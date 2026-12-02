import { useEffect, useRef, useState } from 'react'
import { MessageSquareText, X } from 'lucide-react'
import TutorMessageContent from '../../features/learn-hub/components/TutorMessageContent'
import ChatBubble from './ChatBubble'
import ChatHistoryControls from './ChatHistoryControls'
import { useSpecialistChat } from './useSpecialistChat'

const names = { bctc: 'Trợ lý BCTC', news: 'Trợ lý Tin tức' }
const suggestions = {
  bctc: 'Hướng dẫn tôi đọc báo cáo đang mở',
  news: 'Tóm tắt bài đang đọc và cho biết nguồn',
}
function ChatDialog({ agent, sessionId, context, caption, onClose, floating = false }) {
  const state = useSpecialistChat(agent, sessionId)
  const [prompt, setPrompt] = useState('')
  const dialog = useRef(null)
  const thread = useRef(null)
  useEffect(() => {
    if (!floating) dialog.current.showModal()
  }, [floating])
  useEffect(() => {
    thread.current.scrollTop = thread.current.scrollHeight
  }, [state.chat?.id, state.chat?.revision])
  const send = async (text) => {
    if (text.trim() && !state.busy && (await state.send(text.trim(), context))) setPrompt('')
  }
  const Frame = floating ? 'div' : 'dialog'
  return (
    <Frame
      ref={dialog}
      className="sc-dialog"
      aria-label={floating ? undefined : names[agent]}
      onClose={floating ? undefined : onClose}
    >
      <header>
        <div>
          <strong>{names[agent]}</strong>
          {caption && <small>{caption}</small>}
        </div>
        <button
          type="button"
          aria-label="Đóng trợ lý"
          onClick={() => (floating ? onClose() : dialog.current.close())}
        >
          <X size={18} />
        </button>
      </header>
      <ChatHistoryControls state={state} onSwitch={() => setPrompt('')} />
      <div className="sc-thread" ref={thread} role="log" aria-label="Trao đổi">
        {!state.chat?.turns.length && (
          <button type="button" disabled={state.busy} onClick={() => send(suggestions[agent])}>
            {suggestions[agent]}
          </button>
        )}
        {state.chat?.turns.map((turn) => (
          <article key={turn.sequence}>
            <p className="sc-question">{turn.question}</p>
            <small>
              {turn.reply.source === 'openai' ? 'OpenAI · ' + turn.reply.model : 'Dữ liệu dự phòng'} ·{' '}
              {turn.subject}
            </small>
            <TutorMessageContent content={turn.reply.answer} />
            {turn.reply.citations?.map((c, i) => (
              <small key={i}>
                {/^https?:\/\//i.test(c.url || '') ? (
                  <a href={c.url} target="_blank" rel="noreferrer">
                    {c.label}
                  </a>
                ) : (
                  c.label
                )}
              </small>
            ))}
          </article>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void send(prompt)
        }}
      >
        <textarea
          aria-label="Câu hỏi"
          placeholder={agent === 'bctc' ? 'Hỏi về báo cáo đang mở…' : 'Hỏi về bài đang đọc…'}
          maxLength={1000}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              void send(prompt)
            }
          }}
        />
        <button type="submit" disabled={state.busy || !prompt.trim()}>
          {state.busy ? 'Đang xử lý…' : 'Gửi'}
        </button>
      </form>
    </Frame>
  )
}

export default function SpecialistChat({ agent, sessionId, context, caption }) {
  const [mode, setMode] = useState('closed')
  const floating = mode === 'bubble'
  const retained = floating || mode === 'minimized'
  const login = (
    <p className="sc-float-guest" role="status">
      Đăng nhập để dùng {names[agent]} và lưu lịch sử.
    </p>
  )
  return (
    <>
      <button
        className="sc-launch"
        type="button"
        aria-haspopup="dialog"
        onClick={() => setMode(retained ? 'bubble' : 'inline')}
      >
        <MessageSquareText size={16} />
        {names[agent]}
      </button>
      {mode === 'inline' &&
        (sessionId ? (
          <ChatDialog
            key={sessionId + agent}
            {...{ agent, sessionId, context, caption }}
            onClose={() => setMode('closed')}
          />
        ) : (
          <div>
            {login}
            <button type="button" onClick={() => setMode('closed')}>
              Đóng
            </button>
          </div>
        ))}
      <ChatBubble
        label={names[agent]}
        open={floating}
        hidden={mode === 'inline'}
        onToggle={() => setMode(floating ? 'minimized' : 'bubble')}
      >
        {retained &&
          (sessionId ? (
            <ChatDialog
              key={sessionId + agent}
              floating
              {...{ agent, sessionId, context, caption }}
              onClose={() => setMode('minimized')}
            />
          ) : (
            login
          ))}
      </ChatBubble>
    </>
  )
}
