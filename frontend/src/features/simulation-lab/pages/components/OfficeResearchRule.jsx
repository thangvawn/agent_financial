import { periodDate } from '../../utils/backtestReport'

const titles = {market_report:'Phân tích thị trường', sentiment_report:'Tâm lý thị trường', news_report:'Tin tức', fundamentals_report:'Phân tích cơ bản', investment_plan:'Kết luận nghiên cứu', trader_investment_plan:'Kế hoạch giao dịch', final_trade_decision:'Kết luận cuối cùng'}

export default function OfficeResearchRule({draft, holdoutStart}) {
  const {rule, source} = draft
  const knownAt = [source.created_at?.slice(0,10),source.report_date].filter(Boolean).sort().at(-1)
  const reportHash = new URLSearchParams({view:'research',session:source.session_id,report:source.report_key})
  return <section className="aq-ideas" aria-label="Giả thuyết từ báo cáo Office">
    <header><h3>{rule.name}</h3><p>{source.ticker} · {periodDate(source.report_date)} · {titles[source.report_key] || source.report_key} · {draft.method === 'openai' ? ('OpenAI · ' + (draft.model || 'Diễn giải bằng AI')) : 'Quy tắc cục bộ'}</p></header>
    <blockquote>{source.excerpt}</blockquote>
    <p><a href={'/trading-office/index.html#'+reportHash} target="_blank" rel="noreferrer">Mở báo cáo nguồn</a></p>
    {source.intent === 'propose' && <p><b>{draft.method === 'openai' ? 'Giả thuyết mới do AI đề xuất' : 'Giả thuyết mới từ mẫu định lượng'}</b> · Điều kiện dưới đây được thêm để thử nghiệm quan sát trong báo cáo.</p>}
    <p><b>Vào lệnh</b> · {rule.entry}</p><p><b>Thoát lệnh</b> · {rule.exit}</p>
    <p><b>Giả định</b> · {rule.assumptions}</p>
    {source.data_status && !['available','complete','ok'].includes(source.data_status) && <p>Trạng thái dữ liệu của báo cáo nguồn · {source.data_status}</p>}
    {source.mode==='demo' && <p>Trích từ phiên minh họa.</p>}
    {source.rating==='REVIEW' && <p>Office đã đánh dấu kết luận nguồn cần xem xét lại.</p>}
    {holdoutStart <= knownAt && <p>Kiểm tra hồi cứu. Báo cáo có sau hoặc trong kỳ đánh giá. Có thể chọn kỳ bắt đầu sau {periodDate(knownAt)} để kiểm tra dữ liệu xuất hiện sau nhận định.</p>}
    {draft.minimum_fit_bars > 0 && <p>Cần ít nhất {draft.minimum_fit_bars} nến trong kỳ huấn luyện cho quy tắc này.</p>}
    <details><summary>Xem mã Quanta đã biên dịch</summary><pre>{rule.code}</pre></details>
  </section>
}
