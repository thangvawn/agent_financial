import { ArrowRight, BookOpen, Check, FileText, MessageCircle, NotebookPen } from 'lucide-react'

const SPACES = [
  { id: 'bctc', label: 'BCTC Lab', Icon: FileText },
  { id: 'learn', label: 'Learn Hub', Icon: BookOpen },
  { id: 'ai', label: 'Gia sư Socratic', Icon: MessageCircle },
]

// Presentational only: company and tab selection stay with the homepage/3D stage.
export default function HomeProductPreview({ preview, ticker, sample, onOpenLearning, onOpenBctc }) {
  return SPACES.map(space => {
    const { id, label, Icon } = space
    return (
    <div key={id} role="tabpanel" id={`home-panel-${id}`} aria-labelledby={`home-tab-${id}`} hidden={preview !== id} tabIndex={0} className="ns-preview-panel">
      {preview === id && <div className={`ns-preview-scene ns-preview-scene--${id}`}>
        <div className="ns-workbench">
          <div className="ns-workbench__bar">
            <span className="ns-window-mark" aria-hidden="true"><i /><i /><i /></span>
            <span><Icon size={15} aria-hidden="true" />{label}</span>
            <small>Nội dung minh họa</small>
          </div>
          <div className="ns-workbench__heading">
            <span className="ns-company-mark" aria-hidden="true">{ticker}</span>
            <div><h3>{sample.name}</h3><p>{sample.sector} <span aria-hidden="true">/</span> Ví dụ học tập</p></div>
            <span className="ns-workbench__context">{id === 'bctc' ? 'Đọc & đối chiếu' : 'BCTC-301'}</span>
          </div>
          {id === 'bctc' && <div className="ns-report-desk">
            <div className="ns-report-desk__graphic">
              <p className="ns-preview-eyebrow">{ticker === 'VCB' ? 'Góc nhìn ngân hàng' : 'Chất lượng lợi nhuận'}</p>
              <h4>{ticker === 'VCB' ? 'Vốn. Tín dụng. Rủi ro.' : 'Lợi nhuận có thành tiền?'}</h4>
              <ReportGraphic ticker={ticker} ratio={sample.metrics[2][1]} />
            </div>
            <dl className="ns-metrics">
              {sample.metrics.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
            </dl>
          </div>}
          {id === 'learn' && <div className="ns-study-desk">
            <ol className="ns-study-index" aria-label="Bài học BCTC-301">
              <li className="is-current"><span>01</span>Liên kết ba báo cáo</li>
              <li><span>02</span>Phân tích ROE với DuPont</li>
              <li><span>03</span>Đọc dòng tiền CFO / FCF</li>
              <li><span>04</span>Chất lượng lợi nhuận</li>
            </ol>
            <div className="ns-study-page">
              <span className="ns-preview-eyebrow">Bài 01 / Đọc hiểu BCTC</span>
              <h4>Ba báo cáo.<br />Một câu chuyện.</h4>
              <div className="ns-report-map" aria-label="Mối liên hệ giữa bảng cân đối, kết quả kinh doanh và lưu chuyển tiền tệ">
                <span><FileText size={22} aria-hidden="true" />Cân đối</span><ArrowRight size={16} aria-hidden="true" />
                <span><FileText size={22} aria-hidden="true" />Kết quả</span><ArrowRight size={16} aria-hidden="true" />
                <span><FileText size={22} aria-hidden="true" />Dòng tiền</span>
              </div>
              <p>Đọc lợi nhuận. Theo dấu dòng tiền.<br />Đối chiếu với {ticker}.</p>
            </div>
          </div>}
          {id === 'ai' && <div className="ns-tutor-desk">
            <div className="ns-tutor-question"><span>Bạn</span><p>{ticker === 'VCB' ? 'Đọc ngân hàng có gì khác doanh nghiệp sản xuất?' : 'Lợi nhuận tăng có đồng nghĩa với dòng tiền tốt?'}</p></div>
            <div className="ns-tutor-response"><span className="ns-tutor-avatar" aria-hidden="true"><MessageCircle size={18} /></span><div><span>Gia sư Socratic</span><p>{sample.prompt}</p><small><FileText size={13} aria-hidden="true" />Gợi ý đối chiếu · BCTC {ticker}</small></div></div>
          </div>}
          <div className="ns-workbench__footer">
            <span><Check size={14} aria-hidden="true" />{id === 'bctc' ? 'Đối chiếu nguồn & kỳ báo cáo' : 'Học → Tự kiểm tra → Thực hành'}</span>
            <button type="button" className="ns-product__link" onClick={id === 'bctc' ? onOpenBctc : onOpenLearning}>{id === 'bctc' ? 'Mở BCTC Lab' : id === 'learn' ? 'Mở Learn Hub' : 'Học cùng gia sư AI'}<ArrowRight size={15} aria-hidden="true" /></button>
          </div>
        </div>
        <aside className="ns-insight-card" aria-label={id === 'bctc' ? 'Ba nguồn để đối chiếu' : id === 'learn' ? 'Checkpoint minh họa' : 'Ghi chú minh họa'}>
          <div className="ns-insight-card__label">{id === 'bctc' ? <FileText size={16} aria-hidden="true" /> : id === 'learn' ? <Check size={16} aria-hidden="true" /> : <NotebookPen size={16} aria-hidden="true" />}<span>{id === 'bctc' ? 'Đọc cùng kỳ' : id === 'learn' ? 'Checkpoint' : 'Giữ lại lập luận'}</span><small>{ticker}</small></div>
          {id === 'bctc' ? <><h4>Một con số.<br />Ba nguồn kiểm chứng.</h4><div className="ns-source-pages" aria-hidden="true"><span><i />Cân đối</span><span><i />Kết quả</span><span><i />Dòng tiền</span></div><p>Liên kết bảng cân đối, kết quả kinh doanh và lưu chuyển tiền tệ.</p></> : id === 'learn' ? <><h4>Hiểu rồi?<br />Thử giải thích.</h4><p>Doanh thu tăng, nhưng khách hàng đã thanh toán chưa?</p><span className="ns-insight-card__annotation">Đối chiếu khoản phải thu →</span></> : <><h4>Điều cần<br />kiểm chứng.</h4><p>{ticker === 'VCB' ? 'NIM, CASA và dự phòng rủi ro tín dụng.' : 'So sánh CFO với LNST. Đọc biến động khoản phải thu.'}</p><span className="ns-insight-card__annotation">Ghi chú cá nhân / A4</span></>}
        </aside>
      </div>}
      <p className="ns-product__disclosure">{id === 'bctc' ? 'Số liệu minh họa, không cập nhật trực tiếp. Đối chiếu nguồn và kỳ báo cáo trong BCTC Lab.' : id === 'learn' ? 'Học lý thuyết, trả lời checkpoint rồi đối chiếu với doanh nghiệp.' : 'Câu hỏi minh họa. Mở không gian học tập để trao đổi với gia sư AI.'}</p>
    </div>
    )
  })
}

function ReportGraphic({ ticker, ratio }) {
  if (ticker === 'VCB') return <div className="ns-bank-graphic">
    <svg viewBox="0 0 360 170" role="img" aria-label="Sơ đồ ba góc nhìn phân tích ngân hàng: vốn, tín dụng và rủi ro; không biểu diễn quy mô">
      <path d="M84 85H278M180 40V130" stroke="currentColor" strokeOpacity=".3" strokeDasharray="3 5" />
      <circle cx="180" cy="85" r="65" fill="none" stroke="currentColor" strokeWidth="1" strokeOpacity=".2" />
      <circle cx="180" cy="85" r="44" fill="none" stroke="currentColor" strokeWidth="12" strokeOpacity=".15" />
      <circle cx="180" cy="85" r="44" fill="none" stroke="currentColor" strokeWidth="12" strokeDasharray="66 210" transform="rotate(-90 180 85)" />
      <circle cx="84" cy="85" r="5" fill="currentColor" /><circle cx="278" cy="85" r="5" fill="currentColor" />
      <text x="180" y="91" textAnchor="middle" fill="currentColor" fontSize="18">VCB</text>
    </svg>
    <div><span>Vốn</span><span>Tín dụng</span><span>Rủi ro</span></div>
  </div>
  const numericRatio = Number.parseFloat(ratio.replace(',', '.'))
  return <div className="ns-cash-graphic">
    <svg viewBox="0 0 360 180" role="img" aria-label={`So sánh chuẩn hóa: lợi nhuận sau thuế bằng 1, dòng tiền kinh doanh bằng ${ratio}. Số liệu minh họa.`}>
      {[50, 110, 170, 230, 290].map(x => <path key={x} d={`M${x} 18V152`} stroke="currentColor" strokeOpacity=".13" strokeDasharray="2 5" />)}
      <text x="0" y="30" fill="currentColor" fontSize="12">Lợi nhuận sau thuế</text>
      <rect x="0" y="42" width="220" height="28" rx="3" fill="currentColor" opacity=".35" />
      <text x="232" y="61" fill="currentColor" fontSize="14">1,00</text>
      <text x="0" y="104" fill="currentColor" fontSize="12">Dòng tiền kinh doanh</text>
      <rect x="0" y="116" width={220 * numericRatio} height="28" rx="3" fill="currentColor" />
      <text x={232 * numericRatio} y="135" fill="currentColor" fontSize="14">{ratio}</text>
      <path d="M0 160H355" stroke="currentColor" strokeOpacity=".3" />
    </svg>
    <p>CFO / LNST · Chuẩn hóa LNST = 1</p>
  </div>
}
