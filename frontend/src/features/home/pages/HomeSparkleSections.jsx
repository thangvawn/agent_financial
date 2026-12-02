import { ArrowRight, BookOpen, Check, FileText, Play } from 'lucide-react'

const WORKFLOW_STEPS = [
  ['01', 'Học & Ghi chú mốc video', 'Theo dõi 42 bài giảng Tiếng Việt, chèn nhanh mốc thời gian video và khung ghi chú 3 bước tự lưu.'],
  ['02', 'Kiểm tra kiến thức', 'Trả lời câu hỏi Checkpoint ngay trong bài giảng; tự kiểm tra mức độ hiểu trước khi chuyển sang thực hành.'],
  ['03', 'Thực hành 1 chạm BCTC VN30', 'Mở thẳng bảng cân đối, dòng tiền và tỷ số của FPT, HPG, VCB ngay từ ngữ cảnh bài đang học.'],
  ['04', 'Xuất Hồ sơ học tập khổ A4', 'Đóng gói ghi chú, công thức kiểm chứng và nhiệm vụ thực hành thành bản in A4 gọn đẹp.'],
]

const CURRICULUM_CARDS = [
  { tag: 'BCTC-301 · 4 bài', title: 'Đọc hiểu & Bóc tách Báo cáo Tài chính', desc: 'Liên kết 3 báo cáo, DuPont ROE, dòng tiền CFO/FCF và nhận diện bút toán bất thường.', ticker: 'FPT · HPG' },
  { tag: 'VAL-201 · 4 bài', title: 'Định giá Doanh nghiệp & Biên an toàn', desc: 'Chiết khấu dòng tiền DCF, chi phí vốn WACC và cách tránh bội số P/E, P/B ảo.', ticker: 'FPT · VCB' },
  { tag: 'QUANT-501 · 4 bài', title: 'Quản trị Rủi ro Định lượng & Backtest', desc: 'Historical VaR, Expected Shortfall (CVaR), kiểm thử chiến lược có phí và trượt giá.', ticker: 'FPT · HPG' },
  { tag: 'MACRO-401 · 5 bài', title: 'Chu kỳ Kinh tế, Lạm phát & Lãi suất', desc: 'Đánh giá tác động chính sách tiền tệ tới chi phí vốn và nhóm ngành chu kỳ.', ticker: 'HPG · SSI' },
  { tag: 'BOND-601 · 4 bài', title: 'Trái phiếu & Đường cong Lợi suất', desc: 'Đo độ nhạy Duration và kiểm tra năng lực trả lãi vay từ bảng BCTC doanh nghiệp.', ticker: 'HPG · VIC' },
  { tag: 'PSYCH-901 · 4 bài', title: 'Tâm lý học Hành vi & Kỷ luật Vốn', desc: 'Kiểm soát thiên kiến sợ mất mát (loss aversion) và giới hạn Drawdown tối đa.', ticker: 'VNM · FPT' },
]

const PRICING_TIERS = [
  {
    name: 'Khởi đầu (Miễn phí)',
    price: '0đ',
    period: 'Mãi mãi',
    featured: false,
    cta: 'Bắt đầu miễn phí',
    perks: [
      'Trọn bộ 10 khóa học & 42 bài giảng Tiếng Việt',
      '5 lượt hỏi đáp AI Socratic mỗi ngày',
      'Thực hành BCTC mẫu (FPT, HPG) & xuất bản in A4',
    ],
  },
  {
    name: 'Pro Thực chiến',
    price: '149.000đ',
    period: '/ tháng',
    featured: true,
    cta: 'Đăng ký & Nâng cấp VietQR',
    perks: [
      '150 lượt AI Socratic & phân tích định lượng/ngày',
      'Mở khóa đầy đủ 30 doanh nghiệp VN30 trên BCTC Lab',
      'Mở rộng Simulation Lab, bộ đề luyện thi & bản in A4',
    ],
  },
  {
    name: 'Học kỳ (4 tháng)',
    price: '399.000đ',
    period: '/ 4 tháng · Tiết kiệm 33%',
    featured: false,
    cta: 'Chọn gói Học kỳ',
    perks: [
      'Trọn vẹn toàn bộ quyền lợi gói Pro Thực chiến',
      'Thiết kế tối ưu cho 1 học kỳ Đại học / ôn thi CFA',
      'Kích hoạt tức thì qua VietQR không cần chờ duyệt',
    ],
  },
]

