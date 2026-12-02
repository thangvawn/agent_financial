import { ArrowRight, Plus } from 'lucide-react'

const QUESTIONS = [
  ['Tôi chưa biết tài chính. Nên bắt đầu từ đâu?', 'Bắt đầu với các bài nền tảng trong Learn Hub. Sau mỗi bài, trả lời checkpoint, ghi lại điều bạn hiểu rồi mở báo cáo doanh nghiệp để đối chiếu. Bạn có thể học theo nhịp riêng.'],
  ['Tôi có thể khám phá gì trước khi tạo tài khoản?', 'Bạn có thể xem giáo trình, bảng giá và thử ba không gian minh họa: BCTC Lab, Learn Hub và Gia sư AI. Tạo tài khoản khi bạn muốn vào bài học và lưu quá trình thực hành.'],
  ['Những con số trên trang này có phải dữ liệu trực tiếp?', 'Không. Các doanh nghiệp, chỉ số và hội thoại trên trang giới thiệu là ví dụ minh họa. Khi phân tích trong BCTC Lab, hãy kiểm tra nguồn, kỳ báo cáo và đơn vị của dữ liệu.'],
  ['Gia sư AI hỗ trợ việc học như thế nào?', 'Gia sư Socratic gợi mở câu hỏi, giúp bạn giải thích giả định và tìm bằng chứng trong bài học hoặc báo cáo. Bạn vẫn cần tự kiểm chứng kết luận của mình.'],
]

export default function HomeQuestions({ onStartLearning }) {
  return (
    <>
      <section className="ns-section ns-questions" aria-labelledby="home-questions-title">
        <div className="ns-section__head">
          <h2 id="home-questions-title">Bắt đầu từ<br />một câu hỏi hay.</h2>
          <p>Một vài điều bạn có thể muốn biết trước khi bắt đầu.</p>
        </div>
        <div className="ns-questions__list">
          {QUESTIONS.map(([question, answer]) => (
            <details key={question} className="ns-questions__item">
              <summary>{question}<Plus size={20} aria-hidden="true" /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="ns-section ns-start" aria-labelledby="home-start-title">
        <div>
          <h2 id="home-start-title">Từ tò mò.<br /><span>Đến tự tin hiểu.</span></h2>
          <p>Mở bài học đầu tiên. Tự tìm câu trả lời của bạn.</p>
          <button type="button" className="ns-btn ns-btn--primary" onClick={onStartLearning}>Bắt đầu học miễn phí<ArrowRight size={17} aria-hidden="true" /></button>
        </div>
        <div className="ns-start__path" aria-label="Học, đặt câu hỏi và kiểm chứng">
          <span>Học kiến thức<ArrowRight size={20} aria-hidden="true" /></span>
          <span>Đặt câu hỏi<ArrowRight size={20} aria-hidden="true" /></span>
          <span>Tự kiểm chứng<ArrowRight size={20} aria-hidden="true" /></span>
        </div>
      </section>
    </>
  )
}
