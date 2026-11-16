import { useState } from 'react'
import { ArrowRight, ChevronDown, RefreshCw } from 'lucide-react'
import CashProfitChart from './CashProfitChart'
import ReadingNotes from './ReadingNotes'
import ReportPreview from './ReportPreview'
import { analyzeYear, billions, EMPTY_DRAFT, evidenceFor } from './model'
import { changeLabel, readingSummary, READING_QUESTIONS } from './readingGuide'

function readDraft(key, signature, evidence) {
  const initial = { ...EMPTY_DRAFT, signature, evidenceIds: evidence.filter(item => item.available && ['profit', 'cash'].includes(item.id)).map(item => item.id) }
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    if (!value) return { draft: initial, status: 'idle' }
    return { draft: { observation: String(value.observation || '').slice(0, 6000), hypothesis: String(value.hypothesis || '').slice(0, 6000), followup: String(value.followup || '').slice(0, 6000), evidenceIds: Array.isArray(value.evidenceIds) ? value.evidenceIds.filter(id => ['profit', 'cash', 'conversion', 'gap'].includes(id)) : initial.evidenceIds, signature: String(value.signature || ''), completedAt: typeof value.completedAt === 'string' ? value.completedAt : null }, status: 'saved' }
  } catch { return { draft: initial, status: 'error' } }
}

