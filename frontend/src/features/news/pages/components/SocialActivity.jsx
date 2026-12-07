export default function SocialActivity({ error, onRetry }) {
  if (!error) return null
  return (
    <div className="social-error" role="alert">
      Không thể tải dữ liệu thảo luận. <button type="button" onClick={onRetry}>Thử lại</button>
    </div>
  )
}
