// Stable mode IDs are part of links shared from Studio, Office and AutoQuant.
export const SIMULATION_GROUPS = [
  {
    id: 'paper', label: 'Giao dịch giấy',
    tools: [
      { id: 'paper', label: 'Lệnh thủ công', description: 'Đặt lệnh, xem vị thế và sổ giao dịch Paper Trading' },
      { id: 'tracking', label: 'Phiên chiến lược', description: 'Theo dõi, tạm dừng hoặc kết thúc các phiên giấy tự động' },
    ],
  },
  {
    id: 'strategy', label: 'Chiến lược',
    tools: [
      { id: 'studio', label: 'Studio · Backtest', description: 'Tạo chiến lược, chạy backtest và xem nhật ký lệnh trong Quanta Studio' },
      { id: 'research', label: 'AutoQuant · Kiểm định', description: 'So sánh cấu hình chiến lược trên giai đoạn ngoài mẫu' },
    ],
  },
  {
    id: 'analysis', label: 'Phân tích AI',
    tools: [
      { id: 'office', officeView: 'office', label: 'Văn phòng 3D', description: 'Quan sát đội phân tích và phát lại phiên' },
      { id: 'office-chat', officeView: 'chat', label: 'Chat', description: 'Xem đội phân tích trao đổi và nhận báo cáo trong hội thoại' },
      { id: 'office-workflow', officeView: 'workflow', label: 'Luồng phân tích', description: 'Theo dõi công việc và báo cáo của từng agent' },
      { id: 'office-reports', officeView: 'research', label: 'Phiên đã lưu', description: 'Tìm phiên phân tích và đọc kết luận' },
    ],
  },
]

export function groupForMode(mode) {
  return SIMULATION_GROUPS.find(group => group.tools.some(tool => tool.id === mode))
}

export function modeFromSearch(search) {
  const id = new URLSearchParams(search).get('mode')
  if (id === 'office-console') return 'office-chat'
  return groupForMode(id) ? id : null
}

export function simulationModeHref(mode, location = globalThis.location) {
  const params = new URLSearchParams(location?.search)
  if (mode !== 'research') params.delete('officeDraft')
  params.set('mode', mode)
  return (location?.pathname || '/simulation-lab') + '?' + params.toString() + (location?.hash || '')
}

export function simulationLoginReturn(view, search) {
  if (view !== 'pro_lab' && view !== 'backtest_studio') return null
  return { view, mode: modeFromSearch(search) }
}
