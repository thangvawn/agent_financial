import { useMemo } from 'react'
import { computeOHLC, formatChange, formatPrice, formatSigned } from '../../utils/terminalFormatters'

export default function InstrumentHero({ quote, history, symbol }) {
  const ohlc = useMemo(() => computeOHLC(history), [history])
  if (!quote && !history) {
    return (
      <section className="gt-card">
        <HeroSkeleton />
      </section>
    )
  }

  const todayPct = quote?.change_pct
  const todayAbs = quote?.change
  const periodPct = ohlc.changePct
  const hasToday = todayPct !== null && todayPct !== undefined
  const showPct = hasToday ? Number(todayPct) : Number(periodPct ?? 0)
  const showAbs = hasToday ? Number(todayAbs ?? 0) : Number(ohlc.changeAbs ?? 0)
  const positive = showPct >= 0
  const price = quote?.price ?? ohlc.last ?? 0
  const periodLabel = (history?.period || '').toUpperCase()

  return (
    <section className="gt-card">
      <div className="gt-card__head">
        <h2 className="gt-card__title">Quote · {hasToday ? 'Today' : periodLabel || 'Live'}</h2>
        <span className="gt-card__action" aria-hidden="true">{quote?.source || history?.source || '—'}</span>
      </div>
      <div className="gt-hero">
        <div className="gt-hero__top">
          <div className="gt-hero__symbol">
            <div className="gt-hero__sym-row">
              <strong>{symbol}</strong>
              <span>{quote?.name || history?.name || ''}</span>
            </div>
            <span className="gt-hero__focus">{quote?.focus || history?.focus || 'Real-time market quote'}</span>
          </div>
          <div className="gt-hero__price">
            <span className="gt-hero__price-main">{formatPrice(price)}</span>
            <span className={`gt-hero__chg-pill ${positive ? 'is-pos' : 'is-neg'}`}>
              <span>{formatChange(showPct)}</span>
              {showAbs ? <span className="gt-hero__chg-pill-abs">{formatSigned(showAbs)}</span> : null}
            </span>
            {hasToday && periodLabel && periodPct != null && Math.abs(periodPct) > 0.5 ? (
              <span className={`gt-hero__period-chg ${periodPct >= 0 ? 'is-pos' : 'is-neg'}`}>
                {periodLabel} {formatChange(periodPct)}
              </span>
            ) : null}
          </div>
        </div>
        {ohlc.hasData ? (
          <dl className="gt-hero__ohlc">
            <div><dt>Open</dt><dd>{formatPrice(ohlc.open)}</dd></div>
            <div><dt>High</dt><dd>{formatPrice(ohlc.high)}</dd></div>
            <div><dt>Low</dt><dd>{formatPrice(ohlc.low)}</dd></div>
            <div><dt>Last</dt><dd>{formatPrice(ohlc.last)}</dd></div>
          </dl>
        ) : null}
      </div>
    </section>
  )
}

function HeroSkeleton() {
  return (
    <div className="gt-card__skel">
      <div className="gt-skel gt-skel--title" />
      <div className="gt-skel gt-skel--price" />
      <div className="gt-skel gt-skel--bar" />
    </div>
  )
}

