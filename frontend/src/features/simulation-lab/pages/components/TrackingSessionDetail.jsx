import { useState } from 'react'
import TearsheetEquityChart from './TearsheetEquityChart'
import { money, percent } from '../../services/strategyWorkspaceApi'
import { formatTrackingTime, TRACKING_EVENTS, TRACKING_STATES } from '../../utils/trackingFormatters'

function pnlTone(value) {
  const num = Number(value)
  if (!Number.isFinite(num) || num === 0) return ''
  return num > 0 ? 'profit-text' : 'loss-text'
}

export default function TrackingSessionDetail({ item, busy, act, onBacktest }) {
  const [stopping, setStopping] = useState(false)
  const pos = item.position
  const stateMeta = TRACKING_STATES[item.status] || { label: item.status, badge: item.status, tone: 'is-ended' }
  const curve = item.curve.map((p) => ({ ...p, benchmark: (item.capital * p.price) / item.curve[0].price }))

  const kpis = [
    ['Tổng tài sản', `${money(item.equity)} ₫`, ''],
    ['Tiền mặt', `${money(item.cash)} ₫`, ''],
    ['Vị thế', `${money(pos?.shares)} cp`, ''],
    ['Lãi/lỗ đã chốt', `${money(item.realized)} ₫`, pnlTone(item.realized)],
    ['Lãi/lỗ đang mở', `${money(item.unrealized)} ₫`, pnlTone(item.unrealized)],
    ['Sụt giảm tối đa', percent(item.drawdown), Number(item.drawdown) < 0 ? 'loss-text' : ''],
  ]

  const metaChips = [
    ['Nến chốt', item.last_closed],
    ['Giá định giá', `${money(item.mark_price)} ₫ (${item.mark_time})`],
    ['Lệnh chờ', item.pending ? `${item.pending.side === 'buy' ? 'Mua' : 'Bán'} · ${item.pending.rule}` : 'Không có'],
    ['Trượt giá', `${item.slippage_bps} bp / chiều`],
    ['Vốn ban đầu', `${money(item.capital)} ₫`],
  ]

  return (
    <article className="tracking-detail">
      <header className="tracking-detail-head">
        <div>
          <div className="tracking-title-row">
            <h3>{item.name} · v{item.version}</h3>
            <span className={`tracking-status-pill ${stateMeta.tone}`}>{stateMeta.badge}</span>
          </div>
          <p className="tracking-subline">
            {item.ticker} · 1D · Bắt đầu {formatTrackingTime(item.created_at)} · Cập nhật {formatTrackingTime(item.updated_at)}
          </p>
        </div>
        <button type="button" className="pt-btn-ghost" disabled={busy} onClick={onBacktest}>Backtest gốc</button>
      </header>

      <dl className="tracking-metrics tracking-kpi-grid">
        {kpis.map(([label, val, tone]) => (
          <div key={label} className="tracking-kpi-card"><dt>{label}</dt><dd className={tone}>{val}</dd></div>
        ))}
      </dl>

      <div className="tracking-meta-chips">
        {metaChips.map(([label, val]) => <span key={label} className="tracking-chip"><small>{label}</small><b>{val}</b></span>)}
      </div>

      {item.issue && <p className="tracking-issue" role="status">Chờ dữ liệu · {item.issue}</p>}
      {curve.length > 1 && <TearsheetEquityChart equityCurve={curve} />}

      {['running', 'paused'].includes(item.status) && (
        <div className="strategy-actions">
          <button type="button" className="pt-btn-ghost" disabled={busy} onClick={() => act(item.status === 'paused' ? 'resume' : 'pause')}>
            {item.status === 'paused' ? 'Tiếp tục' : 'Tạm dừng'}
          </button>
          <button type="button" className="pt-btn-ghost" disabled={busy} onClick={() => setStopping((v) => !v)}>Kết thúc phiên</button>
          {stopping && (
            <>
              <button type="button" className="pt-btn-primary" disabled={busy} onClick={() => act('finish')}>
                {pos ? 'Chốt theo nến cuối đã xử lý' : 'Xác nhận kết thúc'}
              </button>
              {pos && (
                <button type="button" className="pt-btn-ghost" disabled={busy} onClick={() => act('liquidate')}>
                  Bán ở phiên hợp lệ kế tiếp
                </button>
              )}
            </>
          )}
        </div>
      )}

      <h4>Tín hiệu và lệnh giấy</h4>
      {item.events.length === 0 ? (
        <p>{item.status === 'running' ? 'Đang chờ tín hiệu sau khi kích hoạt.' : 'Chưa có giao dịch.'}</p>
      ) : (
        <ol className="tracking-events">
          {item.events.slice().reverse().map((e, i) => (
            <li key={i}>
              <b>{TRACKING_EVENTS[e.type] || e.type} {e.side ? (e.side === 'buy' ? 'mua' : 'bán') : ''}</b>
              <span>
                {e.time.length > 10 ? formatTrackingTime(e.time) : e.time}
                {e.shares ? ` · ${money(e.shares)} cp` : ''}
                {e.price ? ` · ${money(e.price)} ₫` : ''}
                {e.rawPrice ? ` · giá gốc ${money(e.rawPrice)} ₫` : ''}
                {e.fee != null ? ` · phí ${money(e.fee)} ₫` : ''}
              </span>
              {e.recordedAt && <small>Ghi nhận {formatTrackingTime(e.recordedAt)}</small>}
              {e.rule && <small>{e.rule}{e.signalTime && e.signalTime !== e.time ? ` · tín hiệu ${e.signalTime}` : ''}</small>}
            </li>
          ))}
        </ol>
      )}
    </article>
  )
}
