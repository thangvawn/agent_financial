import {
  SparkleAppCta,
  SparkleHighlights,
  SparklePlans,
} from './HomeSparkleSections'
import { useSparkleMotion } from '../hooks/useSparkleMotion'
import './home.css'

const KICKER = 'home-v2-kicker'

export default function HomePage({
  sessionId,
  onOpenLearning,
  onOpenGuidedInvesting,
  onOpenGlobalTerminal,
  onOpenNews,
  onOpenProLab,
  onOpenOnboarding,
}) {
  const actions = {
    onOpenLearning,
    onOpenGuidedInvesting: () => onOpenGuidedInvesting?.('overview'),
    onOpenGlobalTerminal,
    onOpenNews,
    onOpenProLab,
    onOpenOnboarding,
    primary: sessionId ? onOpenLearning : onOpenOnboarding,
    primaryLabel: sessionId ? 'Vào Learn Hub' : 'Bắt đầu onboarding',
  }

  useSparkleMotion()

  return (
    <section className="home-redesign sparkle-home" aria-label="Northstar Finance Lab">
      <SparkleHero actions={actions} />
      <SparkleDemoFlow />
      <SparkleFeatureGrid />
      <SparkleAppCta actions={actions} />
      <SparkleHighlights />
      <SparklePlans onOpen={actions} />
    </section>
  )
}

function SparkleHero({ actions }) {
  return (
    <section className="sparkle-hero" aria-label="Northstar Finance hero">
      <div className="sparkle-hero-copy">
        <p className={KICKER}>Northstar Finance Lab</p>
        <h1>Học và thực hành tài chính có kiểm soát.</h1>
        <p>
          Nền tảng cho sinh viên Việt Nam: Learn Hub làm gốc kiến thức, Market & Portfolio, News,
          BCTC và Simulation Lab là nơi quan sát và luyện tập — không phải khuyến nghị mua bán.
        </p>
        <div className="sparkle-hero-actions">
          <button type="button" className="sparkle-button sparkle-button--light" onClick={actions.primary}>
            {actions.primaryLabel}
          </button>
          <button type="button" className="sparkle-button sparkle-button--dark" onClick={actions.onOpenGlobalTerminal}>
            Xem Market
          </button>
        </div>
      </div>
      <div className="sparkle-dashboard-stage sparkle-reveal" aria-label="Financial dashboard preview">
        <div className="sparkle-dashboard-image sparkle-stage-card">
          <div className="sparkle-stage-card__bar">
            <span>NORTHSTAR LAB WORKSPACE</span>
            <span>Education-First • Paper Sandbox</span>
          </div>
          <div className="sparkle-stage-card__grid">
            <div className="sparkle-stage-metric">
              <small>Learn Hub</small>
              <strong>6 Chuyên đề chuẩn</strong>
              <span>Vĩ mô · BCTC · Định giá · Quản trị rủi ro</span>
            </div>
            <div className="sparkle-stage-metric">
              <small>BCTC Analysis</small>
              <strong>So sánh chỉ số & Peer</strong>
              <span>Giải thích cấu trúc biên lợi nhuận, dòng tiền</span>
            </div>
            <div className="sparkle-stage-metric">
              <small>Simulation Lab</small>
              <strong>Backtest & Replay</strong>
              <span>Kiểm chứng kỷ luật vị thế trên lịch sử</span>
            </div>
          </div>
          <svg
            viewBox="0 0 640 120"
            className="sparkle-stage-chart"
            role="img"
            aria-label="Minh họa đường tích lũy kỷ luật danh mục"
          >
            <path
              d="M0 96 C80 92, 120 70, 190 74 C260 78, 310 48, 390 52 C470 56, 540 24, 640 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            />
          </svg>
        </div>
        <div className="sparkle-floating-card sparkle-floating-card--left">
          <small>Guardrail giáo dục</small>
          <strong>Giải thích, không phím hàng</strong>
        </div>
        <div className="sparkle-floating-card sparkle-floating-card--right">
          <small>Dữ liệu chuẩn hóa</small>
          <strong>HOSE · HNX · Macro</strong>
        </div>
      </div>
    </section>
  )
}

