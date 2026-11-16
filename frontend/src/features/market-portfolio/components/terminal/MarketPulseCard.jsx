import { formatChange, polar } from '../../utils/terminalFormatters'

export default function MarketPulseCard({ pulse }) {
  const score = Math.max(0, Math.min(100, Number(pulse.fear_greed || 0)))
  return (
    <section className="gt-card">
      <div className="gt-card__head">
        <h2 className="gt-card__title">Market pulse</h2>
        <span className="gt-card__action" aria-hidden="true">{pulse.label || ''}</span>
      </div>
      <div className="gt-pulse">
        <FearGreedGauge score={score} />
        <hr className="gt-pulse__divider" />
        <div className="gt-pulse__breadth">
          {(pulse.breadth || []).map((row) => {
            const total = Math.max(1, Number(row.up || 0) + Number(row.down || 0))
            const pct = (Number(row.up || 0) / total) * 100
            return (
              <div key={row.label} className="gt-pulse__breadth-row">
                <span>{row.label}</span>
                <div className="gt-pulse__breadth-bar">
                  <i style={{ width: `${pct.toFixed(1)}%` }} />
                </div>
                <b><span className="is-pos">{row.up}</span> / <span className="is-neg">{row.down}</span></b>
              </div>
            )
          })}
        </div>
        {((pulse.top_gainers || []).length || (pulse.top_losers || []).length) ? (
          <>
            <hr className="gt-pulse__divider" />
            <div className="gt-pulse__movers">
              <MoversCol title="Top gainers" items={pulse.top_gainers || []} positive />
              <MoversCol title="Top losers" items={pulse.top_losers || []} />
            </div>
          </>
        ) : null}
      </div>
    </section>
  )
}

function MoversCol({ title, items, positive = false }) {
  return (
    <div className="gt-pulse__movers-col">
      <h4>{title}</h4>
      {items.slice(0, 4).map((item) => (
        <div key={`${title}-${item.symbol}`} className="gt-pulse__movers-row">
          <span>{item.symbol}</span>
          <b className={positive ? 'is-pos' : 'is-neg'}>{formatChange(item.change_pct)}</b>
        </div>
      ))}
      {!items.length ? <div className="gt-pulse__movers-row"><span style={{ color: 'var(--ink-subtle)', fontSize: 11 }}>—</span></div> : null}
    </div>
  )
}

function FearGreedGauge({ score }) {
  const W = 180
  const H = 100
  const cx = W / 2
  const cy = H - 8
  const R = 76
  const startA = Math.PI
  const endA = 0
  const valueA = startA - (score / 100) * Math.PI
  const arcStart = polar(cx, cy, R, startA)
  const arcEnd = polar(cx, cy, R, endA)
  const trackPath = `M ${arcStart.x} ${arcStart.y} A ${R} ${R} 0 0 1 ${arcEnd.x} ${arcEnd.y}`
  const needle = polar(cx, cy, R - 4, valueA)
  const fillColor = score < 33 ? 'var(--neg)' : score < 66 ? 'var(--warn)' : 'var(--pos)'
  const label = score < 25 ? 'Extreme fear'
    : score < 45 ? 'Fear'
    : score < 55 ? 'Neutral'
    : score < 75 ? 'Greed'
    : 'Extreme greed'

  return (
    <div className="gt-pulse__gauge">
      <svg viewBox={`0 0 ${W} ${H}`}>
        <path d={trackPath} className="gt-pulse__gauge-track" />
        <path
          d={`M ${arcStart.x} ${arcStart.y} A ${R} ${R} 0 0 1 ${needle.x} ${needle.y}`}
          fill="none"
          stroke={fillColor}
          strokeWidth="10"
          strokeLinecap="round"
        />
        <line x1={cx} y1={cy} x2={needle.x} y2={needle.y} className="gt-pulse__gauge-needle" />
        <circle cx={cx} cy={cy} r="4" fill="var(--ink)" />
      </svg>
      <div className="gt-pulse__gauge-value">{score}<small>/100</small></div>
      <div className="gt-pulse__gauge-label">{label}</div>
    </div>
  )
}

