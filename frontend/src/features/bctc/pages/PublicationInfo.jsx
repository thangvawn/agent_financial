import { useState } from 'react'

const fields = { revenue: 'doanh thu', net_income: 'lợi nhuận sau thuế', total_assets: 'tổng tài sản',
  total_liabilities: 'nợ phải trả', equity: 'vốn chủ sở hữu', operating_cash_flow: 'dòng tiền kinh doanh' }

export default function PublicationInfo({ provenance }) {
  const [rows, setRows] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const calendar = provenance?.calendar || {}
  const missing = provenance?.coverage?.missing_by_period || []
  const gap = calendar.published_period && calendar.published_period > provenance.latest_quarter
  async function load() {
    setLoading(true)
    try {
      const res = await fetch('/financials/publications')
      if (!res.ok) throw new Error()
      setRows((await res.json()).items)
      setError('')
    } catch { setError('Chưa tải được lịch công bố.') }
    finally { setLoading(false) }
  }
  return <details className="bcl-publications" onToggle={event => {
    if (event.currentTarget.open && !rows.length && !loading) void load()
  }}>
    <summary>{gap ? `Thiếu kỳ đã công bố ${calendar.published_period}` : `Kỳ gần nhất ${provenance?.latest_quarter || 'chưa rõ'}`} · Theo dõi công bố</summary>
    {calendar.published_at && <p>Vietcap ghi nhận công bố {calendar.published_period} ngày {calendar.published_at}.</p>}
    {missing.map(item => <p key={item.period}>{item.period} · Nguồn thiếu {item.fields.map(k => fields[k] || k).join(', ')}.</p>)}
    {loading && <p>Đang tải lịch công bố…</p>}
    {error && <p role="alert">{error} <button type="button" onClick={load}>Thử lại</button></p>}
    {rows.length > 0 && <><p>{rows.length} mã đã đối chiếu với ngày công bố do Vietcap cung cấp.</p>
      <ul>{rows.map(row => <li key={row.ticker}><strong>{row.ticker}</strong> · Đã lưu {row.cached_period || '—'} · {row.published_period
        ? `${row.cached_period < row.published_period ? 'Thiếu kỳ' : 'Công bố'} ${row.published_period} ngày ${row.published_at}` : 'Chưa xác minh kỳ công bố'}
        {row.error && ' · Cần kiểm tra lại'}</li>)}</ul></>}
  </details>
}
