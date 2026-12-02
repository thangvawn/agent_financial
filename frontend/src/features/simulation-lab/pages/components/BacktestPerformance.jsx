import { useMemo } from 'react'
import TearsheetEquityChart from './TearsheetEquityChart'
import { backtestReport, number, pct, periodDate, vnd } from '../../utils/backtestReport'
import '../styles/backtest-performance.css'

export default function BacktestPerformance({ result, capital, chartOnly = false }) {
  const report = useMemo(() => backtestReport(result, capital), [result, capital])
  const m = result.metrics,
    r = report,
    dd = r.dd
  const tpText =
    !r.policyKnown || r.unknownExits
      ? 'Thiếu lịch sử nguyên nhân thoát'
      : r.closed
        ? r.targetHits + '/' + r.closed + ' lệnh đóng có tín hiệu TP'
        : 'Chưa có lệnh đóng'
  const cards = [
    [
      'Lợi nhuận ròng',
      pct(m.totalReturnPct, true),
      vnd(r.net),
      m.totalReturnPct > 0 ? 'positive' : m.totalReturnPct < 0 ? 'negative' : '',
    ],
    [
      'Sụt giảm tối đa (MDD)',
      pct(-dd.worst),
      dd.trough ? 'Đáy ' + periodDate(dd.trough) : 'Vốn chưa giảm từ đỉnh',
      dd.worst > 0 ? 'negative' : '',
    ],
    ['Sharpe ratio', number(m.sharpeRatio), 'Lãi suất phi rủi ro ' + pct(m.riskFreeRate * 100) + '/năm', ''],
    ['Chốt lời (Take profit)', r.target, tpText, ''],
  ]
  const distribution = [
    ['win', r.wins, 'thắng'],
    ['loss', r.losses, 'thua'],
    ['flat', r.flat, 'hòa'],
  ]
  return (
    <section className="backtest-performance" aria-label="Hiệu suất chiến lược">
      {!chartOnly && (
        <dl className="perf-headlines">
          {cards.map(([label, value, note, tone]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className={tone}>{value}</dd>
              <small>{note}</small>
            </div>
          ))}
        </dl>
      )}
      <div className={'perf-layout' + (chartOnly ? ' chart-only' : '')}>
        <div className="perf-chart-column">
          <TearsheetEquityChart equityCurve={r.curve} drawdown={dd} capital={r.capital} />
          {dd.worst > 0 && (
            <div className="drawdown-episode">
              <strong>Giai đoạn MDD</strong>
              <span>Đỉnh {periodDate(dd.from)}</span>
              <span>Đáy {periodDate(dd.trough)}</span>
              <span>{dd.recovered ? 'Phục hồi ' + periodDate(dd.recovered) : 'Chưa phục hồi cuối kỳ'}</span>
            </div>
          )}
        </div>
        {!chartOnly && (
          <aside className="perf-trade-stats">
            <h4>Kết quả giao dịch</h4>
            <div className="perf-hit-rate">
              <strong>{r.closed ? pct((r.wins / r.closed) * 100) : '—'}</strong>
              <small>tỷ lệ thắng · {r.closed} lệnh đóng</small>
            </div>
            {r.closed > 0 && (
              <>
                <div className="outcome-bar" aria-hidden="true">
                  {distribution
                    .filter(([, n]) => n > 0)
                    .map(([id, n]) => (
                      <i className={'outcome-' + id} key={id} style={{ flex: n }} />
                    ))}
                </div>
                <div className="outcome-legend">
                  {distribution.map(([id, n, label]) => (
                    <span key={id}>
                      {n} {label}
                    </span>
                  ))}
                </div>
              </>
            )}
            <dl>
              {[
                ['Profit factor', r.factor],
                ['Lãi/lỗ mỗi lệnh', vnd(r.expectancy)],
                ['Tổng phí và thuế', vnd(r.fees)],
                ['CAGR', pct(m.cagr, true)],
                ['Sortino ratio', number(m.sortinoRatio)],
                ['Nắm giữ trung bình', r.closed ? number(m.avgHoldingDays) + ' ngày' : '—'],
                ['Mua & giữ trước phí', pct(r.hold, true)],
                ['Vốn cuối kỳ', vnd(m.finalEquity)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </aside>
        )}
      </div>
    </section>
  )
}
