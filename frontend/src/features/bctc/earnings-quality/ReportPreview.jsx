import { sourceLabel } from './model.js'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Download, Printer, X } from 'lucide-react'
import { downloadFile } from './download'
import { reportDocument } from './reportDocument'

export default function ReportPreview({ workspace, analysis, draft, evidence, onClose }) {
  const dialog = useRef(null)
  useEffect(() => { const element = dialog.current; element.showModal(); return () => element.close() }, [])
  const attached = evidence.filter(item => item.available && draft.evidenceIds.includes(item.id))
  return createPortal(<dialog ref={dialog} className="eq-source-dialog eq-report-dialog" onClose={onClose} aria-labelledby="eq-report-title" onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
    <div className="eq-report-toolbar"><span>Bản nhận định của bạn</span><button type="button" className="eq-icon-button" aria-label="Đóng bản nhận định" onClick={() => dialog.current.close()}><X size={19} /></button></div>
    <article className="eq-report-paper"><div className="eq-report-byline">Northstar Finance <span>{workspace.ticker} · Năm {analysis.year}</span></div><h2 id="eq-report-title">Lợi nhuận và dòng tiền</h2><p className="eq-report-subtitle">Ghi chú cá nhân · Nội dung chưa được thẩm định</p><section><h3>Điều tôi nhận thấy</h3><p>{draft.observation}</p></section><section><h3>Số liệu sử dụng</h3>{attached.length ? <dl>{attached.map(item => <div key={item.id}><dt>{item.label}</dt><dd>{item.display}</dd></div>)}</dl> : <p>Chưa chọn số liệu đi kèm.</p>}</section><section><h3>Nguyên nhân tôi muốn tìm hiểu</h3><p>{draft.hypothesis || 'Chưa ghi thêm.'}</p></section><section><h3>Điều tôi sẽ kiểm tra thêm</h3><p>{draft.followup || 'Chưa ghi thêm.'}</p></section><footer><strong>Nguồn và giới hạn</strong><p>{sourceLabel(workspace.provenance.provider)} · Thu thập {new Date(workspace.stamp).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}. Chưa đối chiếu báo cáo gốc. Ghi chú phục vụ học tập, không phải khuyến nghị giao dịch.</p></footer></article>
    <div className="eq-report-download"><button type="button" className="eq-primary" onClick={() => window.print()}><Printer size={17} /> In / Lưu PDF</button><button type="button" className="eq-secondary" onClick={() => downloadFile(`${workspace.ticker}-${analysis.year}-nhan-dinh.html`, reportDocument(workspace, analysis, draft, evidence), 'text/html;charset=utf-8')}><Download size={17} /> Tải bản nhận định</button><p>Bản tải về mở được bằng trình duyệt, kèm số liệu và nguồn.</p></div>
  </dialog>, document.body)
}
