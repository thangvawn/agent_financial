// Positions are fractions of the uncropped document page, measured on the original scan.
export const chapters = [
  [6, 'Kiểm toán'], [8, 'Cân đối kế toán'], [12, 'Kết quả kinh doanh'],
  [13, 'Lưu chuyển tiền tệ'], [15, 'Thuyết minh'],
]
export const figures = [
  [12, '01', .210, 'Doanh thu bán hàng và cung cấp dịch vụ', 70207688944553, 62962652134635],
  [12, '02', .237, 'Các khoản giảm trừ doanh thu', 94863843843, 113857783268],
  [12, '10', .274, 'Doanh thu thuần', 70112825100710, 62848794351367],
  [12, '11', .307, 'Giá vốn hàng bán và dịch vụ cung cấp', 44224295588297, 39150445981451],
  [12, '60', .662, 'Lợi nhuận sau thuế TNDN', 11232339450734, 9427422530444],
  [13, '09', .400, 'Tăng các khoản phải thu', -2874821969471, -1913663012505],
  [13, '10', .414, 'Tăng hàng tồn kho', -335071616492, -265267561842],
  [13, '11', .428, 'Tăng các khoản phải trả', 2556427255416, 2875571263689],
  [13, '15', .469, 'Thuế TNDN đã nộp', -2238070257305, -1209921507569],
  [13, '20', .496, 'Lưu chuyển tiền thuần từ hoạt động kinh doanh', 10136043915911, 11703777188868],
].map(([page, code, y, label, current, previous]) => ({page, code, y, label, current, previous, key: page + ':' + code}))

export const opening = figures.find(row => row.page === 13 && row.code === '09')
export function chapterFor(page) {
  return chapters.filter(([start]) => start <= page).at(-1)?.[1] || 'Phần đầu báo cáo'
}
export function pageName(page) {
  return page > 3 ? 'Trang in ' + (page - 3) : 'Trang PDF ' + page
}
export function anchorAt(page, y) {
  const line = Math.round(Math.max(.008, Math.min(.992, y)) * 10000)
  return {page, y: line / 10000, key: page + ':y' + line, label: 'Vị trí đánh dấu trên trang'}
}
