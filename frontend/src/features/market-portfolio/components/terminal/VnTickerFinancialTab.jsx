export function VnTickerFinancialOverview({ finPoints, perfPoints, loadingCockpit }) {
  const perfTitle = 'Tỷ suất lợi nhuận ròng (%)'
  const unitLabel = 'nghìn tỷ VNĐ'

  return (
    <div className="gt-financials-section">
      <div className="gt-section-head">
        <h3>Tình hình tài chính</h3>
      </div>

      {finPoints.length > 0 ? (
        <div className="gt-financial-grid">
          <div className="gt-financial-card">
            <h4>{perfTitle}</h4>
            <div className="gt-fin-chart-perf">
              {perfPoints.map((item) => (
                <div key={item.year} className="gt-fin-perf-col">
                  <div className="gt-fin-perf-bar-wrap">
                    <div
                      className={`gt-fin-perf-bar ${item.val >= 0 ? 'is-pos' : 'is-neg'}`}
                      style={{ height: `${Math.min(100, Math.abs(item.val) * 2)}px` }}
                    />
                  </div>
                  <span className="gt-fin-perf-val">{item.val >= 0 ? '+' : ''}{item.val}%</span>
                  <span className="gt-fin-perf-year">{item.year}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="gt-financial-card">
            <h4>Doanh thu & Lợi nhuận ({unitLabel})</h4>
            <div className="gt-fin-chart-revenue">
              {finPoints.map((item) => (
                <div key={item.year} className="gt-fin-rev-group">
                  <div className="gt-fin-rev-bars">
                    <div
                      className="gt-fin-rev-bar rev"
                      style={{ height: `${Math.max(0, Math.min(100, (Number.isFinite(item.rev) ? item.rev : 0) * 1.5))}px` }}
                      title={`Doanh thu: ${Number.isFinite(item.rev) ? item.rev.toFixed(2) : '-'}`}
                    />
                    <div
                      className="gt-fin-rev-bar prof"
                      style={{ height: `${Math.max(0, Math.min(100, (Number.isFinite(item.prof) ? item.prof : 0) * 10))}px` }}
                      title={`Lợi nhuận: ${Number.isFinite(item.prof) ? item.prof.toFixed(2) : '-'}`}
                    />
                  </div>
                  <span className="gt-fin-perf-year">{item.year}</span>
                </div>
              ))}
            </div>
            <div className="gt-fin-legend">
              <span className="legend-rev">■ Doanh thu</span>
              <span className="legend-prof">■ Lợi nhuận</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="gt-detail-card" style={{ color: 'var(--ink-muted)', textAlign: 'center', padding: '16px' }}>
          {loadingCockpit ? 'Đang tải dữ liệu tài chính…' : 'Chưa có dữ liệu báo cáo tài chính cho mã này.'}
        </div>
      )}
    </div>
  )
}

export function VnTickerFinancialStatementTab({ cockpit, loadingCockpit }) {
  return (
    <div className="gt-ticker-financials-tab">
      <div className="gt-detail-card">
        <h3>Báo cáo kết quả kinh doanh</h3>
        {loadingCockpit ? (
          <div style={{ color: 'var(--ink-muted)', padding: '16px 0', textAlign: 'center' }}>Đang tải báo cáo tài chính...</div>
        ) : !cockpit?.statement_tables?.income?.rows?.length ? (
          <div style={{ color: 'var(--ink-muted)', padding: '16px 0', textAlign: 'center' }}>Không có báo cáo tài chính nào cho mã này.</div>
        ) : (
          <div style={{ overflowX: 'auto', margin: '0 -8px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '550px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line-strong)' }}>
                  <th style={{ padding: '8px', fontSize: '11px', color: 'var(--ink-subtle)', fontWeight: '600', textAlign: 'left' }}>Chỉ tiêu</th>
                  {cockpit.statement_tables.income.rows[0].values.map((v, idx) => (
                    <th key={idx} style={{ padding: '8px', fontSize: '11px', color: 'var(--ink-subtle)', fontWeight: '600', textAlign: 'right' }}>
                      {v.period}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cockpit.statement_tables.income.rows.map((row, idx) => {
                  const isBold = ['revenue', 'gross_profit', 'operating_profit', 'ebit', 'net_profit'].includes(row.line_item_key)
                  return (
                    <tr key={idx} style={{ borderBottom: '1px solid var(--line-subtle)' }}>
                      <td style={{ padding: '8px', fontSize: '13px', color: isBold ? 'var(--ink)' : 'var(--ink-muted)', fontWeight: isBold ? '700' : '400', textAlign: 'left' }}>
                        {row.line_item_name}
                      </td>
                      {row.values.map((v, vIdx) => {
                        const rawVal = v?.value
                        const numericVal = rawVal === null || rawVal === undefined || rawVal === '' ? NaN : Number(rawVal)
                        const hasNumeric = Number.isFinite(numericVal)
                        const isPercent = row.line_item_key.includes('margin')
                        const formattedVal = hasNumeric
                          ? (isPercent
                              ? `${(numericVal * 100).toFixed(1)}%`
                              : (numericVal / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 0 }))
                          : '-'
                        return (
                          <td key={vIdx} style={{ padding: '8px', fontSize: '13px', color: 'var(--ink)', textAlign: 'right' }} className="num">
                            {formattedVal}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

