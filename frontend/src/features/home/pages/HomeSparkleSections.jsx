export function SparkleAppCta({ actions }) {
  return (
    <section className="sparkle-app-cta sparkle-reveal" aria-label="Bắt đầu Northstar">
      <div>
        <h2>Một lab tài chính thông minh — không chỉ dashboard.</h2>
        <p>*Tập trung trải nghiệm, giải thích, dữ liệu và an toàn người học.</p>
        <div className="sparkle-hero-actions" style={{ justifyContent: 'flex-start', marginTop: 20 }}>
          <button type="button" className="sparkle-button sparkle-button--light" onClick={actions.primary}>
            {actions.primaryLabel}
          </button>
          <button type="button" className="sparkle-button sparkle-button--dark" onClick={actions.onOpenLearning}>
            Learn Hub
          </button>
        </div>
      </div>
      <div className="sparkle-phone-preview">
        <div className="sparkle-preview-panel">
          <span>LỘ TRÌNH THỰC HÀNH</span>
          <strong>1. Học khái niệm → 2. Đọc BCTC → 3. Backtest kịch bản</strong>
          <p>Mỗi bài học đều liên kết trực tiếp tới bộ số liệu thật và mô phỏng kiểm chứng.</p>
        </div>
      </div>
    </section>
  )
}

export function SparkleHighlights() {
  const quotes = [
    ['01', 'Learn Hub', 'Thư viện video, sách và tài liệu làm gốc kiến thức trước khi thực hành.'],
    ['02', 'News & Intelligence', 'Lọc tin, gắn mã và đọc nguồn — nối sang bài học khi cần.'],
    ['03', 'BCTC Analysis', 'Đọc báo cáo, so sánh peer và để AI giải thích chỉ số.'],
    ['04', 'Simulation Lab', 'Backtest, tua lịch sử và đo kỷ luật rủi ro trên dữ liệu quá khứ.'],
  ]

  return (
    <section className="sparkle-testimonials sparkle-reveal" aria-label="Điểm nổi bật">
      <h2>Dự án có gì nổi bật?</h2>
      <div className="sparkle-testimonial-grid">
        {quotes.map(([badge, name, quote], index) => (
          <article
            key={name}
            className="sparkle-testimonial-card sparkle-reveal"
            style={{ '--delay': `${index * 90}ms` }}
          >
            <span className="sparkle-testimonial-badge">{badge}</span>
            <strong>{name}</strong>
            <p>{quote}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

export function SparklePlans({ onOpen }) {
  return (
    <section className="sparkle-plans sparkle-reveal" aria-label="Hai lớp trải nghiệm">
      <div className="sparkle-section-heading">
        <h2>Hai lớp trải nghiệm trong lab.</h2>
        <p>Học & quan sát cho mọi người; Simulation Lab cho thực hành sâu hơn.</p>
      </div>
      <div className="sparkle-plan-grid">
        <article className="sparkle-plan-card">
          <span>Core</span>
          <h3>Learn & Observe</h3>
          <p>Onboarding, Learn Hub, News, BCTC và Market giấy cho người mới.</p>
          <ul>
            <li>Onboarding</li>
            <li>Learn Hub</li>
            <li>Market & News</li>
          </ul>
          <button type="button" className="sparkle-button sparkle-button--dark" onClick={onOpen.onOpenLearning}>
            Mở Learn Hub
          </button>
        </article>
        <article className="sparkle-plan-card sparkle-plan-card--dark">
          <span>Practice</span>
          <h3>Simulation Lab</h3>
          <p>Strategy builder, time skip / bar replay, kịch bản lịch sử và analytics.</p>
          <ul>
            <li>Backtest</li>
            <li>Scenarios</li>
            <li>Risk metrics</li>
          </ul>
          <button type="button" className="sparkle-button sparkle-button--light" onClick={onOpen.onOpenProLab}>
            Mở Simulation Lab
          </button>
        </article>
      </div>
    </section>
  )
}
