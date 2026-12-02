import ChatBubble from '../../../../shared/agentic/ChatBubble'

export default function QuantChatEntry({ open, floating, onToggle, panelsOpen, children }) {
  if (open && !floating) return children
  return (
    <ChatBubble label="Quant" chart open={open && floating} hidden={panelsOpen && !open} onToggle={onToggle}>
      {floating && children}
    </ChatBubble>
  )
}
