import { useEffect, useState } from 'react'
import { BarChart2, Bell, BookOpen, Code2, Compass, Crosshair, FileText, Layers, LineChart, List, Plus, Search, Sparkles } from 'lucide-react'
import AuthCandleChart from './AuthCandleChart'
import { LAB_SCENARIOS, QUICK_PROMPTS } from './authPreviewData'
import './auth-preview.css'
import './auth-preview-motion.css'

const SCENARIO_TICKS = 75 // ~6s per ticker scenario at 80ms tick

export default function AuthLabPreview() {
  const reduced = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const [tick, setTick] = useState(0)
  const [barReadout, setBarReadout] = useState(null)

  useEffect(() => {
    if (reduced) return undefined
    const timer = window.setInterval(() => setTick((prev) => prev + 1), 80)
    return () => window.clearInterval(timer)
  }, [reduced])

  const scenarioIndex = Math.floor(tick / SCENARIO_TICKS) % LAB_SCENARIOS.length
  const localTick = tick % SCENARIO_TICKS
  const scenario = LAB_SCENARIOS[scenarioIndex]
  const fullPrompt = `Thử: ${scenario.prompt}`
  const typedCount = reduced ? fullPrompt.length : Math.min(fullPrompt.length, 5 + localTick * 2)

  const fallbackBar = scenario.bars[115]
  const active = barReadout || {
    ...fallbackBar,
    diff: fallbackBar.close - scenario.bars[0].open,
    pct: ((fallbackBar.close - scenario.bars[0].open) / scenario.bars[0].open) * 100,
  }
  const isUp = active.diff >= 0

  return (
    <div className="auth-lab-window" aria-hidden="true">
      <div className="auth-lab-window__bar">
        <div className="auth-lab-window__brand">
          <span className="auth-lab-window__mark" />
          <span>/ Northstar Lab</span>
          <span className="auth-lab-window__pill">
            <Sparkles size={10} />
            Gia sư AI
          </span>
        </div>
        <div className="auth-lab-window__meta">
          <span>VN30 · BCTC</span>
          <span className="auth-lab-window__avatar">NS</span>
        </div>
      </div>

      <div className="auth-lab-window__body">
        <div className="auth-lab-ai">
          <div className="auth-lab-ai__head">
            <span className="auth-lab-ai__star" />
            <strong>Hôm nay bạn phân tích gì?</strong>
          </div>

          <div className="auth-lab-ai__prompt">
            <span>
              {fullPrompt.slice(0, typedCount)}
              <i className="auth-lab-ai__caret" />
            </span>
            <div className="auth-lab-ai__prompt-row">
              <span className="auth-lab-ai__icon-btn"><Plus size={10} /></span>
              <span className="auth-lab-ai__icon-btn"><Compass size={10} /></span>
              <span className="auth-lab-ai__tag">Socratic AI</span>
            </div>
          </div>

          <div className="auth-lab-ai__chips">
            {QUICK_PROMPTS.map((label) => (
              <span key={label} className={label === scenario.activeChip ? 'is-active' : undefined}>
                {label}
              </span>
            ))}
          </div>

          <p className="auth-lab-ai__note">Số liệu minh họa · Kiểm chứng BCTC</p>
        </div>

        <div className="auth-lab-chart">
          <div className="auth-lab-chart__tools">
            <span><Search size={10} /> {scenario.ticker}</span>
            <span>{scenario.timeframe}</span>
            <span>Chỉ số</span>
            <span>DuPont</span>
            <span>3 Báo cáo</span>
          </div>

          <div className="auth-lab-chart__ohlc">
            <strong>{scenario.ticker} · {scenario.exchange} · {scenario.timeframe}</strong>
            <span className={isUp ? 'is-up' : 'is-dn'}>
              O {active.open.toFixed(2)} H {active.high.toFixed(2)} L {active.low.toFixed(2)} C {active.close.toFixed(2)}{' '}
              ({isUp ? '+' : ''}{active.pct.toFixed(2)}%)
            </span>
          </div>

          <div className="auth-lab-chart__canvas-row">
            <div className="auth-lab-chart__rail">
              <Crosshair size={10} />
              <LineChart size={10} />
              <BarChart2 size={10} />
              <Layers size={10} />
              <FileText size={10} />
            </div>

            <div className="auth-lab-chart__stage">
              <span className="auth-lab-chart__watermark">{scenario.ticker} · {scenario.timeframe}</span>
              <AuthCandleChart scenario={scenario} reducedMotion={reduced} onBarReadout={setBarReadout} />
            </div>

            <div className="auth-lab-chart__right-rail">
              <List size={10} />
              <Bell size={10} />
              <Code2 size={10} />
              <BookOpen size={10} />
            </div>
          </div>

          <div className="auth-lab-chart__footer">
            <span>1T · 3T · 6T · 1N · Tất cả</span>
            <span>HOSE · GMT+7</span>
          </div>
        </div>
      </div>
    </div>
  )
}
