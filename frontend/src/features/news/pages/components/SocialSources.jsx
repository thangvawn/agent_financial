import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { jobLabel, platformLabel, socialUpdatedAt, socialPlatforms } from '../socialLabels'

function SourceSwitch({ source, busy, onToggle }) {
  const [checked, setChecked] = useState(Boolean(source.enabled))
  async function toggle(event) {
    const enabled = event.target.checked
    setChecked(enabled)
    if (!await onToggle(source.id, enabled)) setChecked(Boolean(source.enabled))
  }
  return <input type="checkbox" checked={checked} onChange={toggle} disabled={busy} />
}

export default function SocialSources({ status, onToggle, onAdd, onDelete, busy }) {
  const [adding, setAdding] = useState(false)
  const [label, setLabel] = useState('')
  const [query, setQuery] = useState('')
  const [platform, setPlatform] = useState('facebook')
  const [market, setMarket] = useState('vietnam')
  async function submit(event) {
    event.preventDefault()
    if (await onAdd({ label, query, platform, market })) { setLabel(''); setQuery(''); setAdding(false) }
  }
  return <section id="social-sources" className="social-sources" aria-label="Quản lý nguồn theo dõi">
    <div className="social-section-heading"><div><h2>Nguồn theo dõi{status ? ` · ${status.sources.length}/12` : ''}</h2><p>Tìm bài công khai theo chủ đề. Tắt nguồn để dừng thu thập và ẩn khỏi Khám phá; các bài đã lưu vẫn được giữ.</p></div>
      <button type="button" disabled={!status || (!adding && status.sources.length >= 12)} onClick={() => setAdding(v => !v)} aria-expanded={adding} aria-controls="social-source-form"><Plus size={15} />{adding ? 'Đóng biểu mẫu' : 'Thêm nguồn'}</button></div>
    {!status && <p className="social-notice" role="status">Đang tải nguồn theo dõi…</p>}
    <p className="social-notice">Facebook, TikTok, X và Threads: tìm bài qua chỉ mục web công khai. Có thể thiếu bài mới hoặc nội dung yêu cầu đăng nhập; không phải kết nối tài khoản mạng xã hội.</p>
    {status?.sources.length >= 12 && <p className="social-notice">Đã đủ 12 nguồn. Bỏ một nguồn tự thêm nếu muốn theo dõi chủ đề khác.</p>}
    <div className="social-source-list">{(status?.sources || []).map(source => {
      const active = status.jobs?.find(job => job.source_id === source.id && ['queued', 'running'].includes(job.status))
      return <div key={source.id} className="social-source-row">
      <label><SourceSwitch key={source.enabled} source={source} busy={busy} onToggle={onToggle} />
        <span><strong>{source.label}</strong><small>{platformLabel(source.platform)} · {source.market === 'vietnam' ? 'Việt Nam' : 'Quốc tế'} · {source.query}{source.collection_method === 'public_index' ? ' · Chỉ mục web' : ''}</small></span></label>
      <div className="social-source-health"><span>{!source.enabled ? 'Đã tắt' : active ? jobLabel(active, status.worker_active) : source.error_message || (source.last_success_at ? source.last_result_count === 0 ? 'Chưa tìm thấy bài phù hợp trong chỉ mục' : `Đã cập nhật ${socialUpdatedAt(source.last_success_at)}` : 'Chưa thu thập')}
        {source.partial_count > 0 && <small>{source.partial_count} mục bị bỏ qua hoặc chưa đọc được</small>}</span>
        {!source.suggested && <button type="button" disabled={busy} onClick={() => onDelete(source.id)} aria-label={`Bỏ nguồn ${source.label}`}><Trash2 size={15} /></button>}
      </div>
    </div>})}</div>
    {adding && <form id="social-source-form" className="social-source-form" onSubmit={submit}>
      <label>Tên nguồn<input required minLength={3} maxLength={80} value={label} onChange={e => setLabel(e.target.value)} placeholder="Ví dụ: Công nghệ Việt Nam" /></label>
      <label>Chủ đề tìm kiếm<input required minLength={3} maxLength={120} value={query} onChange={e => setQuery(e.target.value)} placeholder="FPT kết quả kinh doanh" /></label>
      <label>Nền tảng<select value={platform} onChange={e => setPlatform(e.target.value)}>{socialPlatforms.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
      <label>Thị trường<select value={market} onChange={e => setMarket(e.target.value)}><option value="vietnam">Việt Nam</option><option value="global">Quốc tế</option></select></label>
      <button type="submit" className="social-primary" disabled={busy || status.sources.length >= 12}>{busy ? 'Đang lưu…' : 'Theo dõi nguồn'}</button>
    </form>}
  </section>
}
