/**
 * Practice bridge mapping connecting Learn Hub courses to VN30 BCTC & Simulation labs.
 */

export const COURSE_PRACTICE_MAP = {
  'bctc-301': {
    badge: 'BCTC Lab Thực chiến',
    title: 'Đối chiếu 3 Báo cáo Tài chính & Dòng tiền',
    prompt: 'Mở BCTC của FPT hoặc HPG, kiểm tra chênh lệch Lợi nhuận ròng so với CFO và tỷ lệ Đòn bẩy.',
    tickers: ['FPT', 'HPG'],
    primaryLab: 'bctc',
  },
  'val-201': {
    badge: 'Định giá & Biên an toàn',
    title: 'Kiểm tra P/E, P/B và Biên lợi nhuận lịch sử',
    prompt: 'So sánh định giá tương đối và tỷ suất sinh lời ROE giữa các doanh nghiệp đầu ngành.',
    tickers: ['FPT', 'VCB'],
    primaryLab: 'bctc',
  },
  'macro-401': {
    badge: 'Vĩ mô & Chu kỳ',
    title: 'Quan sát độ nhạy ngành trước chu kỳ lãi suất',
    prompt: 'Theo dõi tác động chi phí tài chính trên BCTC các doanh nghiệp sản xuất có nợ vay lớn.',
    tickers: ['HPG', 'SSI'],
    primaryLab: 'market',
  },
  'inv-101': {
    badge: 'Thị trường & Kỷ luật',
    title: 'Đọc bối cảnh thị trường VN30 và sức khỏe cơ bản',
    prompt: 'Kiểm tra chỉ số tài chính trước khi quan sát biến động giá lịch sử trên Market & Portfolio.',
    tickers: ['FPT', 'VNM'],
    primaryLab: 'market',
  },
  'quant-501': {
    badge: 'Simulation & Risk Lab',
    title: 'Kiểm thử chiến lược với phí & trượt giá thực tế',
    prompt: 'Chạy mô phỏng backtest trên dữ liệu lịch sử để đo Max Drawdown và Sharpe Ratio.',
    tickers: ['FPT', 'HPG'],
    primaryLab: 'simulation',
  },
  'bond-601': {
    badge: 'Thu nhập cố định',
    title: 'Đánh giá cấu trúc nợ và chi phí lãi vay doanh nghiệp',
    prompt: 'Kiểm tra khả năng thanh toán lãi vay và cơ cấu nợ ngắn/dài hạn trong BCTC.',
    tickers: ['HPG', 'VIC'],
    primaryLab: 'bctc',
  },
  'deriv-701': {
    badge: 'Phòng hộ & Rủi ro',
    title: 'Thực hành quản trị vị thế và kiểm tra thanh khoản',
    prompt: 'Thử nghiệm quy tắc cắt lỗ và giới hạn biến động trên dữ liệu lịch sử VN30.',
    tickers: ['SSI', 'FPT'],
    primaryLab: 'simulation',
  },
  'fintech-801': {
    badge: 'Phân tích Dữ liệu',
    title: 'Đọc chỉ số minh bạch và chuyển đổi số doanh nghiệp',
    prompt: 'Khám phá tăng trưởng doanh thu mảng công nghệ và dòng tiền tự do trên BCTC Lab.',
    tickers: ['FPT', 'VCB'],
    primaryLab: 'bctc',
  },
  'psych-901': {
    badge: 'Kỷ luật Hành vi',
    title: 'Kiểm soát Drawdown qua nhật ký mô phỏng',
    prompt: 'Chạy kịch bản backtest để quan sát mức sụt giảm tối đa trước khi đặt mục tiêu lợi nhuận.',
    tickers: ['VNM', 'FPT'],
    primaryLab: 'simulation',
  },
  'wealth-1001': {
    badge: 'Tích sản Dài hạn',
    title: 'Đánh giá doanh nghiệp có dòng tiền cổ tức ổn định',
    prompt: 'So sánh tỷ lệ chuyển đổi tiền mặt và ROE ổn định qua nhiều năm trên BCTC Lab.',
    tickers: ['FPT', 'VNM'],
    primaryLab: 'bctc',
  },
}

const DEFAULT_PRACTICE_PLAN = {
  badge: 'Thực hành Liên môn',
  title: 'Áp dụng bài học vào doanh nghiệp Việt Nam',
  prompt: 'Mở BCTC hoặc bối cảnh thị trường của FPT, HPG để kiểm chứng khái niệm vừa học.',
  tickers: ['FPT', 'HPG'],
  primaryLab: 'bctc',
}

export function getCoursePracticePlan(courseId) {
  return COURSE_PRACTICE_MAP[courseId] || DEFAULT_PRACTICE_PLAN
}