export function LandingWorkflowPreview({ onOpenLearning, onOpenBctc }) {
  return (
    <>
      <section id="home-pillars" className="ns-section ns-feature" aria-labelledby="home-method-title">
        <div className="ns-feature__copy">
          <h2 id="home-method-title">Lý thuyết,<br />gặp thực tế.</h2>
          <p>Đừng dừng lại ở một công thức. Đọc bài học, mở báo cáo doanh nghiệp và tìm lời giải từ chính những con số.</p>
          <dl className="ns-feature__facts">
            <div><dt>Tiếng Việt</dt><dd>Từ nền tảng đến chuyên sâu</dd></div>
            <div><dt>VN30</dt><dd>Doanh nghiệp để đối chiếu</dd></div>
            <div><dt>Checkpoint</dt><dd>Kiểm tra điều vừa học</dd></div>
            <div><dt>A4</dt><dd>Giữ lại tư duy của riêng bạn</dd></div>
          </dl>
          <button type="button" className="ns-text-link" onClick={onOpenLearning}>Khám phá Learn Hub<ArrowRight size={16} aria-hidden="true" /></button>
        </div>
        <div className="ns-learning-composition">
        <div className="ns-learning-preview" aria-label="Minh họa nội dung Learn Hub">
          <div className="ns-demo-toolbar"><BookOpen size={15} aria-hidden="true" /><span>Learn Hub</span><small>Nội dung minh họa</small></div>
          <div className="ns-learning-preview__body">
            <aside className="ns-lesson-index">
              <strong>Đọc hiểu BCTC</strong>
              <ol><li><Check size={13} aria-hidden="true" />Ba báo cáo, một câu chuyện</li><li className="is-current"><Play size={13} aria-hidden="true" />Dòng tiền &amp; lợi nhuận</li><li>Phân tích DuPont</li><li>Kiểm chứng doanh nghiệp</li></ol>
            </aside>
            <div className="ns-lesson-sheet">
              <span>BCTC-301</span><h3>Lợi nhuận tốt.<br />Dòng tiền có tốt?</h3>
              <div className="ns-formula"><span>Chất lượng lợi nhuận</span><strong>CFO <span>/</span> LNST</strong></div>
              <p>Lợi nhuận và dòng tiền không luôn đi cùng nhau. Hãy bắt đầu từ khoản phải thu và hàng tồn kho.</p>

            </div>
          </div>
          <button type="button" className="ns-demo-action" onClick={onOpenLearning}>Mở bài học trong Learn Hub<ArrowRight size={15} aria-hidden="true" /></button>
        </div>
        <aside className="ns-checkpoint" aria-label="Checkpoint minh họa"><span><Check size={15} aria-hidden="true" />Checkpoint / 01</span><strong>Hiểu rồi? Thử giải thích.</strong><p>Doanh thu tăng, nhưng khách hàng đã thanh toán chưa?</p></aside>
        </div>
      </section>
      <section className="ns-section ns-workflow" aria-label="Quy trình học tập">
        <ol>{WORKFLOW_STEPS.map(([num, title, desc]) => <li key={num}><span>{num}</span><h3>{title}</h3><p>{desc}</p></li>)}</ol>
        <button type="button" className="ns-text-link" onClick={onOpenBctc}>Bắt đầu thực hành trong BCTC Lab<ArrowRight size={16} aria-hidden="true" /></button>
      </section>
      <section className="ns-section ns-feature ns-feature--notes" aria-labelledby="home-notes-title">
        <div className="ns-notebook-preview" aria-label="Minh họa sổ ghi chú A4">
          <div className="ns-notebook-preview__bar"><FileText size={16} aria-hidden="true" /><span>Sổ ghi chú cá nhân</span><small>A4</small></div>
          <article className="ns-notebook-paper">
            <p className="ns-notebook-paper__meta">Ghi chú minh họa · BCTC-301</p>
            <h3>Đằng sau một<br />con số lợi nhuận.</h3>
            <dl><div><dt>Điều tôi hiểu</dt><dd>Lợi nhuận ghi nhận chưa chắc đã là tiền thu về.</dd></div><div><dt>Điều cần kiểm chứng</dt><dd>So sánh CFO với LNST qua nhiều kỳ. Đọc biến động khoản phải thu.</dd></div><div><dt>Câu hỏi tiếp theo</dt><dd>Dòng tiền này đến từ hoạt động cốt lõi hay từ thay đổi vốn lưu động?</dd></div></dl>
            <footer>Northstar Finance Lab<span>01</span></footer>
          </article>
        </div>
        <div className="ns-feature__copy">
          <h2 id="home-notes-title">Không chỉ ghi nhớ.<br />Giữ lại cách bạn nghĩ.</h2>
          <p>Gia sư Socratic gợi mở câu hỏi để bạn tự lập luận. Ghi chú theo mốc video, lưu công thức và xuất hồ sơ học tập khổ A4.</p>
          <ul className="ns-feature__list"><li><Check size={17} aria-hidden="true" />Hỏi đáp gắn với bài đang học</li><li><Check size={17} aria-hidden="true" />Ghi lại giả định và nguồn kiểm chứng</li><li><Check size={17} aria-hidden="true" />Mang theo bản in để học tiếp</li></ul>
          <button type="button" className="ns-text-link" onClick={onOpenLearning}>Vào không gian học tập<ArrowRight size={16} aria-hidden="true" /></button>
        </div>
      </section>
    </>
  )
}

