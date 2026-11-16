import { billions, formatNumber, percent } from './model.js'

export function readingSummary(analysis) {
  const { profit, cash, profitGrowth, cashGrowth, conversion, year, gap } = analysis
  let headline = 'Đọc lợi nhuận cùng dòng tiền kinh doanh'
  let introduction = 'Lợi nhuận là số lãi được ghi nhận. Dòng tiền kinh doanh cho biết tiền vào trừ tiền ra từ hoạt động kinh doanh trong kỳ.'
  if (profit === null || cash === null) {
    headline = 'Chưa đủ số liệu để so sánh'
    introduction = 'Cần cả lợi nhuận sau thuế và dòng tiền kinh doanh trong cùng kỳ. Số liệu thiếu được để trống.'
  } else if (profit <= 0) {
    headline = profit < 0 ? 'Doanh nghiệp ghi nhận lỗ trong năm này' : 'Lợi nhuận sau thuế bằng không'
    introduction = 'Hãy đọc riêng kết quả kinh doanh và dòng tiền. Tỷ lệ dòng tiền trên lợi nhuận không được sử dụng trong trường hợp này.'
  } else if (cash < 0) {
    headline = 'Có lợi nhuận, nhưng dòng tiền kinh doanh âm'
    introduction = 'Tiền chi ra cho hoạt động kinh doanh nhiều hơn tiền thu vào trong kỳ. Cần kiểm tra các khoản điều chỉnh và thời điểm thu, chi tiền.'
  } else if (profitGrowth > 0 && cashGrowth !== null && cashGrowth < 0) {
    headline = 'Lợi nhuận tăng, dòng tiền kinh doanh giảm'
    introduction = `Hai chỉ tiêu đang đi ngược chiều so với năm ${Number(year) - 1}. Đây là điểm cần tìm hiểu thêm trước khi kết luận về chất lượng lợi nhuận.`
  } else if (profitGrowth > 0 && cashGrowth > 0) {
    headline = 'Lợi nhuận và dòng tiền kinh doanh cùng tăng'
    introduction = `Cả hai đều tăng so với năm ${Number(year) - 1}. Hãy xem mức thay đổi và nguồn tạo ra dòng tiền trước khi đánh giá khả năng duy trì.`
  } else if (profitGrowth !== null && cashGrowth !== null && profitGrowth < 0 && cashGrowth < 0) {
    headline = 'Lợi nhuận và dòng tiền kinh doanh cùng giảm'
    introduction = `Cả hai đều giảm so với năm ${Number(year) - 1}. Cần đối chiếu hoạt động kinh doanh và thời điểm thu, chi để hiểu nguyên nhân.`
  } else if (profitGrowth !== null && profitGrowth < 0 && cashGrowth > 0) {
    headline = 'Lợi nhuận giảm, dòng tiền kinh doanh tăng'
    introduction = 'Hai chỉ tiêu cho thấy các diễn biến khác nhau. Việc thu hồi công nợ và các khoản điều chỉnh là những phần nên kiểm tra thêm.'
  }
  const relationship = conversion === null ? 'Chưa tính tỷ lệ khi thiếu số liệu hoặc lợi nhuận không dương.' : cash < 0 ? `Dòng tiền kinh doanh âm ${billions(Math.abs(cash))} tỷ đồng, trong khi doanh nghiệp vẫn ghi nhận lợi nhuận.` : `Cứ 100 đồng lợi nhuận, có ${formatNumber(conversion, 1)} đồng dòng tiền kinh doanh trong cùng năm.`
  const gapText = gap === null ? '' : gap === 0 ? 'Hai khoản mục bằng nhau trong dữ liệu năm này.' : `Dòng tiền ${gap > 0 ? 'thấp hơn' : 'cao hơn'} lợi nhuận ${billions(Math.abs(gap))} tỷ đồng.`
  return { headline, introduction, relationship, gapText }
}

export function changeLabel(value, year) {
  if (value === null) return 'Chưa có kỳ trước phù hợp để so sánh'
  if (value === 0) return `Không đổi so với ${Number(year) - 1}`
  return `${value > 0 ? 'Tăng' : 'Giảm'} ${percent(Math.abs(value))} so với ${Number(year) - 1}`
}

export const READING_QUESTIONS = [
  { id: 'receivables', title: 'Doanh thu đã ghi nhận, tiền đã thu về chưa?', summary: 'Bắt đầu từ khoản phải thu khách hàng.', explanation: 'Bán hàng chưa thu tiền ngay có thể làm lợi nhuận và dòng tiền khác nhau. Cần xem khoản phải thu khách hàng, kỳ hạn và tình hình thu nợ; tổng phải thu còn có thể chứa các khoản khác.', lookAt: 'Thuyết minh phải thu khách hàng và biến động phải thu trong báo cáo lưu chuyển tiền tệ.', hypothesis: 'Thời điểm thu tiền khách hàng có thể góp phần tạo ra chênh lệch giữa lợi nhuận và dòng tiền. Tôi chưa xác nhận nguyên nhân này.', followup: 'Đối chiếu phải thu khách hàng, kỳ hạn thanh toán và biến động phải thu trong báo cáo lưu chuyển tiền tệ cùng năm.' },
  { id: 'working-capital', title: 'Tiền có đang dùng cho hàng tồn kho hoặc thanh toán công nợ?', summary: 'Xem những thay đổi trong hoạt động kinh doanh.', explanation: 'Mua hàng, dự trữ hàng và thanh toán cho nhà cung cấp có thể làm dòng tiền thay đổi khác với lợi nhuận trong kỳ. Mức ảnh hưởng phụ thuộc hoạt động thực tế của doanh nghiệp.', lookAt: 'Biến động hàng tồn kho, phải trả người bán và các thuyết minh liên quan.', hypothesis: 'Thay đổi hàng tồn kho hoặc thời điểm thanh toán cho nhà cung cấp có thể ảnh hưởng dòng tiền. Cần kiểm tra mức độ phù hợp với doanh nghiệp.', followup: 'Kiểm tra biến động hàng tồn kho, phải trả người bán và phần điều chỉnh vốn lưu động trong báo cáo lưu chuyển tiền tệ.' },
  { id: 'adjustments', title: 'Có khoản lãi, chi phí nào chưa đi cùng thu hoặc chi tiền?', summary: 'Đọc phần điều chỉnh từ lợi nhuận sang dòng tiền.', explanation: 'Khấu hao, dự phòng hoặc một số khoản lãi có thể ảnh hưởng lợi nhuận nhưng không đi cùng một khoản thu, chi tiền kinh doanh tương ứng trong kỳ. Cần đọc từng khoản điều chỉnh.', lookAt: 'Phần điều chỉnh lợi nhuận trước thay đổi vốn lưu động và thuyết minh các khoản liên quan.', hypothesis: 'Các khoản điều chỉnh phi tiền mặt hoặc thu nhập thuộc hoạt động khác có thể góp phần làm lợi nhuận khác dòng tiền kinh doanh.', followup: 'Đọc các khoản điều chỉnh lợi nhuận trong báo cáo lưu chuyển tiền tệ và đối chiếu thuyết minh tương ứng.' },
]
