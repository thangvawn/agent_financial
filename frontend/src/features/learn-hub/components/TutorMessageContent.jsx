import { memo } from 'react'
import 'katex/dist/katex.min.css'
import { renderChatDocument } from './chatMarkdown'
import './chat-document.css'

function TutorMessageContent({ content, streaming = false }) {
  if (!content) return null
  return <div className="chat-document" dangerouslySetInnerHTML={{ __html: renderChatDocument(content, streaming) }} />
}

export default memo(TutorMessageContent)