export function LandingCurriculum({ onOpenLearning }) {
  return (
    <section id="home-curriculum" className="ns-section ns-curriculum">
      <div className="ns-section__head"><h2>Đi xa hơn.<br />Từ một nền tảng vững.</h2><p>10 khóa học tiếng Việt. Dưới đây là sáu chuyên đề để bạn khám phá.</p></div>
      <div className="ns-course-list">
        {CURRICULUM_CARDS.map(item => (
          <button key={item.tag} type="button" className="ns-course-row" onClick={onOpenLearning} aria-label={`Khám phá ${item.title} trong Learn Hub`}>
            <span className="ns-course-row__tag">{item.tag}</span>
            <span className="ns-course-row__body"><strong>{item.title}</strong><span>{item.desc}</span></span>
            <span className="ns-course-row__case">{item.ticker}</span><ArrowRight size={20} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="ns-center-action"><button type="button" className="ns-btn ns-btn--ghost" onClick={onOpenLearning}>Khám phá đủ 10 khóa học<ArrowRight size={16} aria-hidden="true" /></button></div>
    </section>
  )
}

export function LandingPricing({ onStartFree, onOpenOnboarding }) {
  return (
    <section id="home-pricing" className="ns-section">
      <div className="ns-section__head">
        <h2>Bắt đầu miễn phí.<br />Học sâu theo cách của bạn.</h2>
        <p>Nâng cấp khi bạn cần thêm lượt AI và không gian thực hành.</p>
      </div>
      <div className="ns-pricing-grid">
        {PRICING_TIERS.map((tier) => (
          <article key={tier.name} className={`ns-price-card ${tier.featured ? 'is-featured' : ''}`}>
            <h3>{tier.name}</h3>
            <div className="ns-price-row">
              <strong>{tier.price}</strong>
              <span>{tier.period}</span>
            </div>
            <ul>
              {tier.perks.map((perk) => (
                <li key={perk}><Check size={16} aria-hidden="true" /><span>{perk}</span></li>
              ))}
            </ul>
            <button
              type="button"
              className={`ns-btn ${tier.featured ? 'ns-btn--primary' : 'ns-btn--ghost'}`}
              onClick={tier.featured ? onStartFree : onOpenOnboarding}
            >
              {tier.cta}
            </button>
          </article>
        ))}
      </div>
    </section>
  )
}

export function LandingFooter() {
  return (
    <footer className="ns-footer">
      <div>
        <strong>Northstar Finance Lab</strong>
        <p>Nền tảng học và thực hành phân tích Báo cáo Tài chính Việt Nam. Mọi thông tin và ví dụ mô phỏng chỉ phục vụ mục đích giáo dục, không phải khuyến nghị đầu tư chứng khoán.</p>
      </div>
      <span>© 2026 Northstar Finance Lab</span>
    </footer>
  )
}