export default function ReadingWorkspace({ workspace, year, onYearChange, onSource, refreshing, onRefresh, refreshError }) {
  const analysis = analyzeYear(workspace, year)
  const evidence = evidenceFor(workspace, analysis)
  const reading = readingSummary(analysis)
  const key = `northstar:earnings-preview:v1:${workspace.ticker}:${year}`
  const [session, setSession] = useState(() => readDraft(key, analysis.signature, evidence))
  const [showReport, setShowReport] = useState(false)
  const [suggestionStatus, setSuggestionStatus] = useState('')
  const draft = session.draft
  const stale = draft.signature !== analysis.signature

  function updateDraft(patch, keepCompleted = false) {
    const next = { ...draft, completedAt: keepCompleted ? draft.completedAt : null, ...patch }
    let status = 'saved'
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { status = 'error' }
    setSession({ draft: next, status })
  }

  function goTo(id, focus = false) {
    const element = document.getElementById(id)
    element?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })
    if (focus) element?.querySelector('textarea')?.focus({ preventScroll: true })
  }

  function addQuestion(question) {
    const append = (text, addition) => text.includes(addition) ? text : [text.trim(), addition].filter(Boolean).join('\n\n').slice(0, 6000)
    updateDraft({ hypothesis: append(draft.hypothesis, question.hypothesis), followup: append(draft.followup, question.followup) })
    setSuggestionStatus(`Đã thêm hướng kiểm tra về ${question.id === 'receivables' ? 'khoản phải thu' : question.id === 'working-capital' ? 'hàng tồn kho và công nợ' : 'các khoản điều chỉnh'} vào ghi chú. Nội dung bạn viết vẫn được giữ.`)
  }

  return <main className="eq-reading" id="eq-main-content">
    <div className="eq-company-row"><div><span className="eq-company-symbol">{workspace.ticker}</span><span className="eq-company-name">CTCP FPT</span><span className="eq-company-topic">Đọc báo cáo tài chính</span></div><label className="eq-year-picker">Năm phân tích<select value={year} onChange={event => onYearChange(event.target.value)}>{workspace.years.map(period => <option key={period} value={period}>{period}</option>)}</select></label></div>
    <header className="eq-reading-intro"><h1>{reading.headline}</h1><p>{reading.introduction}</p><div className="eq-intro-actions"><button className="eq-primary" type="button" onClick={() => goTo('eq-explain')}>Tìm hiểu nguyên nhân <ArrowRight size={17} /></button><button className="eq-text-button" type="button" onClick={() => goTo('eq-notebook', true)}>Ghi lại ý kiến của bạn</button></div></header>

    <section className="eq-financial-reading" aria-label="Lợi nhuận và dòng tiền">
      <div className="eq-key-figures">{[{ id: 'profit', label: 'Lợi nhuận sau thuế', description: 'Số lãi được ghi nhận trong kỳ', value: analysis.profit, growth: analysis.profitGrowth }, { id: 'cash', label: 'Dòng tiền kinh doanh', description: 'Tiền vào trừ tiền ra từ hoạt động kinh doanh', value: analysis.cash, growth: analysis.cashGrowth }].map(metric => <div key={metric.id} className={`eq-figure eq-figure-${metric.id}`}><div className="eq-figure-label"><i /><span>{metric.label}</span><button type="button" onClick={() => onSource(evidence.find(item => item.id === metric.id))} aria-label={`Xem nguồn: ${metric.label}`}>Xem nguồn</button></div><div className="eq-figure-value">{billions(metric.value)}<span>tỷ đồng</span></div><p className="eq-figure-change">{changeLabel(metric.growth, year)}</p><p className="eq-figure-definition">{metric.description}</p></div>)}</div>
      <CashProfitChart rows={workspace.rows} selectedYear={year} onSelectYear={onYearChange} />
      <div className="eq-readout"><p>{reading.relationship}</p><span>{reading.gapText} Một năm riêng lẻ chưa đủ để kết luận lợi nhuận có bền vững hay không.</span><button type="button" className="eq-text-button" onClick={() => onSource(evidence.find(item => item.id === 'conversion'))}>Xem cách tính tỷ lệ</button></div>
    </section>

    <div className="eq-source-line"><p>Số liệu thu thập {new Date(workspace.stamp).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} · Chưa đối chiếu báo cáo gốc.</p><button type="button" onClick={() => onSource(null)}>Nguồn và giới hạn</button><button type="button" disabled={refreshing} onClick={onRefresh}><RefreshCw size={14} className={refreshing ? 'eq-spinning' : ''} />{refreshing ? 'Đang cập nhật…' : 'Cập nhật số liệu'}</button></div>
    {refreshError && <div className="eq-notice" role="alert"><strong>Chưa cập nhật được dữ liệu.</strong> {refreshError} Số liệu đang xem và ghi chú vẫn được giữ.</div>}

    <section className="eq-explain" id="eq-explain" aria-labelledby="eq-explain-title"><div className="eq-section-introduction"><span className="eq-section-label">Hiểu số liệu</span><h2 id="eq-explain-title">Khoảng cách này có thể đến từ đâu?</h2><p>Ba câu hỏi dưới đây là hướng tìm hiểu. Chúng chưa khẳng định nguyên nhân tại FPT.</p></div><div className="eq-questions">{READING_QUESTIONS.map((question, index) => <details key={question.id} className="eq-question"><summary><span className="eq-question-number">{index + 1}</span><span><strong>{question.title}</strong><small>{question.summary}</small></span><ChevronDown size={18} /></summary><div className="eq-question-answer"><p>{question.explanation}</p><div className="eq-look-at"><strong>Nên đọc thêm</strong><p>{question.lookAt}</p></div><button type="button" className="eq-secondary" onClick={() => addQuestion(question)}>Thêm hướng kiểm tra này vào ghi chú <ArrowRight size={15} /></button></div></details>)}</div><div className="eq-suggestion-status" role="status">{suggestionStatus}{suggestionStatus && <button type="button" className="eq-text-button" onClick={() => goTo('eq-notebook')}>Xem ghi chú <ArrowRight size={14} /></button>}</div><div className="eq-learning-source"><span>Kiến thức nền về dòng tiền: </span><a href="https://www.ifrs.org/issued-standards/list-of-standards/ias-7-statement-of-cash-flows.html/" target="_blank" rel="noreferrer">IFRS Foundation · IAS 7</a><span>. Đây là tài liệu giải thích chung, không xác nhận chuẩn mực áp dụng cho bộ số liệu này.</span></div></section>

    <ReadingNotes analysis={analysis} draft={draft} evidence={evidence} onUpdate={updateDraft} stale={stale} status={session.status} onSaveAgain={() => updateDraft({}, true)} onViewSource={onSource} onPreview={() => setShowReport(true)} />
    <footer className="eq-footer"><span>Northstar Finance · Phân tích để hiểu doanh nghiệp</span><button type="button" onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}>Về đầu trang ↑</button></footer>
    {showReport && <ReportPreview workspace={workspace} analysis={analysis} draft={draft} evidence={evidence} onClose={() => setShowReport(false)} />}
  </main>
}
