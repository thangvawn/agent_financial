const names = { FILLED: 'Đã khớp', OPEN: 'Chờ khớp', CANCELLED: 'Đã hủy' }
export const paperStatus = status => names[status] || status
