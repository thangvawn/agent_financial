import { Sparkles } from 'lucide-react'
import TutorMessageContent from '../../features/learn-hub/components/TutorMessageContent'

function clickableCitations(citations) {
  const seen = new Set()
  return (citations || []).filter((c) => {
    const label = (c?.label || '').trim()
    const url = (c?.url || '').trim()
    if (!label || !/^https?:\/\//i.test(url) || seen.has(url)) return false
    seen.add(url)
    return true
  })
}

export default function AssistantMessage({ model, source, answer, citations, typing }) {
  const links = clickableCitations(citations)
  const hint = model ? `${source === 'openai' ? 'OpenAI' : source} · ${model}` : undefined
  return (
    <div className="sc-answer" title={hint}>
      <span className="sc-avatar" aria-hidden="true">
        <Sparkles size={13} />
      </span>
      <div className="sc-bubble-body">
        {typing && !answer ? (
          <span className="sc-typing" aria-label="Đang trả lời">
            <i />
            <i />
            <i />
          </span>
        ) : (
          <TutorMessageContent content={answer} streaming={typing} />
        )}
        {links.length > 0 && (
          <div className="sc-citations">
            {links.map((c) => (
              <a key={c.url} href={c.url} target="_blank" rel="noreferrer">
                {c.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
