import { useState } from 'react'
import { Table2, ChartColumn } from 'lucide-react'
import { billions, formatNumber } from './model'

function Plot({ rows, selectedYear, width, className }) {
  const values = rows.flatMap(row => [row.profit, row.cash]).filter(value => value !== null).map(value => value / 1e9)
  const high = Math.max(1, ...values, 0), low = Math.min(0, ...values)
  const step = Math.max(1, Math.ceil((high - low) / 4 / 1000) * 1000)
  const ceiling = Math.ceil(high / step) * step, floor = Math.floor(low / step) * step
  const height = 246, top = 28, bottom = 211, left = width < 500 ? 52 : 57, right = 10
  const y = value => bottom - (value / 1e9 - floor) / (ceiling - floor || 1) * (bottom - top)
  const spacing = (width - left - right) / rows.length
  const bar = width < 500 ? 19 : 27, gap = width < 500 ? 5 : 8, zero = y(0)
  const ticks = Array.from({ length: Math.round((ceiling - floor) / step) + 1 }, (_, index) => floor + step * index)
  return <svg className={className} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Lợi nhuận sau thuế và dòng tiền kinh doanh qua các năm. Có thể chuyển sang bảng số liệu.">
    {ticks.map(tick => <g key={tick}><line x1={left} x2={width - right} y1={y(tick * 1e9)} y2={y(tick * 1e9)} className={tick === 0 ? 'eq-chart-zero' : 'eq-chart-grid'} /><text x={left - 10} y={y(tick * 1e9) + 4} textAnchor="end" className="eq-axis">{formatNumber(tick)}</text></g>)}
    {rows.map((row, index) => {
      const x = left + spacing * index + spacing / 2
      const selected = selectedYear === row.year
      return <g key={row.year}>
        {[['profit', -bar - gap / 2], ['cash', gap / 2]].map(([key, offset]) => row[key] !== null && <rect key={key} x={x + offset} y={Math.min(zero, y(row[key]))} width={bar} height={Math.max(row[key] === 0 ? 0 : 1, Math.abs(y(row[key]) - zero))} rx={2} className={`eq-bar-${key}`} opacity={selected ? 1 : .55}><title>{row.year} · {key === 'profit' ? 'Lợi nhuận sau thuế' : 'Dòng tiền kinh doanh'}: {billions(row[key])} tỷ đồng</title></rect>)}
        <text x={x} y={height - 9} textAnchor="middle" className={`eq-axis ${selected ? 'eq-axis-selected' : ''}`}>{row.year}</text>
        {selected && <line x1={x - 17} x2={x + 17} y1={height - 2} y2={height - 2} className="eq-chart-selection" />}
      </g>
    })}
  </svg>
}

export default function CashProfitChart({ rows, selectedYear, onSelectYear }) {
  const [table, setTable] = useState(false)
  const hasValues = rows.some(row => row.profit !== null || row.cash !== null)
  return <section className="eq-chart-section" aria-label="So sánh qua các năm">
    <div className="eq-chart-heading"><span>So sánh qua các năm <small>Đơn vị: tỷ đồng</small></span><button type="button" className="eq-text-button" onClick={() => setTable(!table)}>{table ? <ChartColumn size={15} /> : <Table2 size={15} />}{table ? 'Xem biểu đồ' : 'Xem bảng số liệu'}</button></div>
    {table ? <div className="eq-table-scroll"><table className="eq-chart-table"><caption className="eq-sr-only">Lợi nhuận và dòng tiền theo năm, đơn vị tỷ đồng</caption><thead><tr><th>Năm</th><th>Lợi nhuận sau thuế</th><th>Dòng tiền kinh doanh</th></tr></thead><tbody>{rows.map(row => <tr key={row.year} className={selectedYear === row.year ? 'is-selected' : ''}><th><button onClick={() => onSelectYear(row.year)} type="button" aria-pressed={selectedYear === row.year}>{row.year}</button></th><td>{billions(row.profit)}</td><td>{billions(row.cash)}</td></tr>)}</tbody></table></div> : hasValues ? <><Plot rows={rows} selectedYear={selectedYear} width={760} className="eq-chart eq-chart-desktop" /><Plot rows={rows} selectedYear={selectedYear} width={360} className="eq-chart eq-chart-mobile" /></> : <p className="eq-chart-empty">Chưa có số liệu để vẽ biểu đồ. Bạn có thể thử cập nhật lại dữ liệu.</p>}
    <div className="eq-chart-legend"><span><i className="eq-profit-dot" />Lợi nhuận sau thuế</span><span><i className="eq-cash-dot" />Dòng tiền kinh doanh</span></div>
  </section>
}
