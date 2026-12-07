import { useCallback, useEffect, useState } from 'react'
import { FlaskConical, PlayCircle } from 'lucide-react'
import { workspaceRequest, money, percent } from '../../services/strategyWorkspaceApi'
import { formatTrackingTime, TRACKING_STATES } from '../../utils/trackingFormatters'
import TrackingSessionDetail from './TrackingSessionDetail'

export default function QuantaTracking({ sessionId, initialId, onMode, onLoad }) {
  const [items, setItems] = useState(null)
  const [selected, setSelected] = useState(initialId || '')
  const [item, setItem] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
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
    return () => { ac.abort(); clearInterval(timer) }
  }, [sessionId, selected, nonce, refresh])

  async function action(callback) {
    setBusy(true); setError('')
    try { await callback(); refresh() }
    catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  return (
    <section className="quanta-tracking" aria-label="Theo dõi chiến lược">
      <header className="pt-toolbar">
        <b>Theo dõi chiến lược</b>
        <span className="pt-toolbar-gap" />
        <button type="button" className="pt-btn-ghost" onClick={refresh}>Cập nhật</button>
      </header>
      {error && <p role="alert" className="pt-error-strip">{error}</p>}

      {items?.length === 0 ? (
        <div className="tracking-empty-stage">
          <div className="tracking-empty-card">
            <h4>Bắt đầu phiên giao dịch tự động</h4>
            <ol className="tracking-onboarding-steps">
              <li><strong>1. Tạo & chỉnh chiến lược</strong><span>Viết hoặc chọn mẫu trong Quanta Studio</span></li>
              <li><strong>2. Kiểm định Out-of-Sample</strong><span>Chạy backtest lịch sử & AutoQuant kiểm chứng</span></li>
              <li><strong>3. Kích hoạt chạy giấy</strong><span>Theo dõi khớp lệnh T+2.5 theo thời gian thực</span></li>
            </ol>
            <div className="tracking-empty-actions">
              <button type="button" className="pt-btn-primary" onClick={() => onMode('studio')}>
                <PlayCircle size={14} aria-hidden="true" /> Mở Quanta Studio
              </button>
              <button type="button" className="pt-btn-ghost" onClick={() => onMode('research')}>
                <FlaskConical size={14} aria-hidden="true" /> Mở AutoQuant
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="tracking-body">
          <aside>
            <h3>Phiên chạy giấy</h3>
            {!items && !error && <p>Đang tải…</p>}
            {items?.map((row) => (
              <button
                type="button"
                className="tracking-row"
                key={row.id}
                aria-pressed={item?.id === row.id}
                onClick={() => { setSelected(row.id); setItem(null) }}
              >
                <b>{row.name} · v{row.version}</b>
                <span>{row.ticker} · {TRACKING_STATES[row.status]?.label || row.status} · {percent(row.return_pct)}</span>
                <small>{money(row.position?.shares)} cp · Lãi/lỗ {money(row.realized + row.unrealized)} ₫</small>
                <small>Cập nhật {formatTrackingTime(row.updated_at)}</small>
              </button>
            ))}
          </aside>
          {item && (
            <TrackingSessionDetail
              key={item.id}
              item={item}
              busy={busy}
              act={(cmd) => action(async () => setItem(
                await workspaceRequest(sessionId, 'sessions/' + item.id + '/control', { action: cmd, revision: item.revision }),
              ))}
              onBacktest={() => action(async () => onLoad(await workspaceRequest(sessionId, 'backtests/' + item.backtest_id)))}
            />
          )}
        </div>
      )}
    </section>
  )
}
