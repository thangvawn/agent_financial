import { useEffect, useRef, useState } from 'react'
import { BookOpen, Download, FlaskConical, Play } from 'lucide-react'
import { RESEARCH_ASSETS } from '../../content/simulationTickers'
import OfficeResearchRule from './OfficeResearchRule'
import ResearchAssetPicker from './ResearchAssetPicker'
import ResearchIdeas from './ResearchIdeas'
import ResearchComparisonChart from './ResearchComparisonChart'
import { money, workspaceRequest, workspaceRequestId } from '../../services/strategyWorkspaceApi'
import { number, pct, periodDate } from '../../utils/backtestReport'
import '../styles/autoquant.css'

function initialPlan(symbol, fromOffice = false) {
  const year = new Date().getFullYear()
  return { generation:'discovery', ticker:Object.hasOwn(RESEARCH_ASSETS, symbol) ? symbol : 'FPT', start:(year-(fromOffice ? 3 : 4))+'-01-01', holdout_start:(year-1)+'-01-01',
    end:(year-1)+'-12-31', risk_budget_pct:0.75, capital:100000000, slippage_bps:5 }
}

export default function AutoQuantWorkspace({ticker,sessionId,onOpen,onActivate,officeDraftId}) {
  const [form,setForm]=useState(()=>({...initialPlan(ticker,Boolean(officeDraftId)), ...(officeDraftId ? {generation:'office',ticker:''} : {})})), [study,setStudy]=useState(null)
  const [preview,setPreview] = useState(null)
  const [items,setItems]=useState([]), [busy,setBusy]=useState(''), [error,setError]=useState('')
  const [draft,setDraft] = useState(null)
  const removeDialog = useRef(null)
  const active=useRef(null), paperKeys=useRef(new Map())
  useEffect(()=>{
    const list=new AbortController()
    workspaceRequest(sessionId,'research',undefined,list.signal).then(x=>setItems(x.items)).catch(e=>{if(!list.signal.aborted)setError(e.message)})
    return ()=>{list.abort();active.current?.abort()}
  },[sessionId])
  useEffect(()=>{
    if (!officeDraftId) return
    const controller=new AbortController()
    workspaceRequest(sessionId,'research/office-drafts/'+encodeURIComponent(officeDraftId),undefined,controller.signal)
      .then(value=>{if (!controller.signal.aborted) {setDraft(value);setForm(f=>({...f,ticker:value.source.ticker}))}})
      .catch(e=>{if (!controller.signal.aborted) setError(e.message)})
    return ()=>controller.abort()
  },[officeDraftId,sessionId])
  async function act(label,fn) {
    if(active.current)return
    const ac=new AbortController();active.current=ac;setBusy(label);setError('')
    try { await fn(ac.signal) } catch(e){if(!ac.signal.aborted)setError(e.message)}
    finally {if(!ac.signal.aborted)setBusy('');active.current=null}
  }
  const field=(k,v)=>{setForm(f=>({...f,[k]:v}));setError('');setPreview(null);setStudy(null)}
  const request=(path,body,signal)=>workspaceRequest(sessionId,path,body,signal)
  function run(e) {
    e.preventDefault()
    const previewOnly = e.nativeEvent.submitter?.value === 'preview'
    act(previewOnly ? 'Đang tìm quy tắc trên dữ liệu huấn luyện…' : 'Đang chạy nghiên cứu…', async signal => {
      const payload = { ...form, capital:Number(form.capital), slippage_bps:Number(form.slippage_bps) }
      if (form.generation === 'discovery') payload.risk_budget_pct = Number(form.risk_budget_pct)
      else delete payload.risk_budget_pct
      if (form.generation === 'office') payload.office_draft = draft.id
      if (form.generation === 'discovery') {
        const plan = (!previewOnly && preview) || await request('research/ideas', payload, signal)
        setStudy(null); setPreview(plan)
        if (previewOnly || !plan.candidates.length) return
        payload.idea_signature = plan.signature
      }
      const data = await request('research', payload, signal)
      setStudy(data); setPreview(null)
      setItems((await request('research', undefined, signal)).items)
    })
  }
  function reopen(id) {
    act('Đang mở…',async signal=>{
      const data=await request('research/'+id,undefined,signal)
      setStudy(data); setPreview(null)
      setDraft(data.config.office || null)
      const {ticker,start,holdout_start,end,capital,slippage_bps}=data.config
      setForm({ticker,start,holdout_start,end,capital,slippage_bps,risk_budget_pct:data.config.risk_budget_pct ?? 0.75,generation:data.config.generation || 'templates'})
    })
  }
  function removeStudy() {
    const id = study.id
    removeDialog.current.close()
    act('Đang xóa nghiên cứu…', async signal => {
      await workspaceRequest(sessionId, 'research/' + id, undefined, signal, 'DELETE')
      setItems(saved => saved.filter(item => item.id !== id))
      setStudy(null)
      setPreview(null)
    })
  }
  function report(row) {
    act('Đang mở báo cáo…',async signal=>onOpen(await request('backtests/'+row.backtest_id,undefined,signal)))
  }
  function paper(row) {
    act('Đang mở phiên giấy…',async signal=>{
      if(!paperKeys.current.has(row.backtest_id))paperKeys.current.set(row.backtest_id,workspaceRequestId())
      const item=await request('sessions',{request_id:paperKeys.current.get(row.backtest_id),backtest_id:row.backtest_id,capital:study.config.capital},signal)
      onActivate(item.id)
    })
  }
  function download() {
    act('Đang tải dữ liệu…',async signal=>{
      const snapshot=await request('research/'+study.id+'/inputs',undefined,signal)
      const href=URL.createObjectURL(new Blob([JSON.stringify(snapshot)],{type:'application/json'}))
      const a=document.createElement('a');a.href=href;a.download='autoquant-'+study.ticker+'-'+study.id+'.json';a.click()
      setTimeout(()=>URL.revokeObjectURL(href),1000)
    })
  }
  const r=study?.result, hold=r ? (r.benchmark.at(-1)/study.config.capital-1)*100 : null
  const matchedBenchmark = Boolean(r?.finalists.length) && r.finalists.every(f => Number.isFinite(f.benchmark_return_pct))
  const discovering = form.generation === 'discovery'
  const office = form.generation === 'office'
  const ideaPlan = preview || study?.config.discovery
  return <main className="quanta-tracking aq-workspace">
    <div className="aq-body">
      <header className="aq-title"><div><h2>Nghiên cứu chiến lược</h2></div>
        {items.length>0 && <div className="aq-saved"><label>Nghiên cứu đã lưu<select aria-label="Nghiên cứu đã lưu" disabled={!!busy || (office && !draft && !error)} value={study?.id || ''} onChange={e=>reopen(e.target.value)}>
          <option value="" disabled>Chọn lần nghiên cứu</option>{items.map(x=><option key={x.id} value={x.id}>{x.ticker} · {x.generation === 'office' ? 'Office' : x.generation === 'discovery' ? 'Ý tưởng' : 'Bộ mẫu'} · {x.holdout_start} → {x.holdout_end}{!x.completed?' · chờ chạy':''}</option>)}
        </select></label>
          {study && <button type="button" className="pt-btn-ghost" disabled={!!busy} onClick={()=>removeDialog.current.showModal()}>Xóa nghiên cứu</button>}
        </div>}
      </header>
      <dialog ref={removeDialog} className="aq-removal" aria-labelledby="aq-removal-title">
        <h3 id="aq-removal-title">Xóa nghiên cứu {study?.ticker} khỏi lịch sử?</h3>
        <p>Kỳ ngoài mẫu {study?.config.holdout_start} – {study?.config.end} vẫn được khóa. Bạn có thể mở các backtest và phiên giấy đã tạo từ nghiên cứu này.</p>
        <div className="aq-actions"><button type="button" className="pt-btn-ghost" onClick={()=>removeDialog.current.close()}>Hủy</button>
          <button type="button" className="pt-btn-ghost" onClick={removeStudy}>Xóa khỏi lịch sử</button></div>
      </dialog>
      {office && draft && <OfficeResearchRule draft={draft} holdoutStart={form.holdout_start}/>}
      <form className="aq-form" onSubmit={run}><fieldset disabled={!!busy || (office && !draft && !error)}>
        <label className="aq-generation">Phương pháp<select value={form.generation} onChange={e=>{
          const next=e.target.value
          if(next==='office' && draft) field('ticker',draft.source.ticker)
          else if (!form.ticker) field('ticker','FPT')
          field('generation',next)
        }}>{(draft || office) && <option value="office">Nhận định từ Office</option>}<option value="discovery">Tự sinh ý tưởng</option><option value="templates">Bộ mẫu EMA và RSI</option></select></label>
        {office ? <label className="aq-asset">Tài sản trong báo cáo<input value={form.ticker} readOnly/></label> : <ResearchAssetPicker value={form.ticker} onChange={v=>field('ticker',v)} disabled={!!busy}/>}
        {[['start','Bắt đầu phát triển'],['holdout_start','Bắt đầu ngoài mẫu'],['end','Kết thúc']].map(([k,title])=>
          <label key={k}>{title}<input type="date" required value={form[k]} onChange={e=>field(k,e.target.value)}/></label>)}
        <label>Vốn đầu kỳ ({money(Number(form.capital) || 0)} ₫)<input type="number" min="1" max="10000000000000" required value={form.capital} onChange={e=>field('capital',e.target.value)}/></label>
        {discovering && <label>Ngân sách rủi ro mỗi lệnh (% vốn)<input type="number" min="0.25" max="2" step="any" required value={form.risk_budget_pct} onChange={e=>field('risk_budget_pct',e.target.value)}/></label>}
        <label>Trượt giá (bp)<input type="number" min="0" max="1000" step="any" required value={form.slippage_bps} onChange={e=>field('slippage_bps',e.target.value)}/></label>
      </fieldset><div className="aq-run"><span>{discovering ? 'Sinh giả thuyết trên kỳ huấn luyện. Kỳ xác thực quyết định biến thể nào được chạy ngoài mẫu.' : office ? 'Quy tắc được khóa theo đúng đoạn nhận định đã chọn.' : '12 cấu hình EMA và RSI.'} Kiểm định cần 120 nến phát triển và 40 nến ngoài mẫu.</span>
        <div className="aq-actions">{discovering && <button type="submit" value="preview" className="pt-btn-ghost" disabled={!!busy}><FlaskConical size={15}/>Sinh ý tưởng</button>}
          <button type="submit" value="run" className="pt-btn-primary" disabled={!!busy || (office && !draft) || preview?.ideas.length === 0}><Play size={15}/>{discovering ? preview ? 'Kiểm định các ý tưởng' : 'Sinh và kiểm định' : office ? 'Kiểm định giả thuyết Office' : 'Chạy nghiên cứu'}</button></div></div></form>
      {busy && <p role="status">{busy}</p>}{error && <p className="aq-error" role="alert">{error}</p>}
      {ideaPlan && <ResearchIdeas report={r} plan={ideaPlan} candidates={preview?.candidates ?? study?.config.candidates ?? []}/>}
      {!r && !ideaPlan && !office && <section className="aq-empty"><FlaskConical size={23}/><h3>{study?'Nghiên cứu đã khóa dữ liệu':'Kiểm định ngoài mẫu'}</h3><p>{discovering ? 'Xem trước điều kiện vào lệnh, cách thoát và tỷ trọng vốn của từng ý tưởng trước khi khóa kỳ ngoài mẫu.' : 'AutoQuant chọn một cấu hình cho mỗi nhóm trên dữ liệu phát triển rồi chạy ngoài mẫu với cùng vốn và chi phí.'}</p></section>}
      {r && <section className="aq-results">
        <header className="aq-result-head"><div><h3>{study.ticker} · {r.finalists.length ? 'Kết quả ngoài mẫu' : 'Không có ứng viên ngoài mẫu'}</h3><p>{!r.finalists.length && 'Kỳ ngoài mẫu đã khóa · '}{periodDate(r.dates[0])} – {periodDate(r.dates.at(-1))} · {r.dates.length} phiên · {money(study.config.capital)} ₫ · {study.config.slippage_bps} bp</p></div>
        <button type="button" className="pt-btn-ghost" onClick={download} disabled={!!busy}><Download size={14}/> Tải dữ liệu và quy tắc</button></header>
        {!!r.finalists.length && <ResearchComparisonChart report={r} capital={study.config.capital}/>}
        {!r.finalists.length && <p className="aq-no-final" role="status">{r.trials.length ? 'Tất cả biến thể dừng ở kỳ xác thực. Xem lý do loại từng biến thể trong kết quả xác thực.' : 'Kỳ huấn luyện chưa chọn được ứng viên để kiểm định ngoài mẫu.'}</p>}
        {!!r.finalists.length && <div className="aq-table-wrap aq-comparison"><table><caption>{matchedBenchmark
            ? 'Đối chứng mua giữ dùng tỷ trọng ban đầu của từng chiến lược, cùng vốn, phí mua, trượt giá và lô giao dịch. Các vị thế còn mở được định giá theo giá đóng cửa cuối kỳ.'
            : <>Mua và giữ {study.ticker} bằng 100% vốn trước phí {pct(hold,true)}. Chiến lược tính lợi suất trên toàn tài khoản sau chi phí, kể cả phần vốn giữ bằng tiền mặt.</>}</caption>
          <thead><tr>{['Chiến lược','Lợi suất ròng','MDD','Sharpe','Lệnh đóng',...(matchedBenchmark ? ['Mua giữ cùng tỷ trọng','Chênh lệch'] : ['So với mua giữ']),'Phiên bản'].map(k=><th key={k}>{k}</th>)}</tr></thead>
          <tbody>{r.finalists.map(row=><tr key={row.id}><th scope="row">{row.name}</th><td data-label="Lợi suất ròng">{pct(row.metrics.totalReturnPct,true)}</td><td data-label="MDD">{pct(-row.metrics.maxDrawdown)}</td><td data-label="Sharpe">{number(row.metrics.sharpeRatio)}</td><td data-label="Lệnh đóng">{row.metrics.totalTrades}</td>{matchedBenchmark && <td data-label="Mua giữ cùng tỷ trọng">{pct(row.benchmark_return_pct,true)} ({pct(row.size_pct)} vốn)</td>}<td data-label={matchedBenchmark ? 'Chênh lệch' : 'So với mua giữ'}>{number(row.metrics.totalReturnPct-(matchedBenchmark ? row.benchmark_return_pct : hold))} điểm %</td><td className="aq-row-actions">
            <button className="pt-btn-ghost" type="button" onClick={()=>report(row)} disabled={!!busy}><BookOpen size={13}/> Báo cáo</button>
            <button className="pt-btn-primary" type="button" onClick={()=>paper(row)} disabled={!!busy}>Chạy giấy</button>
          </td></tr>)}</tbody></table></div>}
        <details key={study.id} className="aq-audit" open={!r.finalists.length || undefined}><summary>{office ? 'Kiểm tra quy tắc đã khóa' : 'Kết quả xác thực từng biến thể'} · {r.trials.length} cấu hình</summary>
          <p>Huấn luyện {periodDate(r.training_from)} – {periodDate(r.fit_to)}. Xác thực {periodDate(r.validation_from)} – {periodDate(r.validation_to)}. {r.validation_policy?.description || r.validation_policy?.explanation || (office ? 'Chạy cùng một quy tắc qua các kỳ.' : 'Ưu tiên có lệnh đóng, lợi suất xác thực cao hơn, MDD thấp hơn, sau đó lợi suất huấn luyện.')}</p>
          <div className="aq-table-wrap"><table><thead><tr>{['Cấu hình','Lợi suất ròng huấn luyện','Lợi suất ròng xác thực','MDD xác thực','Lệnh đóng','Quyết định'].map(k=><th key={k}>{k}</th>)}</tr></thead>
          <tbody>{r.trials.map(t=><tr key={t.id}><th scope="row">{t.name}</th><td>{pct(t.fit.totalReturnPct,true)}</td><td>{pct(t.validation.totalReturnPct,true)}</td><td>{pct(-t.validation.maxDrawdown)}</td><td>{t.validation.totalTrades}</td><td>{t.reason}</td></tr>)}</tbody></table></div>
          <p>Nguồn {study.source} · {study.config.engine} · SHA-256 <code>{study.dataset_hash}</code></p>
        </details>
      </section>}
    </div>
  </main>
}
