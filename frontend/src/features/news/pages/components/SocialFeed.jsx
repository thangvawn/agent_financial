import { ArrowUpRight, Bookmark, MessageSquareText } from 'lucide-react'
import { safeSocialUrl } from '../../services/socialApi'
import { platformLabel, socialDate } from '../socialLabels'

export default function SocialFeed({ data, loading, loadingMore, error, moreError, expired, selected, onSelect, onMore, onRetry, onCollect, collectDisabled, onClear, scope, filtered, pending }) {
  if (loading && !data) return <div className="social-loading" role="status"><span className="sr-only">Đang tải thảo luận…</span><div className="social-skeleton" aria-hidden="true">{[1, 2, 3].map(id => <div key={id}><span /><span /><span /></div>)}</div></div>
  if (error && !data) return <div className="social-empty"><h2>Chưa tải được thảo luận</h2><p role="alert">{error}</p><button onClick={onRetry}>Thử lại</button></div>
  if (!data?.topics?.length && !error) return <div className="social-empty">
    <MessageSquareText size={30} strokeWidth={1.4} aria-hidden="true" />
    <h2>{filtered ? 'Không có thảo luận khớp bộ lọc' : scope === 'saved' ? 'Chưa có bài đã lưu' : scope === 'watchlist' ? 'Chưa có thảo luận khớp watchlist' : 'Chưa có thảo luận trong phạm vi này'}</h2>
    <p>{filtered ? 'Thử bỏ bộ lọc hoặc tìm bằng từ khóa khác.' : scope === 'saved' ? 'Lưu một bài hoặc thêm liên kết để quay lại đọc sau. Liên kết đang xử lý sẽ xuất hiện sau khi đọc xong.'
      : scope === 'watchlist' ? 'Danh sách này đối chiếu mã tài sản trong watchlist với nội dung đã thu thập. Thêm mã tại Market & Portfolio hoặc cập nhật nguồn để có thêm bài.'
        : 'Chọn nguồn theo dõi, rồi cập nhật để tìm bài công khai trong 7 ngày gần đây.'}</p>
    {filtered ? <button type="button" onClick={onClear}>Xóa bộ lọc</button>
      : scope === 'all' && <button type="button" className="social-primary" disabled={collectDisabled} onClick={onCollect}>Thu thập bài viết</button>}
  </div>
  return <div className="social-feed" aria-busy={loading}>
    <div className="social-feed-heading"><h2>Dòng thảo luận</h2><span role="status">{loading ? 'Đang cập nhật…' : `${data?.topics.length ?? 0}/${data?.total ?? 0} chủ đề · ${data?.post_count ?? 0} bài`}</span></div>
    {pending && <button className="social-update-note" onClick={onRetry}>Có dữ liệu mới — cập nhật danh sách</button>}
    {error && <div className="social-error" role="alert">{error} <button onClick={onRetry}>Thử lại</button></div>}
    <ol className="social-feed-list">
      {(data?.topics || []).map(topic => <li key={topic.id} className={selected === topic.id ? 'is-selected' : ''}>
        <button type="button" className="social-topic" onClick={event => onSelect(topic.id, event.currentTarget)} aria-pressed={selected === topic.id}>
          <span className="social-topic-meta"><span>{topic.platforms.map(platformLabel).join(' · ')}</span>
            <span>{socialDate(topic.lead)}</span></span>
          <strong>{topic.title}</strong>
          {topic.preview && <span className="social-topic-preview">{topic.preview}</span>}
          <span className="social-topic-footer"><span>{topic.lead.author || 'Chưa rõ tác giả'}</span>
            <span>{topic.post_count > 1 ? `${topic.post_count} bài liên quan` : '1 bài'}{topic.lead.saved && <Bookmark size={13} aria-label="Đã lưu" />}</span></span>
          {topic.entities.length > 0 && <span className="social-entities">{topic.entities.map(entity => <span key={entity.id}>{entity.symbol}</span>)}</span>}
        </button>
        <a className="social-topic-link" href={safeSocialUrl(topic.lead.url) || undefined} target="_blank" rel="noopener noreferrer" aria-label={`Mở nguồn: ${topic.title}`}><ArrowUpRight size={16} /></a>
      </li>)}
    </ol>
    {moreError && <p className="social-error" role="alert">{moreError}</p>}
    {data?.has_more && <button type="button" className="social-load-more" disabled={loadingMore || loading} onClick={expired ? onRetry : onMore}>{loadingMore ? 'Đang tải…' : expired ? 'Tải lại danh sách' : moreError ? 'Thử tải thêm lần nữa' : 'Xem thêm thảo luận'}</button>}
  </div>
}
