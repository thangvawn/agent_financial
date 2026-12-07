export default function NewsDataStatus({ loading, error, pending, onRefresh }) {
  if (!error && !pending) return null
  return <div className="news-data-status">
    <div role="status" aria-live="polite">
      {error && <p>{error}</p>}
      {pending && <p>Có tin mới. Nhấn Cập nhật tin để xem danh sách mới nhất.</p>}
    </div>
    <button type="button" onClick={onRefresh} disabled={loading}>Cập nhật tin</button>
  </div>
}