function SparkleDemoFlow() {
  const steps = [
    {
      number: '01',
      title: 'Onboarding nhẹ',
      description: 'Vài câu hỏi để hiểu trình độ và mục tiêu học — không phải tư vấn đầu tư.',
    },
    {
      number: '02',
      title: 'Learn Hub',
      description: 'Thư viện video, sách và tài liệu là gốc kiến thức trước khi nhìn thị trường.',
    },
    {
      number: '03',
      title: 'Quan sát dữ liệu',
      description: 'News và BCTC giúp đọc bối cảnh; AI giải thích chỉ số, không phím hàng.',
    },
    {
      number: '04',
      title: 'Thực hành an toàn',
      description: 'Market lệnh ảo và Simulation Lab để luyện kỷ luật rủi ro trên dữ liệu lịch sử.',
    },
  ]
  return (
    <section className="sparkle-demo-flow sparkle-reveal" aria-label="Luồng sản phẩm">
      <div className="sparkle-section-heading">
        <h2>Một hành trình học có thứ tự.</h2>
        <p>Từ hiểu bản thân → học → đọc dữ liệu → thực hành có kiểm soát.</p>
      </div>
      <div className="sparkle-demo-flow-grid">
        {steps.map((step, index) => (
          <article
            className="sparkle-demo-flow-card sparkle-reveal"
            style={{ '--delay': `${index * 80}ms` }}
            key={step.number}
          >
            <span>{step.number}</span>
            <h3>{step.title}</h3>
            <p>{step.description}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

function SparkleFeatureGrid() {
  return (
    <section className="sparkle-features" aria-label="Tính năng nổi bật">
      <div className="sparkle-feature-copy sparkle-reveal">
        <h2>Learn Hub là gốc. Các module còn lại để thực hành.</h2>
        <p>
          Mỗi không gian một nhiệm vụ: học, theo dõi thị trường, đọc tin, phân tích BCTC,
          hoặc tua kịch bản lịch sử trong Simulation Lab.
        </p>
      </div>
      <div className="sparkle-feature-visual sparkle-feature-visual--one sparkle-reveal">
        <div className="sparkle-preview-panel">
          <span>BẢNG QUAN SÁT THỊ TRƯỜNG</span>
          <strong>Global Terminal &amp; Watchlist</strong>
          <p>Theo dõi nhóm ngành, biến động phiên và lịch sử giá không gắn tín hiệu mua/bán.</p>
        </div>
      </div>
      <div className="sparkle-feature-visual sparkle-feature-visual--two sparkle-reveal">
        <div className="sparkle-preview-panel">
          <span>TRỢ LÝ HỌC TẬP SOCRATIC</span>
          <strong>Hỏi đáp theo ngữ cảnh bài học</strong>
          <p>Đặt câu hỏi về tỷ số tài chính, mô hình định giá hoặc tin vĩ mô ngay khi đọc tài liệu.</p>
        </div>
      </div>
      <div className="sparkle-feature-copy sparkle-reveal">
        <h2>AI để giải thích — không để ra lệnh mua bán.</h2>
        <p>
          Trợ lý định hướng sang bài học, chỉ số BCTC hoặc tin tức. Guardrail ưu tiên giáo dục
          và cảnh báo rủi ro.
        </p>
        <div className="sparkle-check-list">
          <span>Learning path theo trình độ</span>
          <span>Phân tích BCTC và peer</span>
          <span>Thị trường + lệnh giấy</span>
        </div>
      </div>
      <div className="sparkle-feature-copy sparkle-reveal">
        <h2>An toàn, giải thích được, có dữ liệu.</h2>
        <p>Tập trung học và quan sát — không biến Home thành feed tín hiệu.</p>
      </div>
      <div className="sparkle-feature-visual sparkle-feature-visual--three sparkle-reveal">
        <div className="sparkle-preview-panel">
          <span>QUẢN TRỊ RỦI RO DANH MỤC GIẤY</span>
          <strong>Kiểm tra Drawdown &amp; Tỷ trọng</strong>
          <p>Theo dõi hiệu suất giả lập và nhật ký giao dịch để rèn tính kỷ luật.</p>
        </div>
      </div>
    </section>
  )
}
