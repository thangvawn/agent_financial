import type { OfficeReport } from './office_reports';
import type { Session } from './types';
import { simulationFetch } from './transport';

export class ReportHypothesis {
  private key = '';
  private request?: AbortController;
  constructor(private host: HTMLElement) {
    host.innerHTML = `<details><summary>Tạo giả thuyết từ nhận định này</summary>
      <label>Đoạn trong báo cáo<select></select></label>
      <label>Nhận định cần kiểm định<textarea rows="3" maxlength="1800"></textarea></label>
      <small>Giữ nguyên đoạn trích. Với câu phức tạp, hệ thống gửi đoạn đã chọn đến OpenAI để đề xuất quy tắc.</small>
      <button type="button" class="button secondary">Xem quy tắc trong AutoQuant</button>
      <p role="status" aria-live="polite"></p>
      <button type="button" data-propose class="button secondary" hidden>Đề xuất giả thuyết để thử</button></details>`;
    this.select.addEventListener('change', () => { this.quote.value = this.select.value.slice(0,1800); this.reset(); });
    this.quote.addEventListener('input', () => this.reset());
  }
  private get select() { return this.host.querySelector('select')!; }
  private get quote() { return this.host.querySelector('textarea')!; }
  private get button() { return this.host.querySelector('button')!; }
  private get proposeButton() { return this.host.querySelector<HTMLButtonElement>('[data-propose]')!; }
  private get status() { return this.host.querySelector('p')!; }
  reset() { this.request?.abort(); this.button.disabled=false; this.proposeButton.hidden=true; this.status.textContent=''; }
  close() { this.reset(); this.host.querySelector('details')!.open=false; }
  sync(session: Session, report?: OfficeReport) {
    this.host.hidden = !report;
    const key = session.id + '/' + (report?.key || '') + '/' + (report?.body || '');
    if (key === this.key) return;
    this.key = key;
    this.close();
    if (!report) return;
    let paragraphs = report.body.split(/\n\s*\n/).map(x=>x.trim()).filter(x=>x.length>=8 && !/^#{1,6} [^\n]+$/.test(x));
    if (!paragraphs.length) paragraphs=[report.body.trim()];
    this.select.replaceChildren(...paragraphs.map((p,i)=>new Option((i+1)+'. '+p.slice(0,100),p)));
    this.quote.value=this.select.value.slice(0,1800);
    this.button.onclick=()=>void this.prepare(session.id,report.key);
    this.proposeButton.onclick=()=>void this.prepare(session.id,report.key,true);
  }
  private async prepare(sessionId:string, reportKey:string, propose=false) {
    const excerpt=this.quote.value.trim();
    if (excerpt.length<8) { this.status.textContent='Chọn ít nhất 8 ký tự trong báo cáo.'; return; }
    const request=new AbortController();
    this.request=request; this.button.disabled=true; this.proposeButton.hidden=true; this.status.textContent='Đang kiểm tra nguồn và biên dịch giả thuyết…';
    try {
      const response=await simulationFetch('/workspace/research/office-drafts',{method:'POST',signal:AbortSignal.any([request.signal,AbortSignal.timeout(45000)]),
        body:JSON.stringify({session_id:sessionId,report_key:reportKey,excerpt,intent:propose?'propose':'interpret'})});
      const data=await response.json();
      if (request.signal.aborted) return;
      if (!response.ok) throw new Error(typeof data.detail==='string'?data.detail:'Không tạo được giả thuyết.');
      if (data.status==='blocked') {
        this.proposeButton.hidden=!data.can_propose;
        this.status.textContent=[...data.reasons, data.technical_note].filter(Boolean).join(' ');
        return;
      }
      if (!data.id) throw new Error('Thiếu định danh giả thuyết.');
      if (window.parent !== window) parent.postMessage({type:'office:research',draftId:data.id},location.origin);
      else location.assign('/simulation-lab?mode=research&officeDraft='+encodeURIComponent(data.id));
    } catch (error) { if (!request.signal.aborted) this.status.textContent=error instanceof Error?error.message:'Chưa kết nối được AutoQuant.'; }
    finally { if (this.request===request) this.button.disabled=false; }
  }
}
