import { icon } from '../icons';
import { qualityLabel } from '../quality';
import { colorValue, initials, statusLabels } from '../renderers';
import type { AgentView, SessionSummary } from '../types';
import { $, esc, activeStatus } from '../utils';

export const teamNames: Record<string, string> = {
  analysis:'Phân tích thị trường', research:'Nghiên cứu', trading:'Giao dịch',
  risk:'Quản trị rủi ro', portfolio:'Danh mục',
};

function fold(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd').trim();
}

function displayDate(date: string) {
  return date.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');
}

function sessionKind(session: SessionSummary) {
  if (session.mode === 'archive') return 'Lưu trữ';
  if (session.mode === 'demo') return 'Minh họa';
  return statusLabels[session.status] || session.status;
}

const timeFormat = new Intl.DateTimeFormat('vi-VN', {timeZone:'Asia/Ho_Chi_Minh', hour:'2-digit', minute:'2-digit'});

function sessionTime(session: SessionSummary) {
  const time = new Date(session.created_at);
  return Number.isNaN(time.valueOf()) ? '' : timeFormat.format(time);
}

// Imported runs may share the same instrument, analysis date and creation minute.
function sessionDates(items: SessionSummary[]) {
  const dates = new Map<string, string>();
  const groups = new Map<string, SessionSummary[]>();
  for (const item of items) {
    const key = item.ticker + '/' + item.date;
    const group = groups.get(key) || [];
    group.push(item);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    const times = group.map(sessionTime);
    const frequencies = new Map<string, number>();
    for (const time of times) frequencies.set(time, (frequencies.get(time) || 0) + 1);
    group.forEach((item, i) => {
      const date = displayDate(item.date);
      if (group.length === 1) dates.set(item.id, date);
      else {
        const time = times[i];
        const detail = time && frequencies.get(time) === 1 ? time : '#' + item.id.slice(-8);
        dates.set(item.id, date + ' · ' + detail);
      }
    });
  }
  return dates;
}

const rendered = new WeakMap<HTMLElement, string>();

// A poll can repaint a list while someone is navigating its rows with the keyboard.
function renderList(host: HTMLElement, html: string) {
  if (rendered.get(host) === html) return;
  const button = document.activeElement?.closest<HTMLElement>('button');
  const focusId = button && host.contains(button) ? button.id : '';
  const scroll = host.closest<HTMLElement>('.rail-scroll')!;
  const top = scroll.scrollTop;
  host.innerHTML = html;
  rendered.set(host, html);
  if (focusId) document.getElementById(focusId)?.focus({preventScroll:true});
  scroll.scrollTop = top;
}

export class OfficeSidebar {
  private sessions: SessionSummary[] = [];
  private current: SessionSummary | null = null;
  private agents: AgentView[] = [];
  private selected: string | null = null;
  private collapsedTeams = new Set<string>();
  private dates = new Map<string, string>();
  private switcher = $<HTMLButtonElement>('#session-switch');
  private agentSearch = $<HTMLInputElement>('#agent-search');
  private sessionSearch = $<HTMLInputElement>('#session-search');

  constructor() {
    this.switcher.addEventListener('click', () => this.showSessions(!this.picking));
    this.sessionSearch.addEventListener('input', () => this.renderSessions());
    this.agentSearch.addEventListener('input', () => this.renderAgents());
    $('#roster').addEventListener('click', event => {
      const group = (event.target as Element).closest<HTMLElement>('[data-team]')?.dataset.team;
      if (!group) return;
      if (this.collapsedTeams.has(group)) this.collapsedTeams.delete(group);
      else this.collapsedTeams.add(group);
      this.renderAgents();
    });
  }

  get picking() { return !$('#session-picker').hidden; }

  showSessions(open: boolean, focus = true) {
    this.switcher.setAttribute('aria-expanded', String(open));
    $('#session-picker').hidden = !open;
    $('#team-pane').hidden = open;
    if (open) {
      this.sessionSearch.value = '';
      this.renderSessions();
      $('#session-list [aria-current="true"]')?.scrollIntoView({block:'nearest'});
      if (focus) this.sessionSearch.focus({preventScroll:true});
    } else if (focus) this.switcher.focus({preventScroll:true});
  }

