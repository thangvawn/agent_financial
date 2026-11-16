import { CheckCircle2, Clock3, RefreshCw, TriangleAlert } from 'lucide-react'
import { jobLabel, platformLabel, socialUpdatedAt } from '../socialLabels'

export default function SocialActivity({ status, error, onRetry, onSources }) {
  if (error) return <div className="social-error" role="alert">Không đọc được trạng thái nguồn. {error} <button onClick={onRetry}>Thử lại trạng thái</button></div>
  if (!status) return <p className="social-status-line" role="status">Đang kiểm tra nguồn theo dõi…</p>
  const jobs = status.jobs || []
  const active = jobs.filter(job => ['queued', 'running'].includes(job.status))
  const enabled = status.sources.filter(source => source.enabled).length
  const failed = jobs.filter(job => job.status === 'failed')
  const summary = !status.collector_configured ? 'Bộ thu thập chưa được kết nối. Bạn vẫn có thể đọc và lưu nội dung hiện có.'
    : active.length ? `${active.length} lượt ${status.worker_active ? 'đang thu thập hoặc chờ đến lượt' : 'đang chờ bộ thu thập hoạt động'}.`
      : status.data_updated_at ? `Dữ liệu cập nhật ${socialUpdatedAt(status.data_updated_at)}` : 'Chưa có lượt thu thập hoàn tất.'
  const Icon = !status.collector_configured ? TriangleAlert : active.length ? Clock3 : status.data_updated_at ? CheckCircle2 : RefreshCw
  return <section className="social-activity" aria-label="Trạng thái thu thập">
    <div className="social-status-line"><span role="status"><Icon size={15} aria-hidden="true" />{summary}</span>
      <button type="button" onClick={onSources}>{enabled}/{status.sources.length} nguồn đang bật</button></div>
    {!enabled && <p className="social-notice">Bật ít nhất một nguồn để cập nhật dòng thảo luận.</p>}
    {jobs.length > 0 && <details className="social-jobs"><summary>Lịch sử thu thập{failed.length > 0 ? ` · ${failed.length} lượt chưa thành công` : ''}</summary>
      <ul>{jobs.map(job => <li key={job.id}>
        <div><strong>{status.sources.find(source => source.id === job.source_id)?.label || `${job.action === 'read' ? 'Liên kết' : 'Nguồn'} ${platformLabel(job.platform)}`}</strong><time dateTime={new Date(job.updated_at * 1000).toISOString()}>{socialUpdatedAt(job.updated_at)}</time></div>
        <p className={job.status === 'failed' ? 'social-job-failed' : ''}>{jobLabel(job, status.worker_active)}{job.partial_count > 0 ? ` · ${job.partial_count} mục bị bỏ qua hoặc chưa đọc được` : ''}</p>
      </li>)}</ul>
    </details>}
  </section>
}
