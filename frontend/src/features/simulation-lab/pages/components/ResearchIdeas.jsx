import { number, pct, periodDate } from '../../utils/backtestReport'

function observedEffect(measured, minimum) {
  if (!measured) return 'Chưa đo'
  if (measured.events < minimum) return `Chưa đủ mẫu (${measured.events}/${minimum} lần)`
  return `${number(measured.lift_pp)} điểm % so với nền · ${measured.events} lần`
}

export default function ResearchIdeas({ plan, candidates, report }) {
  return <section className="aq-ideas" aria-label="Ý tưởng chiến lược được sinh">
    <header><h3>Ý tưởng từ dữ liệu huấn luyện</h3>
      <p>{periodDate(plan.fit_from)} – {periodDate(plan.fit_to)} · Đã xét {plan.examined} cặp điều kiện.</p></header>
    {!plan.ideas.length && <p role="status">Chưa có quy tắc đạt cả số lần xuất hiện tối thiểu và lợi suất cao hơn mức nền.</p>}
    {plan.ideas.map(idea => <article key={idea.family}>
      <h4>{idea.name}</h4><p>{idea.hypothesis}</p>
      <dl>
        <div><dt>Lần quan sát*</dt><dd>{idea.events}</dd></div>
        <div><dt>Lợi suất {plan.horizon} phiên</dt><dd>{pct(idea.mean_pct, true)}</dd></div>
        <div><dt>So với mức nền</dt><dd>{number(idea.lift_pp)} điểm %</dd></div>
      </dl>
      {report && <dl className="aq-idea-followup">
        <div><dt>Xác thực · quy tắc đã khóa</dt><dd>{observedEffect(report.trials.find(t => t.family === idea.family)?.event_study, plan.min_events)}</dd></div>
        <div><dt>Ngoài mẫu · quy tắc đã khóa</dt><dd>{report.finalists.some(f => f.family === idea.family)
          ? observedEffect(report.finalists.find(f => f.family === idea.family).event_study, plan.min_events)
          : 'Không chuyển sang ngoài mẫu'}</dd></div>
      </dl>}
      <details><summary>Quy tắc giao dịch và mã Quanta</summary>
        <p>Vào khi {idea.entry}. Tỷ trọng {plan.size_pct}%, chốt lời {plan.take_pct}%, cắt lỗ {plan.stop_pct}%.</p>
        {candidates.filter(c => c.family === idea.family).map(c => <details key={c.id}>
          <summary>Thoát khi {c.exit_rule}</summary><pre>{c.code}</pre>
        </details>)}
      </details>
    </article>)}
    <p className="aq-method">* Ngưỡng thấp/cao lấy từ phân vị 33% và 67% của kỳ huấn luyện. Mỗi quy tắc cần ít nhất {plan.min_events} cửa sổ không chồng nhau. Đo trước phí từ giá mở cửa phiên kế tiếp đến giá đóng cửa phiên thứ {plan.horizon}.
      {plan.baseline_pct != null && <> Mức nền trên cùng kỳ là {pct(plan.baseline_pct, true)}.</>} Chỉ xét cửa sổ có khối lượng ở cả phiên vào và phiên cuối. Backtest tính chi phí riêng.</p>
  </section>
}
