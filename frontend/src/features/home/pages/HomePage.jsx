import { useRef, useState } from 'react'
import { ArrowRight, BookOpen, Check, FileText, MessageCircle } from 'lucide-react'

import { ThemeContext } from '../../../shared/theme/appTheme'
import HomeMarketScene from './scene/HomeMarketScene'
import HomeProductPreview from './HomeProductPreview'
import HomeQuestions from './HomeQuestions'
import { useHomeMotion, usePreviewMotion } from './useHomeMotion'
import {
  LandingCurriculum,
  LandingFooter,
  LandingPricing,
  LandingWorkflowPreview,
} from './HomeSparkleSections'
import './home.css'
import './home-refinements.css'
import './home-unified-theme.css'

const SHOWCASE_CASES = {
  FPT: {
    name: 'CTCP FPT', sector: 'Công nghệ',
    metrics: [['Doanh thu năm', '62.849 tỷ'], ['ROE DuPont', '28,4%'], ['CFO / LNST', '1,18x'], ['VaR 95% (1D)', '1,94%']],
    prompt: 'Dòng tiền từ hoạt động kinh doanh cao hơn lợi nhuận sau thuế. Bạn sẽ kiểm tra khoản mục nào để giải thích chênh lệch này?',
  },
  HPG: {
    name: 'Tập đoàn Hòa Phát', sector: 'Thép',
    metrics: [['Doanh thu năm', '138.855 tỷ'], ['ROE DuPont', '11,2%'], ['CFO / LNST', '1,09x'], ['VaR 95% (1D)', '2,68%']],
    prompt: 'Khi chu kỳ thép hồi phục nhưng chi phí khấu hao dự án mới tăng, khoản mục nào trên báo cáo lưu chuyển tiền tệ cần theo dõi trước?',
  },
  VCB: {
    name: 'Vietcombank', sector: 'Ngân hàng',
    metrics: [['Tổng thu nhập HĐ', '68.420 tỷ'], ['ROE', '20,6%'], ['Tỷ lệ nợ xấu', '0,96%'], ['VaR 95% (1D)', '1,62%']],
    prompt: 'Vì sao phân tích ngân hàng ưu tiên theo dõi NIM, CASA và bộ đệm dự phòng rủi ro tín dụng thay vì vòng quay hàng tồn kho?',
  },
}

const PREVIEW_TABS = [
  { id: 'bctc', label: 'BCTC Lab', Icon: FileText },
  { id: 'learn', label: 'Learn Hub', Icon: BookOpen },
  { id: 'ai', label: 'Gia sư AI', Icon: MessageCircle },
]
// A product canvas keeps its own dark material, like a chart or document preview.
const SCENE_THEME = { theme: 'dark', toggleTheme: () => {} }

