import { useId, useState } from 'react'
import { ChartNoAxesCombined } from 'lucide-react'
import { periodLabel } from '../utils/statementMapper'
import { formatNumber, periodKey, UNIT_DIVISORS, UNIT_LABELS } from '../utils/workbookSheet'

const MARGINS = { title: 'Biên lợi nhuận', keys: ['gross_margin_pct', 'operating_margin_pct', 'net_margin_pct'], line: true }
const CHARTS = {
  income: [
    { title: 'Doanh thu', keys: ['revenue'] },
    { title: 'Lợi nhuận', keys: ['gross_profit', 'net_income'] },
    MARGINS,
  ],
  balance: [
    { title: 'Tài sản và nguồn vốn', keys: ['total_assets', 'total_liabilities', 'equity'], line: true },
    { title: 'Tài sản ngắn hạn', keys: ['cash', 'receivables', 'inventory'] },
    { title: 'Cân đối ngắn hạn', keys: ['current_assets', 'current_liabilities'] },
  ],
  cash_flow: [
    { title: 'Dòng tiền theo hoạt động', keys: ['operating_cash_flow', 'investing_cash_flow', 'financing_cash_flow'] },
    { title: 'Dòng tiền tự do', keys: ['operating_cash_flow', 'free_cash_flow'], line: true },
    { title: 'Chuyển đổi lợi nhuận thành tiền', keys: ['cash_conversion_pct'], line: true },
  ],
  ratios: [
    MARGINS,
    { title: 'Khả năng sinh lời', keys: ['roe_pct', 'roa_pct'], line: true },
    { title: 'Khả năng thanh toán', keys: ['current_ratio', 'quick_ratio'], line: true },
  ],
}

const tickFormat = new Intl.NumberFormat('vi-VN', { maximumSignificantDigits: 3 })
const compactTick = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 })

function axisFor(values) {
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  if (low === high) return [0, 1]
  const target = (high - low) / 3
  const base = 10 ** Math.floor(Math.log10(target))
  const step = ([1, 2, 2.5, 5, 10].find(factor => factor * base >= target) || 10) * base
  const first = Math.floor(low / step)
  const last = Math.ceil(high / step)
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step)
}

