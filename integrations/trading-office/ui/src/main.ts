import {api, OfficeUnavailable} from './transport';
import MarkdownIt from 'markdown-it';
import {installTabKeyboard} from './components/dom';
import type { OfficeScene } from './scene';
import {AnalysisChat} from './features/analysis-chat';
import {ResearchView} from './features/research';
import {OfficeSidebar, teamNames} from './features/office-sidebar';
import type { AgentView, Bootstrap, OfficeEvent, Session, SessionSummary } from './types';
import { applyEvent, systemAgent, reportText, reportNotice } from './quality';
import { $, esc, displayTime, activeStatus } from './utils';
import { icon } from './icons';
import { initialHtml } from './template';
import { statusLabels, eventLabels, agentBadge, eventLabel, avatar, downloadReportFile, AGENT_THOUGHTS } from './renderers';
import { openRunDialog, submitRunForm } from './dialog';
import { OfficeReportReader } from './office_report_reader';
import { collectOfficeReports } from './office_reports';
import './style.css';

const md = new MarkdownIt({ html: false, linkify: true, breaks: true });
const defLink = md.renderer.rules.link_open || ((tokens, idx, opts, _env, self) => self.renderToken(tokens, idx, opts));
md.renderer.rules.link_open = (tokens, idx, opts, env, self) => {
  tokens[idx].attrSet('target', '_blank'); tokens[idx].attrSet('rel', 'noopener noreferrer');
  return defLink(tokens, idx, opts, env, self);
};
md.renderer.rules.image = (tokens, idx) => `<span class="report-image">[Hình: ${esc(tokens[idx].content)}]</span>`;

let bootstrap: Bootstrap; let sessions: SessionSummary[] = []; let session: Session | null = null;
let selectedId: string | null = null; let office: OfficeScene | null = null;
let source: AbortController | null = null; let reconnect: ReturnType<typeof setTimeout> | undefined;
const views = ['research','office','workflow','chat'] as const;
type WorkspaceView = typeof views[number];
let sessionRequest = 0; let view: WorkspaceView = 'office';
let researchView: ResearchView | null = null;
let analysisChat: AnalysisChat | null = null;
let sceneLoading: Promise<void> | null = null;
const scrollPositions = new Map<string,number>();
let restoringRoute = false;
let inspectorTab: 'report' | 'activity' = 'report'; let eventFilter = 'all';
let replayIndex: number | null = null; let replayTimer: ReturnType<typeof setInterval> | undefined;
let replaySpeed = 1; let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderQueued = false; let disposed = false;

try { const density = localStorage.getItem('agenttrading-density'); if (density) document.documentElement.dataset.density = density; } catch {}
const embedded = window.parent !== window && new URLSearchParams(location.search).get('embed') === 'northstar';
document.documentElement.toggleAttribute('data-embedded', embedded);
function syncTheme() {
  let theme: string | null | undefined;
  try {
    theme = embedded ? parent.document.documentElement.dataset.theme : localStorage.getItem('public-beta.theme');
  } catch { /* Default for standalone viewers without storage. */ }
  document.documentElement.dataset.officeTheme = theme === 'light' ? 'light' : 'dark';
}
syncTheme();
if (embedded) {
  const observer = new MutationObserver(syncTheme);
  observer.observe(parent.document.documentElement, {attributes:true, attributeFilter:['data-theme']});
  window.addEventListener('pagehide', () => observer.disconnect(), {once:true});
} else {
  window.addEventListener('storage', syncTheme);
}
$('#app').innerHTML = initialHtml;
installTabKeyboard(document);
$('.skip-link').addEventListener('click',event=>{event.preventDefault();$('#workspace').focus({preventScroll:true});});
const reportReader = new OfficeReportReader(source => md.render(source));
const sidebar = new OfficeSidebar();
const narrowShell = window.matchMedia('(max-width: 1000px)');
function setSidebarOpen(open: boolean, focus = false) {
  $('#sidebar').classList.toggle('collapsed', !open);
  $('.team-toggle').setAttribute('aria-expanded', String(open));
  $('.rail-backdrop').hidden = !open || !narrowShell.matches;
  $('.main-shell').inert = open && narrowShell.matches;
  if (!open && sidebar.picking) sidebar.showSessions(false, false);
  if (focus) (open ? $('#session-switch') : $('.team-toggle')).focus({preventScroll:true});
}
setSidebarOpen(!narrowShell.matches);
narrowShell.addEventListener('change', event => setSidebarOpen(!event.matches));

