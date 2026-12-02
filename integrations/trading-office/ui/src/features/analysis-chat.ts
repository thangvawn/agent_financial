import { assetPicker, bindAssetPicker, officeSymbol } from '../asset-picker';
import { icon } from '../icons';
import { statusLabels } from '../renderers';
import type { OfficeReport } from '../office_reports';
import type { AgentDefinition, OfficeEvent, Session } from '../types';
import { activeStatus, esc } from '../utils';
import { avatarMarkup, finalKey, isMessage, messageBody, messageRow, type ChatMode } from './chat-message';

interface ChatActions {
  newSession(ticker?: string): void;
  chooseSession(): void;
  readFinal(): void;
  downloadFinal(): void;
}

const pageSize = 80;

export class AnalysisChat {
  private session: Session | null = null;
  private mode: ChatMode = 'discussion';
  private speaker = '';
  private agents: Map<string, AgentDefinition>;
  private lastSeq: number | null = null;
  private processed = 0;
  private matched: OfficeEvent[] = [];
  private first = 0;
  private hadFinal = false;
  private reports: readonly OfficeReport[] = [];
  private recordedKeys = new Set<string>();
  private finalBody = '';
  private finalNotice = '';
  private savedHtml = '';
  private scroll: HTMLElement;
  private rows: HTMLElement;

