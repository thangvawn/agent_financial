import {ReportHypothesis} from './report-hypothesis';
import type {AgentDefinition, Session} from './types';
import {collectOfficeReports, officeReportDownload, type OfficeReport} from './office_reports';
import {esc} from './utils';
import {icon} from './icons';
import {statusLabels} from './renderers';
import './styles/office_reports.css';

export class OfficeReportReader {
  private dialog: HTMLDialogElement;
  private hypothesis: ReportHypothesis;
  private snapshot: Session | null = null;
  private reports: OfficeReport[] = [];
  private selectedKey = '';
  private displayedKey = '';
  private displayedBody = '';
  private positions=new Map<string,number>();
  private routeClosing=false;
  private matches:HTMLElement[]=[];private matchIndex=0;
  private scrollKey(){return `${this.snapshot?.id||''}:${this.selectedKey}`;}
  private rememberScroll(){if(this.displayedKey)this.positions.set(`${this.snapshot?.id||''}:${this.displayedKey}`,this.el('#rr-scroll').scrollTop);}

  constructor(private markdown: (source: string) => string) {
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'report-reader';
    this.dialog.setAttribute('aria-labelledby', 'rr-title');
    this.dialog.innerHTML = `<header class="rr-header"><div><p>KẾT QUẢ NGHIÊN CỨU</p><h2 id="rr-title"></h2><span id="rr-session-meta"></span></div><div class="rr-header-actions"><button type="button" class="button secondary" data-report-action="link" aria-label="Sao chép liên kết báo cáo">${icon('external')}<span>Liên kết</span></button><button type="button" class="button secondary" data-report-action="download" aria-label="Tải báo cáo">${icon('download')}<span>Tải báo cáo</span></button><button type="button" class="icon-button" data-report-action="close" aria-label="Đóng kết quả nghiên cứu" autofocus>${icon('close')}</button></div></header>
      <div class="rr-layout"><nav class="rr-nav" aria-label="Danh sách báo cáo"><div class="rr-nav-title">Nội dung phiên <span id="rr-count"></span></div><div id="rr-list"></div><p>Đọc lại đầu ra đã lưu của phiên này.</p></nav>
      <section class="rr-reading"><div class="rr-toolbar"><label class="rr-mobile-picker">Báo cáo<select id="rr-select"></select></label><span id="rr-author"></span><div class="rr-search"><label class="sr-only" for="rr-search">Tìm trong báo cáo</label><input id="rr-search" type="search" placeholder="Tìm trong báo cáo"><span id="rr-search-count" class="rr-search-count" role="status"></span><button type="button" data-report-action="previous" aria-label="Kết quả trước">↑</button><button type="button" data-report-action="next" aria-label="Kết quả sau">↓</button></div><label class="rr-font">Cỡ chữ<select id="rr-font"><option value="14">14</option><option value="16" selected>16</option><option value="18">18</option></select></label></div>
      <div id="rr-scroll" class="rr-scroll" tabindex="0" aria-label="Nội dung báo cáo"><div class="rr-page"><h3 id="rr-report-title"></h3><div class="rr-hypothesis"></div><div id="rr-content" class="rr-content-search"></div><p class="rr-end">Hết báo cáo</p></div></div></section></div>`;
    this.hypothesis=new ReportHypothesis(this.el('.rr-hypothesis'));
    document.body.append(this.dialog);
    this.dialog.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLElement>('button');
      if (button?.dataset.reportKey) this.select(button.dataset.reportKey);
      if (button?.dataset.reportAction === 'close') this.dialog.close();
      if (button?.dataset.reportAction === 'download') this.download(this.selectedKey);
      if (button?.dataset.reportAction === 'link') void navigator.clipboard.writeText(location.href).then(()=>{button.textContent='Đã sao chép';},()=>{button.textContent='Sao chép URL trên thanh địa chỉ';});
      if (button?.dataset.reportAction === 'next')this.moveMatch(1);
      if (button?.dataset.reportAction === 'previous')this.moveMatch(-1);
    });
    this.el('#rr-scroll').addEventListener('scroll',()=>{if(this.dialog.open)this.rememberScroll();});
    this.el('#rr-search').addEventListener('input',()=>this.search(true));
    this.dialog.addEventListener('close',()=>{this.hypothesis.close();this.rememberScroll();if(!this.routeClosing){const h=new URLSearchParams(location.hash.slice(1));h.delete('report');history.replaceState(null,'','#'+h);}this.routeClosing=false;});
    this.el<HTMLSelectElement>('#rr-select').addEventListener('change', event => this.select((event.target as HTMLSelectElement).value));
    this.el<HTMLSelectElement>('#rr-font').addEventListener('change', event => {
      const size = Number((event.target as HTMLSelectElement).value);
      if ([14, 16, 18].includes(size)) this.dialog.style.setProperty('--report-font', `${size}px`);
    });
  }

  private el<T extends HTMLElement = HTMLElement>(selector: string): T {
    return this.dialog.querySelector<T>(selector)!;
  }

  get entries(): readonly OfficeReport[] { return this.reports; }

  sync(snapshot: Session | null, definitions: AgentDefinition[]) {
    const changedSession = this.snapshot?.id !== snapshot?.id;
    if (changedSession) this.rememberScroll();
    this.snapshot = snapshot;
    this.reports = collectOfficeReports(snapshot, definitions);
    if (changedSession || !this.reports.some(report => report.key === this.selectedKey)) {
      this.selectedKey = this.reports[0]?.key || '';
      this.displayedKey = '';
    }
    if (this.dialog.open) this.paint();
    return this.reports.length;
  }

  open(agentId?: string | null) {
    const selected = agentId ? this.reports.find(report => report.agent.id === agentId) : this.reports[0];
    this.rememberScroll();this.selectedKey = selected?.key || this.reports[0]?.key || '';
    this.writeRoute();
    this.displayedKey = '';
    this.paint();
    if (!this.dialog.open) this.dialog.showModal();
  }

  openKey(key: string, record = false) {
    if (!this.reports.some(report => report.key === key)) return;
    this.rememberScroll();
    this.selectedKey = key;
    if (record) this.writeRoute();
    this.displayedKey = '';
    this.paint();
    if (!this.dialog.open) this.dialog.showModal();
  }
  closeForRoute(){if(this.dialog.open){this.routeClosing=true;this.dialog.close();}}
  private writeRoute(){const h=new URLSearchParams(location.hash.slice(1));if(this.snapshot)h.set('session',this.snapshot.id);h.set('report',this.selectedKey);const hash='#'+h;if(hash!==location.hash)history[document.documentElement.hasAttribute('data-embedded')?'replaceState':'pushState'](null,'',hash);}
  private select(key: string) {
    if (!this.reports.some(report => report.key === key)) return;
    this.rememberScroll();this.selectedKey = key;this.writeRoute();
    this.paint();
  }

  private paint() {
    const snapshot = this.snapshot;
    if (!snapshot) return;
    this.el('#rr-title').textContent = `${snapshot.ticker} · ${snapshot.date}`;
    const mode = snapshot.mode === 'archive' ? 'Bản lưu trữ' : snapshot.mode === 'demo' ? 'Phiên minh họa' : 'Phiên nghiên cứu';
    this.el('#rr-session-meta').textContent = `${mode} · ${statusLabels[snapshot.status] || snapshot.status}${snapshot.final_rating ? ` · ${snapshot.final_rating}` : ''}`;
    this.el('#rr-count').textContent = String(this.reports.length);
    const list = this.el('#rr-list');
    const nav = this.reports.map(report => `<button type="button" data-report-key="${esc(report.key)}" aria-current="${report.key === this.selectedKey ? 'true' : 'false'}">${icon('document')}<span><strong>${esc(report.title)}</strong><small>${esc(report.author)}</small></span></button>`).join('');
    if (list.dataset.content !== nav) {
      const focusKey = (list.contains(document.activeElement) ? document.activeElement as HTMLElement : null)?.dataset.reportKey;
      list.innerHTML = nav; list.dataset.content = nav;
      if (focusKey) list.querySelector<HTMLElement>(`[data-report-key="${CSS.escape(focusKey)}"]`)?.focus({preventScroll: true});
    }
    const picker = this.el<HTMLSelectElement>('#rr-select');
    const options = this.reports.map(report => `<option value="${esc(report.key)}">${esc(report.title)}</option>`).join('');
    if (picker.dataset.content !== options) { picker.innerHTML = options; picker.dataset.content = options; }
    picker.value = this.selectedKey;
    const report = this.reports.find(row => row.key === this.selectedKey);
    this.el<HTMLButtonElement>('[data-report-action="download"]').disabled = !report;
    this.hypothesis.sync(snapshot,report);
    this.el('#rr-author').textContent = report ? `Tác giả: ${report.author}` : '';
    this.el('#rr-report-title').textContent = report?.title || 'Chưa có báo cáo ở thời điểm này';
    this.el('.rr-end').hidden = !report;
    const content = report ? `${report.notice ? `<aside class="rr-notice markdown" aria-label="Chất lượng và nguồn dữ liệu">${this.markdown(report.notice)}</aside>` : ''}<article class="markdown">${this.markdown(report.body)}</article>` : '<p class="rr-empty">Báo cáo sẽ xuất hiện khi agent hoàn tất. Nếu đang phát lại, chọn “Hiện tại” để xem toàn bộ kết quả đã lưu.</p>';
    if (content !== this.displayedBody || this.displayedKey !== this.selectedKey) {
      const scroll = this.el('#rr-scroll');
      const position = this.displayedKey === this.selectedKey ? scroll.scrollTop : this.positions.get(this.scrollKey())||0;
      this.el('#rr-content').innerHTML = content;
      scroll.scrollTop = position;
      this.displayedBody = content; this.displayedKey = this.selectedKey;this.search(false);
    }
  }

  private search(scroll:boolean){
    const content=this.el('#rr-content');content.querySelectorAll('mark').forEach(mark=>mark.replaceWith(document.createTextNode(mark.textContent||'')));content.normalize();
    this.matches=[];this.matchIndex=0;
    const query=this.el<HTMLInputElement>('#rr-search').value.trim().toLocaleLowerCase('vi');
    if(query){const walker=document.createTreeWalker(content,NodeFilter.SHOW_TEXT);const nodes:Text[]=[];while(walker.nextNode())nodes.push(walker.currentNode as Text);
      for(const node of nodes){const value=node.textContent||'',lower=value.toLocaleLowerCase('vi');let at=lower.indexOf(query),cursor=0;if(at<0)continue;const fragment=document.createDocumentFragment();while(at>=0){fragment.append(document.createTextNode(value.slice(cursor,at)));const mark=document.createElement('mark');mark.textContent=value.slice(at,at+query.length);fragment.append(mark);this.matches.push(mark);cursor=at+query.length;at=lower.indexOf(query,cursor);}fragment.append(document.createTextNode(value.slice(cursor)));node.replaceWith(fragment);}}
    this.el('#rr-search-count').textContent=query?`${this.matches.length?1:0}/${this.matches.length}`:'';if(scroll)this.matches[0]?.scrollIntoView({block:'center'});
  }
  private moveMatch(direction:number){if(!this.matches.length)return;this.matchIndex=(this.matchIndex+direction+this.matches.length)%this.matches.length;this.el('#rr-search-count').textContent=`${this.matchIndex+1}/${this.matches.length}`;this.matches[this.matchIndex].scrollIntoView({block:'center'});}

  download(key: string) {
    const report = this.reports.find(row => row.key === key);
    if (!this.snapshot || !report) return;
    const file = officeReportDownload(this.snapshot, report);
    const url = URL.createObjectURL(new Blob([file.content], {type: 'text/markdown;charset=utf-8'}));
    const link = document.createElement('a'); link.href = url; link.download = file.name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  destroy() { this.dialog.remove(); }
}
