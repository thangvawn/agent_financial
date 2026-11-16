const number = value => typeof value === 'number' && Number.isFinite(value) ? value : null
export const formatNumber = (value, digits = 0) => value === null || value === undefined ? '—' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value)
export const billions = value => value === null || value === undefined ? '—' : formatNumber(value / 1e9)
export const percent = value => value === null || value === undefined ? '—' : `${formatNumber(value, 1)}%`
export const sourceLabel = provider => provider === 'direct-gateway' ? 'Bộ dữ liệu tài chính của ứng dụng' : provider || 'Chưa xác định nguồn'
const growth = (current, previous) => current === null || previous === null || previous <= 0 ? null : (current / previous - 1) * 100

export function readWorkspace(payload) {
  if (!payload?.company?.ticker || !Array.isArray(payload?.trend?.periods) || !Array.isArray(payload?.trend?.series)) throw new Error('Bản dữ liệu chưa có cấu trúc BCTC cần thiết cho bài thực hành.')
  const stamp = payload.data_provenance?.fetched_at || payload.generated_at
  const asOf = new Date(stamp)
  if (!stamp || Number.isNaN(asOf.getTime())) throw new Error('Thiếu ngày thu thập dữ liệu để xác định kỳ so sánh.')
  const periods = [...new Set(payload.trend.periods.map(String))].filter(year => /^\d{4}$/.test(year)).sort()
  const years = periods.filter(year => Number(year) < asOf.getUTCFullYear())
  if (!years.length) throw new Error('Chưa có năm trước thời điểm thu thập để thực hiện so sánh.')
  const value = (key, year) => number(payload.trend.series.find(series => series.key === key)?.values?.find(point => String(point.period) === year)?.value)
  const rows = years.map(year => ({ year, profit: value('net_income', year), cash: value('operating_cash_flow', year), revenue: value('revenue', year), freeCash: value('free_cash_flow', year) }))
  return { ticker: payload.company.ticker, name: payload.company.name, years, rows, excluded: periods.filter(year => !years.includes(year)), stamp, provenance: payload.data_provenance || {} }
}

export function analyzeYear(workspace, year) {
  const current = workspace.rows.find(row => row.year === year)
  if (!current) throw new Error('Kỳ phân tích không có trong dữ liệu.')
  const previous = workspace.rows.find(row => Number(row.year) === Number(year) - 1)
  const conversion = current.profit !== null && current.profit > 0 && current.cash !== null ? current.cash / current.profit * 100 : null
  const previousConversion = previous?.profit > 0 && previous.cash !== null ? previous.cash / previous.profit * 100 : null
  const gap = current.profit !== null && current.cash !== null ? current.profit - current.cash : null
  const change = conversion !== null && previousConversion !== null ? conversion - previousConversion : null
  return { ...current, previous, conversion, gap, change, profitGrowth: growth(current.profit, previous?.profit ?? null), cashGrowth: growth(current.cash, previous?.cash ?? null), signature: JSON.stringify([workspace.ticker, year, current.profit, current.cash, workspace.stamp]) }
}

export function evidenceFor(workspace, analysis) {
  const { year, profit, cash, conversion, gap } = analysis
  return [
    { id: 'profit', label: 'Lợi nhuận sau thuế', value: profit, display: `${billions(profit)} tỷ đồng`, origin: 'Báo cáo kết quả kinh doanh', type: 'Số liệu chuẩn hóa', formula: 'Khoản mục lợi nhuận sau thuế trong dữ liệu nguồn.', statement: `Năm ${year}, lợi nhuận sau thuế là ${billions(profit)} tỷ đồng.` },
    { id: 'cash', label: 'Dòng tiền từ hoạt động kinh doanh', value: cash, display: `${billions(cash)} tỷ đồng`, origin: 'Báo cáo lưu chuyển tiền tệ', type: 'Số liệu chuẩn hóa', formula: 'Khoản mục lưu chuyển tiền thuần từ hoạt động kinh doanh trong dữ liệu nguồn.', statement: `Năm ${year}, dòng tiền từ hoạt động kinh doanh là ${billions(cash)} tỷ đồng.` },
    { id: 'conversion', label: 'Dòng tiền / lợi nhuận', value: conversion, display: percent(conversion), origin: 'Tính từ hai khoản mục phía trên', type: 'Chỉ tiêu tính toán', formula: 'Dòng tiền từ HĐKD ÷ Lợi nhuận sau thuế × 100. Không tính khi lợi nhuận bằng 0 hoặc âm.', statement: `Tỷ lệ dòng tiền HĐKD trên lợi nhuận sau thuế năm ${year} là ${percent(conversion)}.` },
    { id: 'gap', label: 'Chênh lệch lợi nhuận và dòng tiền', value: gap, display: `${billions(gap)} tỷ đồng`, origin: 'Tính từ hai khoản mục phía trên', type: 'Chỉ tiêu tính toán', formula: 'Lợi nhuận sau thuế − Dòng tiền từ HĐKD. Chênh lệch chưa giải thích nguyên nhân.', statement: `Lợi nhuận trừ dòng tiền HĐKD năm ${year} là ${billions(gap)} tỷ đồng.` },
  ].map(item => ({ ...item, ticker: workspace.ticker, year, stamp: workspace.stamp, provider: workspace.provenance.provider || 'Chưa xác định', available: item.value !== null }))
}

export const EMPTY_DRAFT = { observation: '', hypothesis: '', followup: '', evidenceIds: [], completedAt: null }