  constructor(private root: HTMLElement, definitions: AgentDefinition[], private markdown: (text: string) => string, actions: ChatActions) {
    this.agents = new Map(definitions.map(a => [a.id, a]));
    root.innerHTML = `
      <header class="chat-header"><div class="chat-heading">${icon('chat')}<h1>Chat phân tích</h1></div>
        <button type="button" class="button secondary" data-chat="sessions">${icon('clock')}Chọn phiên</button></header>
      <div class="chat-tools"><div role="group" aria-label="Nội dung hiển thị">
        <button type="button" data-mode="discussion" aria-pressed="true">Hội thoại</button>
        <button type="button" data-mode="activity" aria-pressed="false">Hoạt động</button></div>
        <select aria-label="Lọc theo người gửi"><option value="">Mọi agent</option><option value="system">Hệ thống</option>
        ${definitions.map(a=>`<option value="${esc(a.id)}">${esc(a.label)}</option>`).join('')}</select></div>
      <div class="chat-thread" role="region" tabindex="0" aria-label="Tin nhắn của phiên">
        <div class="chat-content">
          <div class="chat-request" hidden><small>Yêu cầu phân tích</small><div></div></div>
          <button type="button" class="chat-older" data-chat="older" hidden>Xem các mục trước</button>
          <ol class="chat-rows" aria-label="Tin nhắn và hoạt động" aria-live="polite" aria-relevant="additions"></ol><div class="chat-saved"></div>
          <article class="chat-final" aria-label="Tin nhắn báo cáo cuối" hidden>
            <div class="chat-final-title">${icon('document')}<strong>Báo cáo cuối</strong><span></span></div>
            <small class="chat-final-author"></small><div class="chat-final-body" dir="auto"></div>
            <details class="chat-final-notice" hidden><summary>Thông tin về báo cáo</summary><div class="chat-markdown"></div></details>
            <div class="chat-final-actions"><button type="button" class="button primary" data-chat="read">Đọc báo cáo</button>
              <button type="button" class="button secondary" data-chat="download">${icon('download')}Tải .md</button></div>
          </article>
          <div class="chat-empty" hidden><span class="chat-empty-icon">${icon('chat')}</span><h2></h2><p></p>
            <button type="button" class="button secondary" data-chat="new">Phân tích mới</button></div>
        </div>
      </div>
      <div class="chat-footer"><span class="chat-state" role="status"></span>
        <button type="button" data-chat="final" hidden>Báo cáo cuối</button>
        <button type="button" data-chat="latest" hidden>Tới mục mới nhất ↓</button></div>
      <form class="chat-composer">${assetPicker('chat-asset')}
        <button class="button primary" type="submit">${icon('send')}Phân tích</button></form>`;
    this.scroll = this.el('.chat-thread');
    this.rows = this.el('.chat-rows');
    this.scroll.addEventListener('scroll', () => this.updateLatest());
    const sender = this.el<HTMLSelectElement>('.chat-tools select');
    sender.addEventListener('change', () => this.filterAgent(sender.value));
    root.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button');
      if (!button) return;
      if (button.dataset.mode) {
        this.mode = button.dataset.mode as ChatMode;
        root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        this.lastSeq = null;
        this.sync(this.session);
      }
      switch (button.dataset.chat) {
        case 'new': actions.newSession(); break;
        case 'sessions': actions.chooseSession(); break;
        case 'read': case 'final': actions.readFinal(); break;
        case 'download': actions.downloadFinal(); break;
        case 'latest': this.scroll.scrollTop = this.scroll.scrollHeight; break;
        case 'older': this.showEarlier(); break;
      }
    });
    const input = this.el<HTMLInputElement>('.chat-composer input');
    bindAssetPicker(input);
    this.el('form').addEventListener('submit', event => {
      event.preventDefault();
      const ticker = officeSymbol(input.value);
      if (ticker && !/^[A-Z0-9^][A-Z0-9.^=_-]{0,39}$/.test(ticker)) {
        input.setCustomValidity('Nhập một mã tài sản, ví dụ FPT, AAPL hoặc BTC-USD.');
        input.reportValidity();
        return;
      }
      actions.newSession(ticker || undefined);
    });
  }

  private el<T extends HTMLElement = HTMLElement>(selector: string): T {
    return this.root.querySelector<T>(selector)!;
  }

  filterAgent(id: string) {
    this.speaker = id;
    this.el<HTMLSelectElement>('.chat-tools select').value = id;
    this.lastSeq = null;
    this.sync(this.session);
  }

  private accepts(event: OfficeEvent) {
    if (this.speaker && (event.agent_id || 'system') !== this.speaker) return false;
    if (this.mode === 'activity') return !isMessage(event);
    if (this.hadFinal && (event.report_key === finalKey || event.type === 'decision')) return false;
    return isMessage(event);
  }

  private markup(events: OfficeEvent[]) {
    return events.map(e => messageRow(e, this.agents.get(e.agent_id || ''), this.session?.mode === 'archive', this.markdown)).join('');
  }

  private nearEnd() { return this.scroll.scrollHeight - this.scroll.clientHeight - this.scroll.scrollTop < 40; }

  private updateLatest() {
    const atEnd = this.nearEnd();
    this.el('[data-chat=latest]').hidden = atEnd;
    this.el('[data-chat=final]').hidden = !this.hadFinal || (atEnd && !this.el('.chat-final').hidden);
  }

  private showEarlier() {
    const next = Math.max(0, this.first - pageSize);
    const height = this.scroll.scrollHeight;
    this.rows.insertAdjacentHTML('afterbegin', this.markup(this.matched.slice(next, this.first)));
    this.first = next;
    this.el('.chat-older').hidden = !next;
    this.scroll.scrollTop += this.scroll.scrollHeight - height;
    this.updateLatest();
  }

  sync(session: Session | null, reports = this.reports) {
    this.reports = reports;
    const follow = this.nearEnd();
    const switched = session?.id !== this.session?.id;
    if (switched) {
      this.lastSeq = null;
      this.speaker = '';
      this.finalBody = '';
      this.finalNotice = '';
      this.el<HTMLSelectElement>('.chat-tools select').value = '';
      this.el<HTMLDetailsElement>('.chat-final-notice').open = false;
    }
    this.session = session;
    const hasFinal = !!session?.reports?.[finalKey]?.trim();
    const changedFinal = hasFinal !== this.hadFinal;
    this.hadFinal = hasFinal;
    const events = session?.events || [];
    const replaceDecision = changedFinal && this.matched.some(e => e.report_key === finalKey || e.type === 'decision');
    const reset = this.lastSeq === null || replaceDecision || events[this.processed - 1]?.seq !== this.lastSeq;
    const request = this.el('.chat-request');
    request.hidden = !session || this.mode !== 'discussion' || Boolean(this.speaker);
    if (session) {
      this.el('.chat-request small').textContent = session.mode === 'archive' ? 'Phiên lưu trữ' : 'Yêu cầu phân tích';
      this.el('.chat-request div').textContent = `Phân tích ${session.ticker} · ${session.date}`;
    }

    if (reset) {
      this.matched = events.filter(e => this.accepts(e));
      this.first = Math.max(0, this.matched.length - pageSize);
      this.rows.innerHTML = this.markup(this.matched.slice(this.first));
    } else if (events.length > this.processed) {
      const added = events.slice(this.processed).filter(e => this.accepts(e));
      this.matched.push(...added);
      this.rows.insertAdjacentHTML('beforeend', this.markup(added));
    }
    if (reset) this.recordedKeys.clear();
    for (let i = reset ? 0 : this.processed; i < events.length; i++) {
      const key = events[i].report_key;
      if (key) this.recordedKeys.add(key);
    }
    this.lastSeq = events.at(-1)?.seq ?? null;
    this.processed = events.length;
    this.el('.chat-older').hidden = !this.first;
    const supplemental = this.syncReports();
    const empty = this.el('.chat-empty');
    empty.hidden = this.matched.length > 0 || supplemental;
    if (!empty.hidden) {
      this.el('.chat-empty h2').textContent = !session ? 'Bắt đầu cuộc phân tích' : this.speaker ? 'Chưa có nội dung từ agent này' : 'Chưa có nội dung';
      this.el('.chat-empty p').textContent = !session ? 'Nhập mã tài sản bên dưới hoặc chọn một phiên đã lưu.'
        : activeStatus(session.status) ? 'Trao đổi của đội phân tích sẽ xuất hiện tại đây.' : 'Thử đổi bộ lọc hoặc chọn phiên khác.';
      this.el('[data-chat=new]').hidden = !!session;
    }
    const state = this.el('.chat-state');
    const working = session && activeStatus(session.status);
    const running = working ? Object.keys(session.agents).filter(id=>session.agents[id].status === 'running').map(id=>this.agents.get(id)?.label || id) : [];
    const label = !session ? 'Chưa chọn phiên' : running.length ? running.join(', ') + ' đang làm việc…'
      : hasFinal ? (statusLabels[session.status] || session.status) + ' · Đã có báo cáo cuối'
      : (statusLabels[session.status] || session.status) + (working ? '' : ' · Chưa có báo cáo cuối');
    if (state.textContent !== label) state.textContent = label;
    state.dataset.state = session?.status || 'idle';
    if (switched || follow) this.scroll.scrollTop = this.scroll.scrollHeight;
    this.updateLatest();
  }

  private syncReports(): boolean {
    const reports = this.reports;
    const report = reports.find(r => r.key === finalKey);
    const showFinal = !!report && this.mode === 'discussion' && (!this.speaker || report.agent.id === this.speaker);
    this.el('.chat-final').hidden = !showFinal;
    if (report && showFinal) {
      this.el('.chat-final-title span').textContent = this.session?.final_rating || '';
      this.el('.chat-final-author').textContent = report.author;
      if (report.body !== this.finalBody) {
        this.el('.chat-final-body').innerHTML = messageBody(report.body, this.markdown);
        this.finalBody = report.body;
      }
      this.el('.chat-final-notice').hidden = !report.notice;
      if (report.notice !== this.finalNotice) {
        this.el('.chat-final-notice div').innerHTML = this.markdown(report.notice);
        this.finalNotice = report.notice;
      }
    }
    // Some imported sessions retain reports without the event that originally announced them.
    const saved = this.mode === 'discussion' ? reports.filter(r => r.key !== finalKey && !r.key.startsWith('agent:') &&
      !this.recordedKeys.has(r.key) && (!this.speaker || r.agent.id === this.speaker)) : [];
    const html = saved.map(r=>`<article class="chat-message">${avatarMarkup(r.author,r.agent.color)}
      <div class="chat-message-main"><div class="chat-byline"><strong>${esc(r.author)}</strong><small>Bản lưu</small></div>
      <div class="chat-bubble">${messageBody(r.body, this.markdown)}</div></div></article>`).join('');
    const host = this.el('.chat-saved');
    if (this.savedHtml !== html) { host.innerHTML = html; this.savedHtml = html; }
    return showFinal || saved.length > 0;
  }
}
