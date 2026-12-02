import { colorValue, eventLabels, initials } from '../renderers';
import { qualityLabels, sourceGuidanceText } from '../quality';
import type { AgentDefinition, OfficeEvent } from '../types';
import { displayTime, esc } from '../utils';

export const finalKey = 'final_trade_decision';
export type ChatMode = 'discussion' | 'activity';

export function isMessage(event: OfficeEvent) {
  return ['debate', 'report', 'decision'].includes(event.type);
}

export function avatarMarkup(author: string, color?: string) {
  return `<span class="chat-avatar" aria-hidden="true" style="--speaker:${colorValue(color || '#82909c')}">${esc(initials(author))}</span>`;
}

// Long analyst reports show a readable excerpt; expanding it retains the original Markdown.
export function messageBody(text: string, markdown: (value: string) => string) {
  if (!text) return '';
  if (text.length <= 600) return `<div class="chat-markdown" dir="auto">${markdown(text)}</div>`;
  const excerpt = text.slice(0, 290).trimEnd();
  return `<details class="chat-long"><summary><span class="chat-preview" dir="auto">${esc(excerpt)}…</span>
    <span class="chat-more">Đọc đầy đủ</span><span class="chat-less">Thu gọn</span></summary>
    <div class="chat-markdown" dir="auto">${markdown(text)}</div></details>`;
}

export function messageRow(event: OfficeEvent, agent: AgentDefinition | undefined, archived: boolean, markdown: (text: string) => string): string {
  const author = agent?.label || event.agent_id || 'Hệ thống';
  const time = archived ? '#' + event.seq : displayTime(event.time);
  const text = (typeof event.text === 'string' && event.text.trim()) || (typeof event.full_text === 'string' ? event.full_text.trim() : '');
  const label = event.type === 'tool_completed' && event.execution_status === 'error'
    ? 'Lỗi gọi công cụ' : eventLabels[event.type] || event.type;
  if (isMessage(event)) {
    return `<li class="chat-message" data-seq="${event.seq}">${avatarMarkup(author, agent?.color)}
      <div class="chat-message-main"><div class="chat-byline"><strong>${esc(author)}</strong><span>${esc(label)}</span><small>${esc(time)}</small></div>
      <div class="chat-bubble">${messageBody(text || event.rating || label, markdown)}</div></div></li>`;
  }
  const args = event.arguments && Object.keys(event.arguments).length ? JSON.stringify(event.arguments, null, 2) : '';
  const data = event.data_status ? qualityLabels[event.data_status] || event.data_status : '';
  const guidance = event.type === 'tool_completed' && event.data_status !== 'available'
    ? sourceGuidanceText(event.tool || '', event.data_status || '', text,
      typeof event.reason_code === 'string' ? event.reason_code : undefined) : '';
  const body = args || text || guidance ? `<details><summary>Chi tiết</summary>${guidance ? `<p>${esc(guidance)}</p>` : ''}${args ? `<pre>${esc(args)}</pre>` : ''}
    ${text ? `<div class="chat-raw" dir="auto">${esc(text)}</div>` : ''}
    ${event.truncated ? '<small>Nội dung đã được rút gọn trong bản ghi.</small>' : ''}</details>` : '';
  return `<li class="chat-activity" data-seq="${event.seq}"><div class="chat-byline"><small>${esc(time)}</small><strong>${esc(author)}</strong><span>${esc(label)}</span>
    ${event.tool ? `<code>${esc(event.tool)}</code>` : ''}${data ? `<span>${esc(data)}</span>` : ''}</div>${body}</li>`;
}