export default function HomePage({ sessionId, onOpenLearning, onOpenGuidedInvesting, onOpenOnboarding }) {
  const landing = useRef(null)
  const product = useRef(null)
  const [activeTicker, setActiveTicker] = useState('FPT')
  const [activePreview, setActivePreview] = useState('bctc')
  const sample = SHOWCASE_CASES[activeTicker]
  const startLearning = course => onOpenLearning?.(typeof course === 'string' ? { course } : {})
  const openBctc = () => onOpenGuidedInvesting?.({ ticker: activeTicker, tab: 'income' })

  useHomeMotion(landing)
  usePreviewMotion(product, activePreview, activeTicker)

  function handlePreviewKey(event, index) {
    const keys = { ArrowRight: (index + 1) % PREVIEW_TABS.length, ArrowLeft: (index + PREVIEW_TABS.length - 1) % PREVIEW_TABS.length, Home: 0, End: PREVIEW_TABS.length - 1 }
    if (!(event.key in keys)) return
    event.preventDefault()
    const next = PREVIEW_TABS[keys[event.key]].id
    setActivePreview(next)
    document.getElementById(`home-tab-${next}`)?.focus()
  }

  return (
    <div ref={landing} className="ns-landing" aria-label="Northstar Finance Lab">
      <section className="ns-opening" aria-labelledby="home-title">
        <div className="ns-opening__stage">
          <ThemeContext.Provider value={SCENE_THEME}><HomeMarketScene activeTicker={activeTicker} /></ThemeContext.Provider>
        </div>
        <div className="ns-opening__intro">
          <span className="ns-opening__eyebrow" data-home-intro>Northstar Finance Lab · BCTC &amp; Tài chính thực chiến</span>
          <div className="ns-opening__message">
            <h1 id="home-title" data-home-intro>Mở góc nhìn.<br /><span>Hiểu bản chất.</span></h1>
            <p data-home-intro>Học tài chính. Đọc doanh nghiệp. Tự kiểm chứng.</p>
          </div>
          <div className="ns-opening__actions" data-home-intro>
            <button type="button" className="ns-btn ns-opening__action" onClick={startLearning}>{sessionId ? 'Vào không gian học tập' : 'Bắt đầu học miễn phí'}<ArrowRight size={17} aria-hidden="true" /></button>
            <a className="ns-opening__explore" href="#home-product-title">Khám phá Northstar Edu<ArrowRight size={15} aria-hidden="true" /></a>
          </div>
        </div>
        <div className="ns-opening__dock">
          <div className="ns-opening__caption">
            <span>Nhìn sâu hơn, từng lớp kiến thức.</span>
          </div>
          <div className="ns-opening__selection">
            <span id="home-company-label">Ví dụ doanh nghiệp</span>
            <div className="ns-ticker-tabs" role="group" aria-labelledby="home-company-label">
              {Object.keys(SHOWCASE_CASES).map(ticker => (
                <button key={ticker} type="button" aria-pressed={activeTicker === ticker} onClick={() => setActiveTicker(ticker)}>{ticker}</button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="ns-hero" aria-labelledby="home-product-title">
        <div className="ns-hero__copy">
          <h2 id="home-product-title">Hiểu doanh nghiệp.<br />Từ những con số.</h2>
          <p className="ns-hero__lead">Học tài chính bằng tiếng Việt. Đọc báo cáo doanh nghiệp, đặt câu hỏi cùng AI và tự kiểm chứng điều bạn học.</p>
          <div className="ns-hero__actions">
            <button type="button" className="ns-btn ns-btn--primary" onClick={startLearning}>
              {sessionId ? 'Vào không gian học tập' : 'Bắt đầu học miễn phí'}<ArrowRight size={16} aria-hidden="true" />
            </button>
            <a className="ns-btn ns-btn--ghost" href="#home-bctc-preview">Khám phá phòng Lab</a>
          </div>
        </div>

        <ul className="ns-hero__facts" aria-label="Nội dung học tập">
          <li><strong>10</strong><span>khóa học tiếng Việt</span></li>
          <li><strong>42</strong><span>bài giảng để khám phá</span></li>
          <li><strong>VN30</strong><span>doanh nghiệp để đối chiếu</span></li>
          <li><strong>A4</strong><span>lưu lại cách bạn nghĩ</span></li>
        </ul>

        <div ref={product} id="home-bctc-preview" className="ns-product">
          <div className="ns-preview-tabs" role="tablist" aria-label="Khám phá không gian Northstar">
            {PREVIEW_TABS.map((tab, index) => (
              <button key={tab.id} id={`home-tab-${tab.id}`} type="button" role="tab"
                aria-selected={activePreview === tab.id} aria-controls={`home-panel-${tab.id}`}
                tabIndex={activePreview === tab.id ? 0 : -1}
                onKeyDown={event => handlePreviewKey(event, index)} onClick={() => setActivePreview(tab.id)}>
                <tab.Icon size={16} aria-hidden="true" />{tab.label}
              </button>
            ))}
          </div>
          <div className="ns-product__intro">
            <p>Thử một góc nhìn mới.</p>
            <div className="ns-product__companies" role="group" aria-label="Chọn doanh nghiệp cho bản xem thử">
              <span>Ví dụ với</span>
              {Object.keys(SHOWCASE_CASES).map(ticker => <button key={ticker} type="button" aria-pressed={activeTicker === ticker} onClick={() => setActiveTicker(ticker)}>{ticker}</button>)}
            </div>
          </div>
          <HomeProductPreview preview={activePreview} ticker={activeTicker} sample={sample} onOpenLearning={startLearning} onOpenBctc={openBctc} />
          <p className="ns-product__footnote"><Check size={14} aria-hidden="true" /> Từ kiến thức đến bằng chứng. Không phải tín hiệu mua bán.</p>
        </div>
      </section>
      <LandingWorkflowPreview onOpenLearning={startLearning} onOpenBctc={openBctc} />
      <LandingCurriculum onOpenLearning={startLearning} />
      <LandingPricing onStartFree={startLearning} onOpenOnboarding={() => onOpenOnboarding?.()} />
      <HomeQuestions onStartLearning={startLearning} />
      <LandingFooter />
    </div>
  )
}
