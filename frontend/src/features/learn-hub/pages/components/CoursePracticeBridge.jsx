import { BarChart3, FlaskConical, LineChart } from 'lucide-react'

import { useFinancialWorkflow } from '../../../../shared/context/FinancialWorkflowContext'
import { getCoursePracticePlan } from '../../content/coursePracticeMap'
import './course-learning-loop.css'

export default function CoursePracticeBridge({ course, activeLesson, compact = false }) {
  const { navigateToBctc, navigateToSimulationLab, navigateToMarket } = useFinancialWorkflow()
  const plan = getCoursePracticePlan(course?.course_id)
  const primaryTicker = plan.tickers[0] || 'FPT'
  const secondaryTicker = plan.tickers[1] || 'HPG'

  return (
    <section
      className={`lh-loop-card ${compact ? 'lh-loop-card--compact' : ''}`}
      aria-label="Cầu nối thực hành sau bài học"
    >
      <div className="lh-loop-card__head">
        <div>
          <span className="lh-loop-card__badge">{plan.badge}</span>
          <h4 className="lh-loop-card__title">{plan.title}</h4>
        </div>
      </div>

      {!compact ? (
        <p className="lh-loop-card__desc">
          {plan.prompt}
          {activeLesson?.title ? ` (Đang học: ${activeLesson.title})` : ''}
        </p>
      ) : null}

      <div className="lh-loop-card__actions">
        <button
          type="button"
          className={`lhc-btn ${plan.primaryLab === 'bctc' ? 'lhc-btn--primary' : 'lhc-btn--outline'}`}
          onClick={() => navigateToBctc(primaryTicker)}
        >
          <BarChart3 size={15} />
          <span>Thực hành BCTC ({primaryTicker})</span>
        </button>

        <button
          type="button"
          className={`lhc-btn ${plan.primaryLab === 'simulation' ? 'lhc-btn--primary' : 'lhc-btn--outline'}`}
          onClick={() => navigateToSimulationLab({ ticker: primaryTicker, period: '1y', interval: '1d', openBacktest: true })}
        >
          <FlaskConical size={15} />
          <span>Mô phỏng Backtest ({primaryTicker})</span>
        </button>

        <button
          type="button"
          className={`lhc-btn ${plan.primaryLab === 'market' ? 'lhc-btn--primary' : 'lhc-btn--outline'}`}
          onClick={() => navigateToMarket(secondaryTicker)}
        >
          <LineChart size={15} />
          <span>Bối cảnh Thị trường ({secondaryTicker})</span>
        </button>
      </div>
    </section>
  )
}
