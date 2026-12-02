import type { AgentView, OfficeEvent, Session } from './types';
import { qualityLabels, qualityLabel as agentQuality, reportText, reportNotice } from './quality';
import { esc } from './utils';

export const AGENT_THOUGHTS: Record<string, string> = {
  market: 'Đang soi biểu đồ nến, khối lượng & chỉ báo RSI, MACD…',
  social: 'Đang quét tâm lý mạng xã hội & chỉ số Fear & Greed…',
  news: 'Đang đọc tin tức vĩ mô và sự kiện thị trường mới…',
  fundamentals: 'Đang đối chiếu chỉ số định giá P/E, doanh thu & nợ…',
  bull: 'Đang chuẩn bị luận điểm bảo vệ xu hướng tăng giá…',
  bear: 'Đang cảnh báo các rủi ro và áp lực bán tiềm ẩn…',
  research_manager: 'Đang cân bằng phản biện giữa hai phe Bull & Bear…',
  trader: 'Đang tính toán điểm vào lệnh, Stop Loss & Take Profit…',
  aggressive: 'Ưu tiên vị thế chủ động nắm bắt cơ hội tăng trưởng…',
  conservative: 'Ưu tiên phòng vệ chặt chẽ để bảo toàn vốn danh mục…',
  neutral: 'Khuyến nghị giải ngân thận trọng theo từng bước…',
  portfolio_manager: 'Đang thẩm định toàn bộ ý kiến để ra quyết định cuối…',
};

export const statusLabels: Record<string, string> = {
  idle: 'Chưa bắt đầu',
  waiting: 'Đang chờ',
  running: 'Đang làm việc',
  completed: 'Hoàn tất',
  error: 'Có lỗi',
  skipped: 'Bỏ qua',
  cancelled: 'Đã dừng',
  queued: 'Đang chờ',
  starting: 'Đang khởi động'
};

export const eventLabels: Record<string, string> = {
  session_started: 'Bắt đầu phiên',
  agent_started: 'Bắt đầu phân tích',
  agent_completed: 'Hoàn tất công việc',
  tool_started: 'Đang gọi công cụ',
  tool_completed: 'Công cụ hoàn tất',
  report: 'Báo cáo mới',
  debate: 'Lượt tranh luận',
  decision: 'Quyết định',
  session_completed: 'Phiên hoàn tất',
  session_cancelled: 'Đã dừng phiên',
  session_error: 'Phiên gặp lỗi',
  error: 'Có lỗi'
};

export function statusBadge(status: string): string {
  return `<span class="status-badge status-${esc(status)}"><span class="status-dot"></span>${esc(statusLabels[status] || status)}</span>`;
}

export function agentBadge(agent: AgentView): string {
  const warning = agentQuality(agent);
  return statusBadge(agent.status) + (warning ? `<span class="quality-warning">${esc(warning)}</span>` : '');
}

export function eventLabel(event: OfficeEvent): string {
  return event.data_status ? qualityLabels[event.data_status] || event.data_status : eventLabels[event.type] || event.type;
}

export function colorValue(value: string): string {
  return /^#[0-9a-f]{3,8}$/i.test(value) ? value : '#9bc8ac';
}

export function initials(label: string): string {
  return label.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
}

export function avatar(agent: AgentView, large = false): string {
  return `<span class="agent-avatar ${large ? 'large' : ''}" style="--agent-color:${colorValue(agent.color)}">${esc(initials(agent.label))}<i class="avatar-status status-${esc(agent.status)}"></i></span>`;
}

export function downloadReportFile(snapshot: Session | null, agent: AgentView | undefined): void {
  if (!snapshot || !agent) return;
  const body = reportText(agent, snapshot);
  const content = body ? reportNotice(agent, snapshot) + '\n\n' + body : undefined;
  if (!content) return;
  const blob = new Blob([`# ${agent.label}\n\n${snapshot.ticker} · ${snapshot.date}\n\n${content}`], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${snapshot.ticker}-${agent.id}-${snapshot.date}.md`.replace(/[^a-zA-Z0-9._-]/g, '_');
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
