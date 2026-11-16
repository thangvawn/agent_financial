import { useEffect, useRef } from 'react'
import { ArrowRight, Check, CheckCircle2, ChevronDown, RotateCcw } from 'lucide-react'
import { billions } from './model'
import { readingSummary } from './readingGuide'

export default function ReadingNotes({ analysis, draft, evidence, onUpdate, stale, status, onSaveAgain, onViewSource, onPreview }) {
  const extraNotes = useRef(null)
  useEffect(() => { if (draft.hypothesis || draft.followup) extraNotes.current.open = true }, [draft.hypothesis, draft.followup])
  const selected = evidence.filter(item => item.available && draft.evidenceIds.includes(item.id))
  const example = analysis.profit !== null && analysis.cash !== null ? `Năm ${analysis.year}, lợi nhuận sau thuế là ${billions(analysis.profit)} tỷ đồng, còn dòng tiền kinh doanh là ${billions(analysis.cash)} tỷ đồng. ${readingSummary(analysis).gapText} Tôi cần xem thêm báo cáo lưu chuyển tiền tệ để hiểu nguyên nhân.` : 'Hiện chưa đủ hai khoản mục cùng kỳ để so sánh. Tôi cần bổ sung số liệu và kiểm tra báo cáo gốc trước khi viết kết luận.'
  const hasWriting = Boolean(draft.observation.trim())
  function useExample() {
    const observation = draft.observation.includes(example) ? draft.observation : [draft.observation.trim(), example].filter(Boolean).join('\n\n').slice(0, 6000)
    onUpdate({ observation })
  }
  return <section className="eq-notebook" id="eq-notebook" aria-labelledby="eq-notebook-title">
    <div className="eq-section-introduction"><span className="eq-section-label">Ý kiến của bạn</span><h2 id="eq-notebook-title">Ghi lại điều bạn vừa hiểu</h2><p>Bắt đầu bằng một nhận xét ngắn. Bạn có thể bổ sung nguyên nhân và điều cần kiểm tra sau.</p></div>
    <div className="eq-writing-area"><label className="eq-writing-field"><span>Bạn nhận thấy điều gì từ các số liệu trên?</span><textarea value={draft.observation} maxLength={6000} rows={4} onChange={event => onUpdate({ observation: event.target.value })} placeholder="Viết điều bạn nhận thấy khi so sánh lợi nhuận với dòng tiền…" /></label>
      <details className="eq-example"><summary>Cần gợi ý cách viết? <ChevronDown size={16} /></summary><div><p>{example}</p><span>Đây là ví dụ mô tả số liệu. Bạn có thể sửa lại theo cách hiểu của mình.</span><button className="eq-text-button" type="button" onClick={useExample}>{hasWriting ? 'Thêm ví dụ vào nháp, giữ nội dung đã viết' : 'Dùng ví dụ này làm nháp'} <ArrowRight size={15} /></button></div></details>
      <details className="eq-optional-notes" ref={extraNotes}><summary><span>Bổ sung nguyên nhân và bước kiểm tra <small>Không bắt buộc</small></span><ChevronDown size={16} /></summary><div className="eq-extra-notes"><label className="eq-writing-field"><span>Nguyên nhân nào bạn muốn tìm hiểu?</span><small>Không bắt buộc · đây mới là khả năng cần kiểm tra.</small><textarea value={draft.hypothesis} maxLength={6000} rows={3} onChange={event => onUpdate({ hypothesis: event.target.value })} placeholder="Ví dụ: có thể khách hàng chưa thanh toán hết…" /></label><label className="eq-writing-field"><span>Bạn sẽ kiểm tra thêm ở đâu?</span><small>Không bắt buộc · ghi báo cáo hoặc khoản mục cần đọc.</small><textarea value={draft.followup} maxLength={6000} rows={3} onChange={event => onUpdate({ followup: event.target.value })} placeholder="Ví dụ: xem thuyết minh phải thu khách hàng…" /></label></div></details>
      <details className="eq-note-data"><summary><span>Số liệu đi kèm nhận định <small>{selected.length} chỉ tiêu</small></span><ChevronDown size={16} /></summary><p>Hai số liệu chính được chọn sẵn cho nháp mới. Bạn có thể đổi lựa chọn hoặc mở nguồn từng chỉ tiêu.</p><div>{evidence.map(item => <div className="eq-note-data-row" key={item.id}><label><input type="checkbox" checked={draft.evidenceIds.includes(item.id)} disabled={!item.available} onChange={() => onUpdate({ evidenceIds: draft.evidenceIds.includes(item.id) ? draft.evidenceIds.filter(id => id !== item.id) : [...draft.evidenceIds, item.id] })} aria-label={`Kèm theo: ${item.label}`} /><span>{item.label}</span></label><button type="button" onClick={() => onViewSource(item)} aria-label={`Xem nguồn và cách tính: ${item.label}`}>{item.available ? item.display : 'Chưa có số liệu'}</button></div>)}</div></details>
      {stale && <div className="eq-notice" role="status"><strong>Số liệu đã đổi từ lần bạn viết nháp.</strong><p>Đọc lại nhận xét và số liệu trước khi xem bản nhận định.</p><button type="button" onClick={() => onUpdate({ signature: analysis.signature })}>Tôi đã xem lại số liệu mới <Check size={15} /></button></div>}
      <div className="eq-notebook-actions"><div className="eq-save-status" role="status">{status === 'saved' ? <><CheckCircle2 size={15} /><span>Đã lưu nháp trên trình duyệt này.</span></> : status === 'error' ? <span className="eq-text-warn">Chưa lưu được trên trình duyệt. Ghi chú vẫn có thể xem và tải về.</span> : <span>Nháp sẽ tự lưu trên trình duyệt khi bạn viết.</span>}{status === 'error' && <button type="button" className="eq-text-button" onClick={onSaveAgain}><RotateCcw size={14} />Thử lưu lại</button>}</div><button type="button" className="eq-primary" disabled={!hasWriting || stale} onClick={onPreview}>Xem bản nhận định <ArrowRight size={17} /></button></div>
      {!hasWriting && <p className="eq-writing-hint">Viết một nhận xét hoặc dùng ví dụ phía trên để xem bản nhận định.</p>}
      <p className="eq-note-privacy">Ghi chú chưa đồng bộ vào tài khoản. Nội dung do bạn viết và chưa được thẩm định.</p>
    </div>
  </section>
}
