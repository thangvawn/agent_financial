import { sourceLabel } from './model.js'
import { useEffect, useRef } from 'react'
import { Database, Download, ExternalLink, X } from 'lucide-react'
import { downloadFile } from './download'

export default function SourceDialog({ workspace, item, onClose, raw }) {
  const dialog = useRef(null)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog className="eq-source-dialog" ref={dialog} onClose={onClose} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }} aria-labelledby="eq-source-title">
    <div className="eq-dialog-inner"><div className="eq-dialog-heading"><span className="eq-overline"><Database size={14} /> Nguồn và cách tính</span><button className="eq-icon-button" type="button" aria-label="Đóng nguồn dữ liệu" onClick={() => dialog.current.close()}><X size={19} /></button></div>
      <h2 id="eq-source-title">{item?.label || 'Bộ dữ liệu của bài thực hành'}</h2>
      {item && <><div className="eq-source-value">{item.display}<span>{workspace.ticker} · Năm {item.year}</span></div><div className="eq-formula"><span>{item.type}</span><p>{item.formula}</p></div></>}
      <dl className="eq-source-details"><div><dt>Nguồn cung cấp</dt><dd>{sourceLabel(workspace.provenance.provider)}</dd></div>{item && <div><dt>Báo cáo / cách lấy</dt><dd>{item.origin}</dd></div>}<div><dt>Ngày thu thập</dt><dd>{new Date(workspace.stamp).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} (GMT+7)</dd></div><div><dt>Đơn vị dữ liệu gốc</dt><dd>VND · giao diện quy đổi sang tỷ đồng</dd></div><div><dt>Đối chiếu PDF gốc</dt><dd>Chưa xác nhận trong bài thực hành này</dd></div></dl>
      <div className="eq-source-limit"><strong>Đọc dữ liệu trong đúng bối cảnh</strong><p>Dữ liệu năm do hệ thống chuẩn hóa từ các kỳ nguồn. Chưa có bằng chứng về phạm vi kiểm toán hoặc đủ bốn quý cho từng năm.</p>{workspace.excluded.length > 0 && <p>Không đưa {workspace.excluded.join(', ')} vào so sánh: đây là năm tại hoặc sau thời điểm thu thập, chưa xác nhận đủ kỳ.</p>}<p>{workspace.provenance.license_notice}</p></div>
      <div className="eq-dialog-actions"><button className="eq-secondary" type="button" onClick={() => downloadFile(`${workspace.ticker}-workspace.json`, JSON.stringify(raw, null, 2), 'application/json')}><Download size={16} /> Tải bộ số liệu</button><a href="https://fpt.com/vi/nha-dau-tu" target="_blank" rel="noreferrer">Quan hệ nhà đầu tư FPT <ExternalLink size={14} /></a></div>
    </div>
  </dialog>
}