  updateSessions(items: SessionSummary[], current: SessionSummary | null) {
    this.sessions = items;
    this.current = current;
    this.dates = sessionDates(items);
    const date = current ? this.dates.get(current.id) || displayDate(current.date) : '';
    $('#rail-ticker').textContent = current?.ticker || 'Chọn phiên';
    $('#rail-date').textContent = current ? date + ' · ' + sessionKind(current) : 'Chưa chọn phiên';
    this.switcher.setAttribute('aria-label', current ? 'Đổi phiên, ' + current.ticker + ', ' + date : 'Chọn phiên phân tích');
    if (this.picking) this.renderSessions();
  }

  updateAgents(agents: AgentView[], selected: string | null) {
    this.agents = agents;
    this.selected = selected;
    this.renderAgents();
  }

  private renderSessions() {
    const query = fold(this.sessionSearch.value);
    const matches = this.sessions.filter(item => fold([item.ticker,item.date,this.dates.get(item.id),item.id].join(' ')).includes(query));
    $('#session-count').textContent = String(matches.length);
    const rows = matches.map(item => {
      const current = item.id === this.current?.id;
      return `<div class="rail-run-row"><button type="button" class="rail-run" id="rail-run-${esc(item.id)}" data-session="${esc(item.id)}" aria-current="${current}">
        <span><strong>${esc(this.dates.get(item.id))}</strong><small>${esc(item.ticker)} · ${esc(sessionKind(item))}</small></span>
        ${current ? icon('check') : ''}</button>
        ${activeStatus(item.status) ? '' : `<button type="button" class="rail-delete" id="delete-${esc(item.id)}" data-delete-session="${esc(item.id)}" aria-label="Xóa phiên ${esc(item.ticker)} ngày ${esc(this.dates.get(item.id))}">Xóa</button>`}
      </div>`;
    });
    const empty = query ? 'Không tìm thấy phiên phù hợp.' : 'Chưa có phiên phân tích.';
    renderList($('#session-list'), rows.join('') || `<p class="rail-empty">${empty}</p>`);
  }

  private renderAgents() {
    const query = fold(this.agentSearch.value);
    const groups = new Map<string, AgentView[]>();
    for (const agent of this.agents) {
      const team = teamNames[agent.team] || agent.team;
      if (!fold([agent.label, team, agent.team, agent.role].join(' ')).includes(query)) continue;
      const members = groups.get(agent.team) || [];
      members.push(agent);
      groups.set(agent.team, members);
    }
    const count = [...groups.values()].reduce((n, members) => n + members.length, 0);
    $('#agent-count').textContent = query ? count + '/' + this.agents.length : String(count);
    const sections = [...groups].map(([team, members]) => {
      const expanded = Boolean(query) || !this.collapsedTeams.has(team);
      const label = esc(teamNames[team] || team);
      const id = esc(team);
      const heading = query ? `<div class="rail-group-label">${label}</div>` :
        `<button class="rail-group-toggle" id="rail-group-${id}" data-team="${id}" aria-expanded="${expanded}" aria-controls="rail-members-${id}">
          ${icon('arrow')}<span>${label}</span><small>${members.length}</small></button>`;
      return `<section class="rail-group">${heading}<div id="rail-members-${id}" ${expanded ? '' : 'hidden'}>${members.map(agent => this.agentRow(agent)).join('')}</div></section>`;
    });
    renderList($('#roster'), sections.join('') || '<p class="rail-empty">Không tìm thấy agent phù hợp.</p>');
  }

  private agentRow(agent: AgentView) {
    const issue = qualityLabel(agent);
    const failed = agent.status === 'error';
    const status = failed ? statusLabels.error : agent.tool || issue || statusLabels[agent.status] || agent.status;
    const detail = failed && issue ? status + ' · ' + issue : status;
    const tone = failed ? 'error' : issue ? 'warning' : agent.status;
    return `<button type="button" class="roster-agent rail-agent" id="rail-agent-${esc(agent.id)}" data-agent="${esc(agent.id)}"
      aria-pressed="${agent.id === this.selected}" title="${esc(agent.label + ' · ' + detail)}">
      <span class="rail-initials" aria-hidden="true" style="--agent-color:${colorValue(agent.color)}">${esc(initials(agent.label))}</span>
      <span class="rail-agent-name">${esc(agent.label)}</span>
      <span class="rail-status" data-tone="${esc(tone)}">${esc(status)}</span></button>`;
  }
}
