import type {AgentDefinition, AgentView, Session} from './types';
import {reportNotice, reportText} from './quality';

export interface OfficeReport {
  key: string;
  title: string;
  author: string;
  agent: AgentView;
  body: string;
  notice: string;
}

const titles: Record<string, string> = {
  final_trade_decision: 'Kết luận cuối cùng',
  investment_plan: 'Kết luận nghiên cứu',
  trader_investment_plan: 'Kế hoạch giao dịch',
  market_report: 'Phân tích thị trường',
  sentiment_report: 'Tâm lý thị trường',
  news_report: 'Tin tức & sự kiện',
  fundamentals_report: 'Phân tích cơ bản',
};

/** Read saved outputs directly; a report remains accessible without a roster owner. */
export function collectOfficeReports(snapshot: Session | null, definitions: AgentDefinition[]): OfficeReport[] {
  if (!snapshot) return [];
  const result: OfficeReport[] = [];
  const represented = new Set<string>();
  const order = Object.keys(titles);
  const entries = Object.entries(snapshot.reports || {}).filter(([, body]) => typeof body === 'string' && body.trim());
  entries.sort(([a], [b]) => (order.includes(a) ? order.indexOf(a) : order.length) - (order.includes(b) ? order.indexOf(b) : order.length));
  for (const [key, body] of entries) {
    const owner = snapshot.report_owners?.[key];
    const definition = owner === null ? undefined : definitions.find(a => typeof owner === 'string' ? a.id === owner : a.report_key === key);
    const agent: AgentView = {
      ...(definition || {id: owner || 'system', node: '', label: owner === null ? 'Kiểm tra hệ thống' : owner || 'Báo cáo phiên', role: '', team: 'system', color: '#b4d4b7'}),
      ...(definition ? snapshot.agents[definition.id] : {}),
      status: definition ? snapshot.agents[definition.id]?.status || 'completed' : 'completed',
      report_key: key,
    };
    represented.add(agent.id);
    result.push({key, title: titles[key] || key.replaceAll('_', ' '), author: agent.label, agent, body, notice: reportNotice(agent, snapshot)});
  }
  // Debate participants may have a recorded output without a standalone report key.
  for (const definition of definitions) {
    if (represented.has(definition.id)) continue;
    const agent = {...definition, ...snapshot.agents[definition.id], status: snapshot.agents[definition.id]?.status || 'waiting'} as AgentView;
    const body = reportText(agent, snapshot);
    if (!body?.trim()) continue;
    result.push({key: `agent:${agent.id}`, title: agent.label, author: agent.label, agent, body, notice: reportNotice(agent, snapshot)});
  }
  return result;
}

export function officeReportDownload(snapshot: Session, report: OfficeReport) {
  return {
    name: `${snapshot.ticker}-${report.key}-${snapshot.date}.md`.replace(/[^a-zA-Z0-9._-]/g, '_'),
    content: `# ${report.title}\n\n${snapshot.ticker} · ${snapshot.date} · ${report.author}\n\n${report.notice ? report.notice + '\n\n' : ''}${report.body}`,
  };
}