const toast = (msg: string) => { $('#toast').textContent = msg; $('#toast').hidden = false; window.setTimeout(() => { $('#toast').hidden = true; }, 6000); };
const setConn = (msg: string) => { $('#connection-label').textContent = msg; };
const agName = (id?: string | null) => bootstrap?.agents.find(a => a.id === id)?.label || 'Điều phối';

function visibleSession(): Session | null {
  if (!session || replayIndex === null) return session;
  const snap: Session = { ...session, status: 'waiting', final_rating: undefined, error: undefined, agents: Object.fromEntries(bootstrap.agents.map(a => [a.id, { status: session!.agents[a.id]?.status === 'skipped' ? 'skipped' : 'waiting' }])), reports: {}, report_owners: {}, report_quality: {}, events: session.events.slice(0, replayIndex) };
  snap.events.forEach(ev => applyEvent(snap, ev));
  return snap;
}
const agentsView = (): AgentView[] => {
  const snap = visibleSession();
  return bootstrap.agents.map(a => {
    const rt = snap?.agents[a.id] || { status: session ? 'waiting' : 'idle' };
    const evs = snap?.events.filter(e => e.agent_id === a.id);
    const last = evs && evs.length ? evs[evs.length - 1] : undefined;
    let thought: string | undefined;
    if (last?.text) thought = last.text.replace(/^[#*\s-]+/, '').slice(0, 85).trim() + '…';
    else if (last?.tool) thought = `Gọi công cụ ${last.tool}…`;
    else if (rt.status === 'running') thought = AGENT_THOUGHTS[a.id] || 'Đang xử lý dữ liệu…';
    return { ...a, ...rt, thought };
  });
};
const queueRender = () => { if (renderQueued) return; renderQueued = true; requestAnimationFrame(() => { renderQueued = false; if (!disposed) render(); }); };

function render() {
  if (!bootstrap) return;
  const snap = visibleSession(); const agents = agentsView(); const selected = (selectedId === 'system' ? systemAgent(snap) : agents.find(a => a.id === selectedId)) || agents[0];
  if (selected) selectedId = selected.id;
  const active = agents.filter(a => a.status === 'running').length; const comp = agents.filter(a => a.status === 'completed').length;
  const reportCount = reportReader.sync(snap, bootstrap.agents);
  $<HTMLButtonElement>('.office-results-button').disabled = reportCount === 0;
  sidebar.updateAgents(agents, selectedId);
  $<HTMLButtonElement>('[data-action="cancel"]').hidden = !(session && activeStatus(session.status) && session.mode !== 'archive');
  $('#stage-status').innerHTML = `<span class="status-dot ${active ? 'status-running' : ''}"></span>${replayIndex !== null ? 'Xem lại' : session?.mode === 'demo' ? 'Minh họa' : active ? `${active} agent đang chạy` : 'Sẵn sàng'}`;
  $('#office-footer').innerHTML = `<div class="office-legend"><span><i class="legend-dot running"></i>Chạy <b>${active}</b></span><span><i class="legend-dot completed"></i>Xong <b>${comp}</b></span><span><i class="legend-dot waiting"></i>Chờ <b>${agents.filter(a => a.status === 'waiting' || a.status === 'idle').length}</b></span></div><span class="office-total">${agents.length} agent</span>`;
  const teams = [...new Set(agents.map(a => a.team))];
  $('#workflow-view').innerHTML = teams.map((team, idx) => `<section class="workflow-column"><div class="workflow-team"><span>${String(idx + 1).padStart(2, '0')}</span><h3>${esc(teamNames[team] || team)}</h3></div>${agents.filter(a => a.team === team).map(a => `<button class="workflow-card ${a.id === selectedId ? 'selected' : ''}" data-agent="${esc(a.id)}">${avatar(a)}<strong>${esc(a.label)}</strong><span class="workflow-role">${esc(a.role)}</span>${agentBadge(a)}${a.tool ? `<code>${esc(a.tool)}</code>` : ''}</button>`).join('')}</section>`).join('');
  if (selected) {
    $('#agent-detail').innerHTML = `<div class="agent-profile">${avatar(selected, true)}<div><h2>${esc(selected.label)}</h2><p>${esc(teamNames[selected.team] || selected.team)}</p></div></div><p class="agent-role">${esc(selected.role)}</p><div class="agent-meta">${agentBadge(selected)}${selected.elapsed !== undefined ? `<span class="elapsed">${Number(selected.elapsed).toFixed(1)}s</span>` : ''}</div>${selected.tool ? `<div class="current-tool">${icon('signal')}<span>Đang gọi <code>${esc(selected.tool)}</code></span></div>` : ''}`;
    const report = reportText(selected, snap); const evs = snap?.events.filter(e => selected.id === 'system' ? !e.agent_id : e.agent_id === selected.id) || [];
    if (inspectorTab === 'report') setContent($('#inspector-content'), report ? `<article class="markdown">${md.render(reportNotice(selected, snap) + '\n\n' + report)}</article>` : `<div class="inspector-empty"><span class="empty-symbol">${icon('document')}</span><h3>${selected.status === 'running' ? 'Đang phân tích…' : 'Chờ góc nhìn'}</h3><p>Báo cáo của agent sẽ hiển thị tại đây khi hoàn tất.</p></div>`);
    else setContent($('#inspector-content'), evs.length ? `<div class="agent-events">${evs.slice().reverse().map(e => `<article><div><span class="event-kind">${esc(eventLabel(e))}</span><small>${session?.mode === 'archive' ? `#${e.seq}` : displayTime(e.time)}</small></div><strong>${esc(e.title || e.tool || agName(e.agent_id))}</strong>${e.tool_call_id ? '<small>ID: ' + esc(e.tool_call_id) + '</small>' : ''}${e.arguments ? '<pre class="tool-arguments">' + esc(JSON.stringify(e.arguments, null, 2)) + '</pre>' : ''}${e.text ? `<div class="markdown">${md.render(e.text)}</div>` : ''}</article>`).join('')}</div>` : '<div class="inspector-empty"><span class="empty-symbol">' + icon('signal') + '</span><h3>Chưa có hoạt động</h3></div>');
    $('#report-caption').textContent = replayIndex !== null ? `Sự kiện ${replayIndex}` : 'Báo cáo phiên';
    $<HTMLButtonElement>('[data-action="download"]').disabled = !report;
    $<HTMLButtonElement>('[data-action="read-agent-report"]').disabled = !report;
  }
  $('#system-agent').hidden = !systemAgent(snap);
  const notice = $('#notice'); const warns: string[] = [];
  if (session?.mode === 'archive') warns.push('BẢN GHI LƯU TRỮ · Thời gian dựng lại từ log.');
  if (session?.mode === 'demo') warns.push('PHIÊN MINH HỌA · Không gọi mô hình thực tế.');
  if (snap?.final_rating === 'REVIEW') warns.push('REVIEW · Chưa có lệnh giao dịch được duyệt.');
  if (session?.error) warns.push(`Lỗi: ${session.error}`);
  notice.textContent = warns.join(' · '); notice.hidden = !warns.length;
  const events = snap?.events || []; const filtered = eventFilter === 'all' ? events : events.filter(e => e.agent_id === eventFilter);
  $('#event-count').textContent = String(events.length);
  $('#timeline').innerHTML = filtered.length ? filtered.slice(-60).reverse().map(e => `<button class="timeline-event" ${e.agent_id ? `data-agent="${esc(e.agent_id)}"` : 'data-action="noop"'}><span class="event-time">${session?.mode === 'archive' ? `#${String(e.seq).padStart(3, '0')}` : displayTime(e.time)}</span><span class="event-marker ${e.type.includes('error') ? 'error' : e.type.includes('completed') ? 'done' : ''}">${icon(e.type === 'report' ? 'document' : e.type.includes('tool') ? 'signal' : 'arrow')}</span><span class="event-description"><strong>${esc(e.title || eventLabels[e.type] || e.type)}</strong><span>${esc(e.tool || agName(e.agent_id))}</span></span><span class="event-type">${esc(eventLabel(e))}</span></button>`).join('') : '<div class="timeline-empty"><div>Chưa có sự kiện nào.</div></div>';
  renderReplay(); office?.update(agents, selectedId);
  researchView?.sync(sessions, snap);
  if (view === 'chat') analysisChat?.sync(session, reportReader.entries);
  $('#research-session-label').textContent=snap?`${snap.ticker} · ${snap.date} · ${snap.mode==='archive'?'Lưu trữ':replayIndex!==null?'Phát lại':statusLabels[snap.status]||snap.status}`:'Chưa chọn phiên';
}
function setContent(el: HTMLElement, html: string) { if (el.dataset.content === html) return; const s = el.scrollTop; el.innerHTML = html; el.dataset.content = html; el.scrollTop = s; }

function renderReplay() {
  const ctrl = $('#replay-controls'); const ok = !!session && !activeStatus(session.status) && session.events.length > 0;
  if (!ok) { ctrl.innerHTML = '<span class="replay-status-ready">Chưa có bản phát lại</span>'; return; }
  const count = session!.events.length; const pos = replayIndex === null ? count : replayIndex;
  if (!ctrl.querySelector('#replay-range')) ctrl.innerHTML = `<button class="icon-button replay-play" data-action="replay" aria-label="${replayTimer ? 'Dừng' : 'Phát'}">${icon(replayTimer ? 'pause' : 'play')}</button><span class="replay-label">${replayIndex === null ? 'Bản ghi' : 'Phát lại'}<small>${pos}/${count}</small></span><input type="range" id="replay-range" min="0" max="${count}" value="${pos}" aria-label="Tua"><select id="replay-speed" aria-label="Tốc độ">${[.5, 1, 2, 4].map(s => `<option value="${s}" ${s === replaySpeed ? 'selected' : ''}>${s}×</option>`).join('')}</select><button class="text-button" data-action="replay-end">Hiện tại</button>`;
  const r = $<HTMLInputElement>('#replay-range'); r.max = String(count); if (document.activeElement !== r) r.value = String(pos);
  const p = ctrl.querySelector<HTMLButtonElement>('[data-action="replay"]')!; p.innerHTML = icon(replayTimer ? 'pause' : 'play');
  ctrl.querySelector('.replay-label')!.innerHTML = `${replayIndex === null ? 'Bản ghi' : 'Phát lại'}<small>${pos}/${count}</small>`;
}
const stopReplay = () => { if (replayTimer) clearInterval(replayTimer); replayTimer = undefined; };
function playReplay() {
  if (!session) return; if (replayTimer) { stopReplay(); renderReplay(); return; }
  if (replayIndex === null || replayIndex >= session.events.length) replayIndex = 0;
  replayTimer = setInterval(() => { if (!session) return; replayIndex = Math.min((replayIndex || 0) + 1, session.events.length); if (replayIndex >= session.events.length) stopReplay(); queueRender(); }, 900 / replaySpeed);
  queueRender();
}
function disconnect(){
  source?.abort(); source=null;
  if(reconnect)clearTimeout(reconnect);reconnect=undefined;
}
function connectEvents(id:string){
  disconnect();
  if(!session || session.id!==id || !activeStatus(session.status))return;
  const controller=new AbortController();source=controller;
  async function poll(){
    if(controller.signal.aborted||!session||session.id!==id)return;
    let delay=1000;
    try{
      const after=session.events.at(-1)?.seq??0;
      const batch=await api<{events:OfficeEvent[],terminal:boolean}>(`/sessions/${encodeURIComponent(id)}/events?after=${after}`,{signal:controller.signal});
      if(controller.signal.aborted||!session||session.id!==id)return;
      for(const ev of batch.events){
        if(ev.seq>(session.events.at(-1)?.seq??0)){session.events.push(ev);applyEvent(session,ev);}
      }
      setConn('Đồng bộ trực tiếp');updateSummary();queueRender();
      if (batch.terminal) {
        if (await refreshSession(id)) {
          if (!controller.signal.aborted) { disconnect(); setConn('Đã lưu'); }
          return;
        }
        delay = 2500;
      }
      if(batch.events.length===250)delay=0;
    }catch{if(controller.signal.aborted)return;setConn('Kết nối lại…');delay=2500;}
    if(!controller.signal.aborted)reconnect=setTimeout(()=>void poll(),delay);
  }
  void poll();
}
function updateSummary() { if (!session) return; const idx = sessions.findIndex(i => i.id === session!.id); const sum = { id: session.id, ticker: session.ticker, date: session.date, status: session.status, created_at: session.created_at, mode: session.mode, final_rating: session.final_rating, event_count: session.events.length }; if (idx >= 0) sessions[idx] = sum; else sessions.unshift(sum); sidebar.updateSessions(sessions, session); }
async function refreshSession(id: string): Promise<boolean> {
  const req = sessionRequest;
  try {
    const res = await api<Session>(`/sessions/${encodeURIComponent(id)}`);
    if (req !== sessionRequest || session?.id !== id) return false;
    session = res;
    session.events ||= []; session.reports ||= {}; session.agents ||= {};
    updateSummary(); queueRender();
    return true;
  } catch {
    if (req === sessionRequest && session?.id === id) setConn('Chưa đồng bộ');
    return false;
  }
}
async function selectSession(id: string, record = true) {
  const req = ++sessionRequest; setConn('Đang tải…');
  try {
    const res = await api<Session>(`/sessions/${encodeURIComponent(id)}`); if (req !== sessionRequest) return false;
    disconnect(); stopReplay(); replayIndex = null;
    session = res; session.events ||= []; session.reports ||= {}; session.agents ||= {};
    selectedId = collectOfficeReports(session, bootstrap.agents)[0]?.agent.id || bootstrap.agents[0]?.id || null;
    if (activeStatus(session.status)) selectedId = Object.keys(session.agents).find(k => session!.agents[k].status === 'running') || bootstrap.agents[0]?.id || null;
    ++listRequest;
    updateSummary(); render(); setConn(activeStatus(session.status) ? 'Đang chạy…' : 'Đã đồng bộ');
    connectEvents(id); if (record) writeRoute({session:id});
    return true;
  } catch (err) {
    if (req === sessionRequest) {
      setConn('Chưa tải được phiên');
      toast(err instanceof Error ? err.message : 'Không tải được.');
    }
  }
  return false;
}
async function cancelSession() {
  if (!session || !activeStatus(session.status)) return;
  const id = session.id; const btn = $<HTMLButtonElement>('[data-action="cancel"]'); if (btn) btn.disabled = true;
  try { await api(`/sessions/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: '{}' }); await refreshSession(id); toast('Đã gửi lệnh dừng.'); } catch (err) { toast(err instanceof Error ? err.message : 'Không thể dừng.'); if (btn) btn.disabled = false; }
}
function writeRoute(values: Record<string,string>, replace=false) {
  if(restoringRoute)return;
  const hash = new URLSearchParams(location.hash.slice(1));
  for(const [key,value] of Object.entries(values)){if(value)hash.set(key,value);else hash.delete(key);}
  const next=`#${hash}`;if(next===location.hash)return;
  history[replace || embedded ? 'replaceState' : 'pushState'](null,'',next);
}
async function ensureScene(){
  if(office)return;
  if(sceneLoading)return sceneLoading;
  sceneLoading=(async()=>{try {
    const {createOfficeScene}=await import('./scene');
    if(disposed)return;
    office=createOfficeScene($('#scene'),{onSelect(id){selectedId=id;render();$('#inspector-drawer').classList.add('open');}});
    office.setVisible(view==='office');office.setMotion(view==='office'&&!reducedMotion);office.update(agentsView(),selectedId);
  } catch { toast('WebGL chưa khả dụng. Chuyển sang Luồng phân tích.');if(view==='office')changeView('workflow'); } finally {sceneLoading=null;} })();
  return sceneLoading;
}
function changeView(next: WorkspaceView, record=true) {
  if(!bootstrap||!views.includes(next))return;
  scrollPositions.set(view,$('#workspace').scrollTop);
  const changedView=view!==next;
  $('.application').dataset.view=next;
  const labels:Record<WorkspaceView,string>={research:'Nghiên cứu',office:'Office 3D',workflow:'Luồng phân tích',chat:'Chat phân tích'};
  document.title = `${labels[next]} · Northstar`;
  view=next;if(record)writeRoute({view:next});
  for(const item of views)$('#'+item+'-view').hidden=item!==next;
  document.querySelectorAll<HTMLElement>('button[data-view]').forEach(tab => {
    if (tab.dataset.view === next) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
  if (embedded && changedView && record) parent.postMessage({type:'office:navigated', view:next}, location.origin);
  if (changedView) {
    $('#inspector-drawer').classList.remove('open');
    reportReader.closeForRoute();
  }
  office?.setMotion(next==='office'&&!reducedMotion);office?.setVisible(next==='office');
  if (next === 'chat') {
    analysisChat ??= new AnalysisChat($('#chat-view'), bootstrap.agents, text => md.render(text), {
      newSession: ticker => openRunDialog(bootstrap, toast, ticker),
      chooseSession: () => { setSidebarOpen(true); sidebar.showSessions(true); },
      readFinal: () => reportReader.openKey('final_trade_decision', true),
      downloadFinal: () => reportReader.download('final_trade_decision'),
    });
    // Chat follows the actual session even when entered from a scrubbed 3D replay.
    if (replayIndex !== null) { stopReplay(); replayIndex = null; render(); }
    else analysisChat.sync(session, reportReader.entries);
  }
  if(next==='office')void ensureScene();
  if(next==='research'){researchView??=new ResearchView($('#research-view'),bootstrap.agents,(id,read)=>{void selectSession(id).then(loaded=>{if(!loaded)return;if(read)reportReader.open();else changeView('chat');});},id=>reportReader.open(id));researchView.sync(sessions,visibleSession());}
  if(changedView)requestAnimationFrame(()=>{$('#workspace').scrollTop=scrollPositions.get(next)||0;});
}
function officeRouteView(value: string | null): WorkspaceView {
  if (value === 'console') return 'chat';
  return views.includes(value as WorkspaceView) ? value as WorkspaceView : 'office';
}
async function restoreRoute(){
  if(!bootstrap||restoringRoute)return;
  restoringRoute=true;
  try { const hash=new URLSearchParams(location.hash.slice(1)),next=hash.get('view') as WorkspaceView;
    changeView(officeRouteView(next), false);
    const id=hash.get('session');if(id&&id!==session?.id&&sessions.some(s=>s.id===id))await selectSession(id,false);
    if(hash.get('report'))reportReader.openKey(hash.get('report')!);else reportReader.closeForRoute();
  }finally{restoringRoute=false;}
}
window.addEventListener('popstate',()=>void restoreRoute());
window.addEventListener('hashchange',()=>void restoreRoute());

document.addEventListener('click', event => {
  const t = (event.target as Element).closest<HTMLElement>('button,[data-agent]'); if (!t) return;
  if (t.dataset.agent) {
    const fromSidebar = Boolean(t.closest('#sidebar'));
    if (narrowShell.matches) setSidebarOpen(false);
    if (view === 'chat') {
      selectedId = t.dataset.agent;
      analysisChat?.filterAgent(selectedId);
      render();
      $('#chat-view .chat-thread').focus({preventScroll:true});
      return;
    }
    if (view === 'research') changeView('workflow');
    selectedId = t.dataset.agent;
    render();
    $('#inspector-drawer').classList.add('open');
    if (fromSidebar) $('#inspector-drawer [data-action="toggle-inspector"]').focus({preventScroll:true});
    return;
  }
  if (t.dataset.deleteSession) { confirmRemoval(t.dataset.deleteSession); return; }
  if (t.dataset.session) {
    void selectSession(t.dataset.session).then(loaded => {
      if (!loaded || !sidebar.picking) return;
      sidebar.showSessions(false, !narrowShell.matches);
      if (narrowShell.matches) setSidebarOpen(false, true);
    });
    return;
  }
  if (t.dataset.view) { changeView(t.dataset.view as WorkspaceView); if (narrowShell.matches) setSidebarOpen(false); return; }
  if (t.dataset.inspector) { inspectorTab = t.dataset.inspector as 'report' | 'activity'; document.querySelectorAll('[data-inspector]').forEach(b => b.setAttribute('aria-selected', String((b as HTMLElement).dataset.inspector === inspectorTab))); render(); return; }
  switch (t.dataset.action) {
    case 'toggle-sidebar': setSidebarOpen($('#sidebar').classList.contains('collapsed'), true); break;
    case 'toggle-inspector': $('#inspector-drawer').classList.toggle('open'); break;
    case 'reports': stopReplay(); renderReplay(); reportReader.open(); break;
    case 'read-agent-report': stopReplay(); renderReplay(); reportReader.open(selectedId); break;
    case 'toggle-timeline': $('#timeline-tray').hidden = !$('#timeline-tray').hidden; break;
    case 'new': if (bootstrap) openRunDialog(bootstrap, toast); else toast('Đang kết nối máy chủ. Vui lòng thử lại.'); break;
    case 'close-dialog': $<HTMLDialogElement>('#run-dialog').close(); break;
    case 'cancel': void cancelSession(); break;
    case 'focus': if (selectedId) { changeView('office'); office?.focus(selectedId); $('#inspector-drawer').classList.add('open'); } break;
    case 'zoom-in': office?.zoom(.15); break;
    case 'zoom-out': office?.zoom(-.15); break;
    case 'reset-view': office?.reset(); break;
    case 'motion': reducedMotion = !reducedMotion; office?.setMotion(!reducedMotion && view === 'office'); t.setAttribute('aria-pressed', String(!reducedMotion)); t.innerHTML = icon(reducedMotion ? 'play' : 'pause'); break;
    case 'download': downloadReportFile(visibleSession(), selectedId === 'system' ? systemAgent(visibleSession()) || undefined : agentsView().find(a => a.id === selectedId)); break;
    case 'replay': playReplay(); break;
    case 'replay-end': stopReplay(); replayIndex = null; render(); break;
  }
});
document.addEventListener('change', ev => { const el = ev.target as HTMLInputElement; if (el.id === 'event-filter') { eventFilter = el.value; render(); } if (el.id === 'replay-speed') { const was = !!replayTimer; stopReplay(); replaySpeed = Number(el.value); if (was) playReplay(); } });
document.addEventListener('input', ev => { const el = ev.target as HTMLInputElement; if (el.id === 'replay-range') { stopReplay(); replayIndex = Number(el.value); queueRender(); } });
$('#run-form').addEventListener('submit', ev => void submitRunForm(ev as SubmitEvent, async req => (await api<{ id: string }>('/sessions', { method: 'POST', body: JSON.stringify(req) })).id, async id => { await selectSession(id); void loadSessions(); }));
$<HTMLDialogElement>('#run-dialog').addEventListener('click', ev => { if (ev.target === ev.currentTarget) $<HTMLDialogElement>('#run-dialog').close(); });
let listRequest = 0;
function confirmRemoval(id: string) {
  const entry = sessions.find(s => s.id === id);
  const dialog = $<HTMLDialogElement>('#delete-office-session');
  if (!entry || dialog.open || activeStatus(entry.status)) return;
  $('#delete-office-description').textContent = `Xóa nhật ký và báo cáo của phiên ${entry.ticker} ngày ${entry.date}?`;
  dialog.returnValue = '';
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'delete') void removeSession(id);
  }, {once:true});
  dialog.showModal();
}
async function removeSession(id: string) {
  try {
    await api('/sessions/' + encodeURIComponent(id), {method:'DELETE'});
    ++listRequest;
    sessions = sessions.filter(s => s.id !== id);
    await syncSessionList();
    toast('Đã xóa phiên phân tích.');
  } catch (err) { toast(err instanceof Error ? err.message : 'Không thể xóa phiên.'); }
}
async function syncSessionList() {
  const removedCurrent = session && !sessions.some(item => item.id === session!.id);
  if (removedCurrent) {
    ++sessionRequest;
    disconnect(); stopReplay(); replayIndex = null;
    reportReader.closeForRoute();
    session = null; selectedId = null;
    writeRoute({session:'', report:''}, true);
    setConn('Sẵn sàng');
  }
  sidebar.updateSessions(sessions, session);
  if (removedCurrent) {
    render();
    if (sessions.length) await selectSession(sessions[0].id);
  } else researchView?.sync(sessions, visibleSession());
}
async function loadSessions() {
  const request = ++listRequest;
  const res = await api<{sessions: SessionSummary[]}>('/sessions');
  if (request !== listRequest) return;
  sessions = res.sessions;
  await syncSessionList();
}
let initializing = false;
let retryWhenVisible = false;
async function init() {
  if (initializing || disposed) return;
  initializing = true;
  retryWhenVisible = false;
  try {
    const initialView = new URLSearchParams(location.hash.slice(1)).get('view');
    bootstrap = await api<Bootstrap>('/bootstrap');
    if (bootstrap.mode === 'demo') {
      for (const entry of document.querySelectorAll<HTMLButtonElement>('[data-action="new"]')) {
        entry.title = 'Tạo phiên minh họa';
        const label = entry.querySelector('.run-entry-label');
        if (label) label.textContent = 'Phiên minh họa';
        entry.querySelector('.run-entry-prefix')?.remove();
      }
    }
    $('#event-filter').innerHTML = '<option value="all">Tất cả agent</option>' + bootstrap.agents.map(a => `<option value="${esc(a.id)}">${esc(a.label)}</option>`).join('');
    await loadSessions(); const hashId = new URLSearchParams(location.hash.slice(1)).get('session'); const requested = hashId && sessions.some(s => s.id === hashId) ? hashId : null; const id = requested || bootstrap.active_session_id || sessions[0]?.id;
    if (id) await selectSession(id,false); else { render(); setConn('Sẵn sàng'); }
    $('#motion-button').setAttribute('aria-pressed', String(!reducedMotion)); $('#motion-button').innerHTML = icon(reducedMotion ? 'play' : 'pause');
    changeView(officeRouteView(initialView), false);
    await restoreRoute();
    if (embedded) parent.postMessage({ type:'office:ready' }, location.origin);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    retryWhenVisible = err instanceof OfficeUnavailable;
    $('#notice').hidden = false;
    $('#notice').textContent = message + (retryWhenVisible ? ' Office sẽ tự kết nối lại. ' : ' ');
    setConn(retryWhenVisible ? 'Mất kết nối' : 'Chưa mở được Office');
    const retry=document.createElement('button');retry.className='button secondary';
    retry.textContent='Thử kết nối lại';retry.onclick=()=>{retry.remove();void init();};$('#notice').append(' ',retry);

  } finally {
    initializing = false;
  }
}
const pollTimer = setInterval(() => {
  if (document.hidden || initializing) return;
  if (retryWhenVisible) void init();
  else if (bootstrap) void loadSessions().catch(() => {});
}, 10000);
window.addEventListener('beforeunload', () => { disposed = true; disconnect(); stopReplay(); clearInterval(pollTimer); reportReader.destroy();researchView=null;office?.dispose(); });
if (embedded) window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== parent || event.data?.type !== 'office:set-view') return;
  const next = event.data.view;
  if (bootstrap && views.includes(next) && next !== view) {
    changeView(next, false);
    writeRoute({view:next, report:''}, true);
  }
});
void init();

// Arrow-key navigation follows the visual tab order, including the vertical workspace nav.
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
    if (sidebar.picking) { event.preventDefault(); sidebar.showSessions(false); return; }
    $('#inspector-drawer').classList.remove('open');
    if (narrowShell.matches && !$('#sidebar').classList.contains('collapsed')) setSidebarOpen(false, true);
  }
  const target = event.target as HTMLElement;
  if (event.defaultPrevented || target.getAttribute('role') !== 'tab') return;
  const list = target.closest('[role="tablist"]'); if (!list) return;
  const vertical = list.getAttribute('aria-orientation') === 'vertical';
  const previous = vertical ? 'ArrowUp' : 'ArrowLeft', next = vertical ? 'ArrowDown' : 'ArrowRight';
  if (![previous, next, 'Home', 'End'].includes(event.key)) return;
  const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'));
  const index = tabs.indexOf(target as HTMLButtonElement);
  const to = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === next ? 1 : -1) + tabs.length) % tabs.length;
  event.preventDefault(); tabs[to]?.focus(); tabs[to]?.click();
});