function TrendCard({ config, rows, periods, selected, onSelect, unit, marked }) {
  const id = useId()
  const series = config.keys.map(key => rows.get(key))
  const metricUnit = series[0].metricUnit
  const divisor = metricUnit === 'VND' ? UNIT_DIVISORS[unit] : 1
  const numbers = series.flatMap(row => periods.map(p => row.values.get(p))).filter(Number.isFinite)
  const ticks = axisFor(numbers.map(value => value / divisor))
  const min = ticks[0], max = ticks.at(-1)
  const left = 44, right = 338, top = 10, bottom = 108
  const y = value => bottom - (value - min) / (max - min) * (bottom - top)
  const step = (right - left) / periods.length
  const center = index => left + (index + 0.5) * step
  const barWidth = Math.min(24, step * 0.76 / series.length)
  const selectedIndex = periods.indexOf(selected)

  return <figure className="bcl-trend-card" aria-labelledby={id}>
    <figcaption><h3 id={id}>{config.title}</h3><span>{metricUnit === 'VND' ? UNIT_LABELS[unit] : metricUnit === 'x' ? 'Lần' : '%'}</span></figcaption>
    {numbers.length ? <>
      <svg className="bcl-plot" viewBox="0 0 344 132" role="img" aria-label={config.title + ' theo kỳ báo cáo'}>
        <rect className="bcl-period-band" x={left + selectedIndex * step} y={top} width={step} height={bottom - top} rx="2" />
        {ticks.map(tick => <g key={tick}>
          <line className={tick === 0 ? 'bcl-zero-line' : 'bcl-gridline'} x1={left} x2={right} y1={y(tick)} y2={y(tick)} />
          <text x={left - 5} y={y(tick) + 3} textAnchor="end">{(Math.abs(tick) >= 1e5 ? compactTick : tickFormat).format(tick)}</text>
        </g>)}
        {series.map((row, seriesIndex) => {
          let path = '', connected = false
          const points = periods.map((p, index) => {
            const value = row.values.get(p)
            if (!Number.isFinite(value)) { connected = false; return null }
            const px = center(index), py = y(value / divisor)
            path += (connected ? ' L' : ' M') + px + ',' + py
            connected = true
            if (config.line) return <circle key={p} cx={px} cy={py} r={p === selected ? 3.4 : 1.9} />
            const barX = px + (seriesIndex - series.length / 2) * barWidth
            return value === 0
              ? <line key={p} x1={barX} x2={barX + barWidth - 1} y1={py} y2={py} stroke="currentColor" strokeWidth="2" />
              : <rect key={p} x={barX} y={Math.min(y(0), py)} width={barWidth - 1} height={Math.abs(y(0) - py)} rx="1" />
          })
          return <g key={row.key} className={'bcl-series bcl-series-' + seriesIndex}>
            {config.line && <path d={path} fill="none" stroke="currentColor" strokeWidth="2" />}
            {points}
          </g>
        })}
        {periods.map((p, i) => <g key={p}>
          {(i === 0 || i === periods.length - 1 || i === Math.floor((periods.length - 1) / 2)) &&
            <text x={Math.min(right - 17, Math.max(left + 12, center(i)))} y="126" textAnchor="middle">{periodLabel(p)}{marked.has(p) ? '*' : ''}</text>}
          <rect x={left + i * step} y={top} width={step} height={bottom - top} fill="transparent"
            onPointerEnter={e => { if (e.pointerType === 'mouse') onSelect(p) }} onClick={() => onSelect(p)} />
        </g>)}
      </svg>
      <dl className="bcl-trend-legend">{series.map((row, i) => <div key={row.key}>
        <dt><i className={'bcl-series-' + i} />{row.label}</dt><dd>{formatNumber(row.values.get(selected), unit, metricUnit)}</dd>
      </div>)}</dl>
    </> : <p className="bcl-chart-empty">Chưa có số liệu cho các kỳ đang xem.</p>}
  </figure>
}

export default function WorkbookTrends({ sheet, tab, unit, coverage, projectedPeriod }) {
  const [active, setActive] = useState('')
  const periods = [...sheet.periods].reverse()
  const selected = periods.includes(active) ? active : sheet.periods[0]
  const rows = new Map(sheet.rows.map(row => [row.key, row]))
  const marked = new Map()
  for (const period of periods) {
    const details = []
    if (coverage[period]?.length) details.push('chỉ gồm ' + coverage[period].map(q => 'Q' + q).join(', '))
    if (projectedPeriod && periodKey(projectedPeriod) === periodKey(period)) details.push('dự phóng')
    if (details.length) marked.set(period, periodLabel(period) + ' (' + details.join(' · ') + ')')
  }
  return <section className="bcl-trends" aria-labelledby="bcl-trend-title">
    <header className="bcl-trend-head">
      <div className="bcl-section-title"><ChartNoAxesCombined size={18} /><h2 id="bcl-trend-title">Xu hướng tài chính</h2></div>
      <label>Kỳ đối chiếu <select aria-label="Kỳ đối chiếu biểu đồ" value={selected} onChange={e => setActive(e.target.value)}>
        {sheet.periods.map(p => <option key={p} value={p}>{marked.get(p) || periodLabel(p)}</option>)}
      </select></label>
    </header>
    <div className="bcl-trend-grid">{(CHARTS[tab] || CHARTS.income).map(config => <TrendCard key={config.title}
      config={config} rows={rows} periods={periods} selected={selected} onSelect={setActive} unit={unit} marked={marked} />)}</div>
    {marked.size > 0 && <p className="bcl-trend-note">* {Array.from(marked.values()).join(' · ')}</p>}
  </section>
}
