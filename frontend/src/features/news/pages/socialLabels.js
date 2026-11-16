export const socialPlatforms = [
  ['facebook', 'Facebook'], ['tiktok', 'TikTok'], ['x', 'X'], ['threads', 'Threads'],
  ['youtube', 'YouTube'], ['reddit', 'Reddit'],
]
export const platformLabel = platform => socialPlatforms.find(([value]) => value === platform)?.[1] || platform

export function socialUpdatedAt(timestamp) {
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(timestamp * 1000))
}

export function jobLabel(job, workerActive) {
  if (job.status === 'succeeded') return job.result_count ? `Đã đọc ${job.result_count} bài` : 'Không tìm thấy bài phù hợp'
  if (job.status === 'failed') return job.message || 'Chưa thu thập được. Hãy thử lại sau.'
  if (job.status === 'cancelled') return 'Đã dừng do nguồn bị tắt hoặc xóa'
  if (job.status === 'running') return 'Đang đọc nội dung'
  if (job.attempts > 0 && job.next_run_at) return `Đang chờ thử lại · ${socialUpdatedAt(job.next_run_at)}`
  return workerActive ? 'Đang chờ đến lượt' : 'Đang chờ bộ thu thập hoạt động'
}

export function socialDate(post) {
  if (!post.published_at) return 'Chưa rõ ngày đăng'
  const date = new Date(post.published_at)
  if (Number.isNaN(date.valueOf())) return 'Chưa rõ ngày đăng'
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric',
    ...(post.time_precision === 'day' ? { timeZone: 'UTC' } : {}) }).format(date)
}
