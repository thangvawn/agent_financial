import { number, pct, periodDate, vnd } from '../../utils/backtestReport'

const fitReasons = {
  insufficient_closed_trades: 'Tổng số lệnh đóng chưa đủ',
  concentrated_in_one_period: 'Một nửa kỳ có ít hơn hai lệnh đóng',
  nonpositive_period_return: 'Có nửa kỳ mà lợi suất tài khoản hoặc lãi trung bình mỗi lệnh bằng hoặc dưới 0%',
  nonpositive_period_lift: 'Có nửa kỳ không vượt nền cùng thời gian nắm giữ',
}

function FitRejections({ plan }) {
  const rejected = (plan.diagnostics ?? []).filter(t => t.reason)
  if (!rejected.length) return null
  return <details open={!plan.ideas.length || undefined}>
    <summary>Biến thể bị loại khi huấn luyện · {rejected.length}</summary>
    <ul className="aq-rejections">{rejected.map(t => <li key={t.id}>
      <strong>{t.name || t.family}</strong> · {fitReasons[t.reason] || t.reason}.
      {' '}{t.events} lệnh đóng{t.mean_pct != null && <>, trung bình {pct(t.mean_pct, true)} mỗi lệnh</>}.
      {t.code && <details><summary>Xem điều kiện và mã đã thử</summary><p>{t.entry} Thoát khi {t.exit_rule.toLocaleLowerCase('vi')} hoặc chạm ngưỡng chốt lời {pct(t.take_pct)} hay cắt lỗ {pct(t.stop_pct)}. Tỷ trọng {pct(t.size_pct)} vốn.</p><pre>{t.code}</pre></details>}
    </li>)}</ul>
  </details>
}

function observedEffect(measured, minimum) {
  if (!measured) return 'Chưa đo'
  if (measured.events === 0) return 'Không có tín hiệu trong kỳ'
  if (minimum != null && measured.events < minimum) return `Chưa đủ mẫu (${measured.events}/${minimum} lần)`
  return `${number(measured.lift_pp)} điểm % so với nền · ${measured.events} lần`
}

function Idea({ idea, plan, candidates, report, mechanism }) {
  const trials = report?.trials.filter(t => t.family === idea.family) ?? []
  const finalist = report?.finalists.find(f => f.family === idea.family)
  const eventMinimum = mechanism ? null : plan.min_events
  const representative = candidates.find(c => c.id === idea.representative_id)
  const size = idea.size_pct ?? plan.size_pct
  const stop = idea.stop_pct ?? plan.stop_pct
  const take = idea.take_pct ?? plan.take_pct
  const risk = [
    size != null && `Dùng ${pct(size)} vốn mỗi lần vào lệnh`,
    stop != null && `cắt lỗ ${pct(stop)}`,
    take != null && `chốt lời ${pct(take)}`,
  ].filter(Boolean).join(', ')
  return <article>
    <h4>{idea.name}</h4><p>{idea.hypothesis}</p>
    {mechanism && <>
      {idea.rationale && idea.rationale !== idea.hypothesis && <p>{idea.rationale}</p>}
      {idea.regime && <p><strong>Bối cảnh thị trường</strong> · {idea.regime}</p>}
      {idea.guard && idea.guard !== idea.regime && <p><strong>Điều kiện lọc</strong> · {idea.guard}</p>}
      <p><strong>Điều kiện vào</strong> · {idea.entry}</p>
      {risk && <p>{risk}. Khi đạt ngưỡng, hệ thống phát lệnh thoát cho phiên khớp kế tiếp. Mức lỗ thực tế có thể cao hơn ngưỡng dừng.</p>}
      {representative && <p><strong>Biến thể dùng để đo khi huấn luyện</strong> · {representative.exit_rule}</p>}
    </>}
    <dl>
      <div><dt>{mechanism ? 'Lệnh đóng khi huấn luyện' : 'Tín hiệu độc lập'}</dt><dd>{idea.events}</dd></div>
      <div><dt>{mechanism ? 'Lợi suất ròng trung bình mỗi lệnh' : `Lợi suất ${plan.horizon} phiên trước phí`}</dt><dd>{pct(idea.mean_pct, true)}</dd></div>
      <div><dt>{mechanism ? 'So với nền cùng kỳ nắm giữ' : 'So với nền cùng mã'}</dt><dd>{number(idea.lift_pp)} điểm %</dd></div>
    </dl>
    {mechanism && idea.folds?.length > 0 && <p>Từng nửa kỳ huấn luyện (lệnh đóng, lợi suất ròng trung bình) · {idea.folds.map(fold =>
      `${fold.events} lệnh, ${pct(fold.mean_pct, true)}`).join(' / ')}.</p>}
    {mechanism && finalist && <dl className="aq-idea-followup">
      <div><dt>Ngoài mẫu · lợi suất tài khoản</dt><dd>{pct(finalist.metrics.totalReturnPct, true)} · {finalist.metrics.totalTrades} lệnh đóng</dd></div>
      {finalist.benchmark_return_pct != null && <div><dt>Mua giữ cùng tỷ trọng {pct(finalist.size_pct)}</dt><dd>{pct(finalist.benchmark_return_pct, true)}</dd></div>}
    </dl>}
    {!mechanism && report && <dl className="aq-idea-followup">
      <div><dt>Xác thực · tín hiệu {plan.horizon} phiên trước phí</dt><dd>{observedEffect(trials[0]?.event_study, eventMinimum)}</dd></div>
      <div><dt>Ngoài mẫu · tín hiệu {plan.horizon} phiên trước phí</dt><dd>{finalist
        ? observedEffect(finalist.event_study, eventMinimum)
        : 'Không chuyển sang ngoài mẫu'}</dd></div>
    </dl>}
    {mechanism && report && !finalist && trials.length > 0 && <ul className="aq-rejections">
      {trials.map(t => <li key={t.id}><strong>{t.exit_rule || t.name}</strong> · {t.reason}</li>)}
    </ul>}
    <details><summary>Quy tắc giao dịch và mã Quanta</summary>
      {!mechanism && <p>Vào khi {idea.entry}. {risk}.</p>}
      {candidates.filter(c => c.family === idea.family).map(c => <details key={c.id}>
        <summary>{mechanism ? 'Thoát lệnh · ' : 'Thoát khi '}{c.exit_rule || c.name}</summary><pre>{c.code}</pre>
      </details>)}
    </details>
  </article>
}

