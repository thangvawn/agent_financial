import { useEffect, useRef, useState } from 'react'
import { MessageSquareText, Send, X } from 'lucide-react'
import AssistantMessage from './AssistantMessage'
import ChatBubble from './ChatBubble'
import ChatHistoryControls from './ChatHistoryControls'
import {
  SPECIALIST_NAMES,
  SPECIALIST_STARTERS,
} from './specialistPresets'
import { useSpecialistChat } from './useSpecialistChat'

function ChatDialog({ agent, sessionId, context, caption, onClose, floating = false, embedded = false }) {
  const state = useSpecialistChat(agent, sessionId)
  const [prompt, setPrompt] = useState('')
  const dialog = useRef(null)
  const thread = useRef(null)
  const streaming = state.streaming
  useEffect(() => {
    if (!floating && !embedded) dialog.current.showModal()
  }, [floating, embedded])
  useEffect(() => {
    thread.current.scrollTop = thread.current.scrollHeight
  }, [state.chat?.id, state.chat?.revision, streaming?.answer])
  const send = async (text) => {
    const trimmed = text.trim()
    if (!trimmed || state.busy) return
    setPrompt('')
    if (!(await state.send(trimmed, context))) setPrompt(trimmed)
  }
  const turns = state.chat?.turns || []
  const Frame = floating || embedded ? 'div' : 'dialog'
  return (
    <Frame
      ref={dialog}
      className={`sc-dialog${embedded ? ' sc-dialog--embedded' : ''}`}
      aria-label={floating || embedded ? undefined : SPECIALIST_NAMES[agent]}
      onClose={floating || embedded ? undefined : onClose}
    >
      <header>
        <div>
          <strong>{SPECIALIST_NAMES[agent]}</strong>
          {caption && <small>{caption}</small>}
        </div>
        {!embedded && (
          <button
            type="button"
            aria-label="Đóng trợ lý"
            onClick={() => (floating ? onClose() : dialog.current.close())}
          >
            <X size={18} />
          </button>
        )}
      </header>
      <ChatHistoryControls state={state} onSwitch={() => setPrompt('')} />
      <div className="sc-thread" ref={thread} role="log" aria-label="Trao đổi">
        {!turns.length && !streaming && (
          <div className="sc-suggestions">
            {(SPECIALIST_STARTERS[agent] || []).map((item) => (
              <button key={item} type="button" disabled={state.busy} onClick={() => send(item)}>
                {item}
              </button>
            ))}
          </div>
        )}
        {turns.map((turn) => (
          <article key={turn.sequence}>
            <p className="sc-question">{turn.question}</p>
            <AssistantMessage
              agent={agent}
              caption={caption}
              subject={turn.subject}
              model={turn.reply.model}
              source={turn.reply.source}
              answer={turn.reply.answer}
              citations={turn.reply.citations}
            />
          </article>
        ))}
        {streaming && (
          <article aria-live="polite">
            <p className="sc-question">{streaming.question}</p>
            <AssistantMessage
              agent={agent}
              caption={caption}
              subject={streaming.subject}
              model={streaming.model}
              source="openai"
              answer={streaming.answer}
              typing
            />
          </article>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void send(prompt)
        }}
      >
        <textarea
          aria-label="Câu hỏi"
          placeholder="Ask"
          maxLength={1000}
          rows={1}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              void send(prompt)
            }
          }}
        />
        <button
          className="sc-send"
          type="submit"
          aria-label="Gửi"
          disabled={state.busy || !prompt.trim()}
        >
          <Send size={15} />
        </button>
      </form>
    </Frame>
  )
}

export default function SpecialistChat({ agent, sessionId, context, caption, embedded = false, bubbleOnly = false, hideBubble = false }) {
  const [mode, setMode] = useState('closed')
  const floating = mode === 'bubble'
  const retained = floating || mode === 'minimized'
  const login = (
    <p className="sc-float-guest" role="status">
      Đăng nhập để dùng {SPECIALIST_NAMES[agent]} và lưu lịch sử.
    </p>
  )
  if (embedded) {
    return sessionId ? (
      <ChatDialog key={sessionId + agent} floating embedded {...{ agent, sessionId, context, caption }} />
    ) : (
      <div className="sc-embedded-guest">{login}</div>
    )
  }
  return (
    <>
      {!bubbleOnly && (
        <button
          className="sc-launch"
          type="button"
          aria-haspopup="dialog"
          onClick={() => setMode(retained ? 'bubble' : 'inline')}
        >
          <MessageSquareText size={16} />
          {SPECIALIST_NAMES[agent]}
        </button>
      )}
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
      {(!hideBubble || floating) && (
        <ChatBubble
          label={SPECIALIST_NAMES[agent]}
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
      )}
    </>
  )
}
