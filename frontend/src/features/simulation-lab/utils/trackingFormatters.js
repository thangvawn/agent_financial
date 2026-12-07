export const TRACKING_STATES = {
  running: { label: 'Đang chạy', badge: '● Đang chạy', tone: 'is-running' },
  paused: { label: 'Tạm dừng', badge: '⏸ Tạm dừng', tone: 'is-paused' },
  closing: { label: 'Chờ bán vị thế', badge: 'Chờ bán', tone: 'is-closing' },
  ended: { label: 'Đã kết thúc', badge: 'Đã kết thúc', tone: 'is-ended' },
}

export const TRACKING_EVENTS = {
  signal: 'Tín hiệu',
  fill: 'Khớp lệnh',
  rejected: 'Không đủ vốn mua một lô',
  cancelled: 'Hủy lệnh',
  pause: 'Tạm dừng',
  resume: 'Tiếp tục',
  finish: 'Kết thúc theo định giá',
  liquidate: 'Yêu cầu kết thúc và bán',
}

export const formatTrackingTime = (value) => (
  new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
)
