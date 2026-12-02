import { useCallback, useEffect, useState } from 'react'
import TearsheetEquityChart from './TearsheetEquityChart'
import { workspaceRequest, money, percent } from '../../services/strategyWorkspaceApi'

const states = { running: 'Đang chạy', paused: 'Tạm dừng', closing: 'Chờ bán vị thế', ended: 'Đã kết thúc' }
const events = {
  signal: 'Tín hiệu',
  fill: 'Khớp lệnh',
  rejected: 'Không đủ vốn mua một lô',
  cancelled: 'Hủy lệnh',
  pause: 'Tạm dừng',
  resume: 'Tiếp tục',
  finish: 'Kết thúc theo định giá',
  liquidate: 'Yêu cầu kết thúc và bán',
}
const dateTime = (value) => new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })

function SessionDetail({ item, busy, act, onBacktest }) {
  const [stopping, setStopping] = useState(false)
  const pos = item.position
  const curve = item.curve.map((p) => ({ ...p, benchmark: (item.capital * p.price) / item.curve[0].price }))
  return (
    <article className="tracking-detail">
      <header>
        <div>
          <h3>
            {item.name} · v{item.version}
          </h3>
          <p>
            {item.ticker} · 1D · {states[item.status]} · Bắt đầu {dateTime(item.created_at)}
          </p>
        </div>
        <button className="pt-btn-ghost" disabled={busy} onClick={onBacktest}>
          Backtest gốc
        </button>
      </header>
      <dl className="tracking-metrics">
        {[
          ['Tổng tài sản', money(item.equity) + ' ₫'],
          ['Tiền mặt', money(item.cash) + ' ₫'],
          ['Vị thế', money(pos?.shares) + ' cp'],
          ['Lãi/lỗ đã chốt', money(item.realized) + ' ₫'],
          ['Lãi/lỗ đang mở', money(item.unrealized) + ' ₫'],
          ['Sụt giảm tối đa', percent(item.drawdown)],
        ].map(([label, v]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p>
        Nến đã chốt {item.last_closed} · Giá định giá {money(item.mark_price)} ₫ ({item.mark_time}) ·{' '}
        {item.pending
          ? 'Chờ ' + (item.pending.side === 'buy' ? 'mua' : 'bán') + ' · ' + item.pending.rule
          : 'Chưa có lệnh chờ'}{' '}
        · Cập nhật {dateTime(item.updated_at)}
      </p>
      <p>Trượt giá {item.slippage_bps} bp mỗi chiều · Vốn ban đầu {money(item.capital)} ₫</p>
      {item.issue && <p role="status">Chờ dữ liệu · {item.issue}</p>}
      {curve.length > 1 && <TearsheetEquityChart equityCurve={curve} />}
      {['running', 'paused'].includes(item.status) && (
        <div className="strategy-actions">
          <button
            className="pt-btn-ghost"
            disabled={busy}
            onClick={() => act(item.status === 'paused' ? 'resume' : 'pause')}
          >
            {item.status === 'paused' ? 'Tiếp tục' : 'Tạm dừng'}
          </button>
          <button className="pt-btn-ghost" disabled={busy} onClick={() => setStopping((v) => !v)}>
            Kết thúc phiên
          </button>
          {stopping && (
            <>
              <button className="pt-btn-primary" disabled={busy} onClick={() => act('finish')}>
                {pos ? 'Chốt theo nến cuối đã xử lý' : 'Xác nhận kết thúc'}
              </button>
              {pos && (
                <button className="pt-btn-ghost" disabled={busy} onClick={() => act('liquidate')}>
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
          {item.events
            .slice()
            .reverse()
            .map((e, i) => (
              <li key={i}>
                <b>
                  {events[e.type] || e.type} {e.side ? (e.side === 'buy' ? 'mua' : 'bán') : ''}
                </b>
                <span>
                  {e.time.length > 10 ? dateTime(e.time) : e.time}
                  {e.shares ? ' · ' + money(e.shares) + ' cp' : ''}
                  {e.price ? ' · ' + money(e.price) + ' ₫' : ''}
                  {e.rawPrice ? ' · giá gốc ' + money(e.rawPrice) + ' ₫' : ''}
                  {e.fee != null ? ' · phí ' + money(e.fee) + ' ₫' : ''}
                </span>
                {e.recordedAt && <small>Ghi nhận {dateTime(e.recordedAt)}</small>}
                {e.rule && (
                  <small>
                    {e.rule}
                    {e.signalTime && e.signalTime !== e.time ? ' · tín hiệu ' + e.signalTime : ''}
                  </small>
                )}
              </li>
            ))}
        </ol>
      )}
    </article>
  )
}

export default function QuantaTracking({ sessionId, initialId, onMode, onLoad }) {
  const [items, setItems] = useState(null),
    [selected, setSelected] = useState(initialId || '')
  const [item, setItem] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [nonce, setNonce] = useState(0)
  const refresh = useCallback(() => setNonce((v) => v + 1), [])
  useEffect(() => {
    const ac = new AbortController()
    async function load() {
      try {
        const list = await workspaceRequest(sessionId, 'sessions', undefined, ac.signal)
        setItems(list.items)
        const id = selected || list.items[0]?.id
        if (id) setItem(await workspaceRequest(sessionId, 'sessions/' + id, undefined, ac.signal))
        setError('')
      } catch (e) {
        if (!ac.signal.aborted) setError(e.message)
      }
    }
    load()
    const timer = setInterval(refresh, 30000)
    return () => {
      ac.abort()
      clearInterval(timer)
    }
  }, [sessionId, selected, nonce, refresh])
  async function action(callback) {
    setBusy(true)
    setError('')
    try {
      await callback()
      refresh()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="quanta-tracking" aria-label="Theo dõi chiến lược">
      <header className="pt-toolbar">
        <b>Theo dõi chiến lược</b>
        <span className="pt-toolbar-gap" />
        <button className="pt-btn-ghost" onClick={refresh}>
          Cập nhật
        </button>
      </header>
      {error && (
        <p role="alert" className="pt-error-strip">
          {error}
        </p>
      )}
      <div className="tracking-body">
        <aside>
          <h3>Phiên chạy giấy</h3>
          {!items && !error && <p>Đang tải…</p>}
          {items?.length === 0 && (
            <>
              <p>Chưa có phiên chạy giấy. Chọn một kết quả backtest trong Studio để kích hoạt.</p>
              <button className="pt-btn-primary" onClick={() => onMode('studio')}>
                Mở Quanta Studio
              </button>
            </>
          )}
          {items?.map((row) => (
            <button
              className="tracking-row"
              key={row.id}
              aria-pressed={item?.id === row.id}
              onClick={() => {
                setSelected(row.id)
                setItem(null)
              }}
            >
              <b>
                {row.name} · v{row.version}
              </b>
              <span>
                {row.ticker} · {states[row.status]} · {percent(row.return_pct)}
              </span>
              <small>
                {money(row.position?.shares)} cp · Lãi/lỗ {money(row.realized + row.unrealized)} ₫
              </small>
              <small>Cập nhật {dateTime(row.updated_at)}</small>
            </button>
          ))}
        </aside>
        {item && (
          <SessionDetail
            key={item.id}
            item={item}
            busy={busy}
            act={(cmd) =>
              action(async () =>
                setItem(
                  await workspaceRequest(sessionId, 'sessions/' + item.id + '/control', {
                    action: cmd,
                    revision: item.revision,
                  }),
                ),
              )
            }
            onBacktest={() =>
              action(async () => onLoad(await workspaceRequest(sessionId, 'backtests/' + item.backtest_id)))
            }
          />
        )}
      </div>
    </section>
  )
}