export default function ResearchIdeas({ plan, candidates, report }) {
  const mechanism = plan.method === 'quanta-mechanism-discovery-v2'
  const emptyMessage = plan.empty_message || (mechanism
    ? 'Chưa có giả thuyết đạt tiêu chí huấn luyện để đưa sang kỳ xác thực.'
    : 'Chưa có quy tắc đạt cả số lần xuất hiện tối thiểu và lợi suất cao hơn mức nền.')
  return <section className="aq-ideas" aria-label="Ý tưởng chiến lược được sinh">
    <header><h3>Ý tưởng từ dữ liệu huấn luyện</h3>
      <p>{periodDate(plan.fit_from)} – {periodDate(plan.fit_to)} · Đã xét {plan.examined} {mechanism ? 'biến thể' : 'cặp điều kiện'}.</p></header>
    {!plan.ideas.length && <p role="status">{emptyMessage}</p>}
    {plan.ideas.map(idea => <Idea key={idea.family} idea={idea} plan={plan} candidates={candidates} report={report} mechanism={mechanism}/>)}
    {mechanism ? <>
      <FitRejections plan={plan}/>
      <p className="aq-method">Mỗi biến thể cần ít nhất {plan.min_events} lệnh đóng trên hai nửa kỳ huấn luyện. Lợi suất mỗi lệnh đã trừ chi phí và được so với mua giữ cùng mã trong cùng số phiên.
        {plan.fit_capital != null && <> Vốn mô phỏng {vnd(plan.fit_capital)}.</>}{plan.fit_slippage_bps != null && <> Trượt giá {number(plan.fit_slippage_bps)} bp mỗi chiều.</>}</p>
    </> : <p className="aq-method">Ngưỡng thấp/cao lấy từ phân vị 33% và 67% của kỳ huấn luyện. Mỗi giả thuyết cần ít nhất {plan.min_events} cửa sổ tín hiệu không chồng nhau. Lợi suất tín hiệu đo trước phí từ giá mở cửa phiên kế tiếp đến giá đóng cửa phiên thứ {plan.horizon}.
      {plan.baseline_pct != null && <> Mức nền trên cùng kỳ là {pct(plan.baseline_pct, true)}.</>} Backtest tính tỷ trọng vốn, thời điểm thoát và chi phí giao dịch.</p>}
  </section>
}
