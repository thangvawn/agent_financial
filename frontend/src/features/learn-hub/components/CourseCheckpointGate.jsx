import { X } from 'lucide-react'

import CourseCheckpointTab from './CourseCheckpointTab'
import './course-checkpoint-gate.css'

export default function CourseCheckpointGate({
  lessonId,
  lessonTitle = '',
  nextLessonTitle = '',
  sessionId,
  onPassed,
  onSkip,
  onClose,
}) {
  return (
    <div className="lh-cp-gate-backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose?.() }}>
      <div className="lh-cp-gate-dialog" role="dialog" aria-modal="true" aria-label="Kiểm tra trước khi sang bài tiếp theo">
        <header className="lh-cp-gate-header">
          <div>
            <h3>{nextLessonTitle ? 'Kiểm tra nhanh trước khi sang bài tiếp theo' : 'Kiểm tra hoàn thành khóa học'}</h3>
            {nextLessonTitle ? <small>Bài tiếp theo: {nextLessonTitle}</small> : null}
          </div>
          <button type="button" className="lh-cp-gate-close" aria-label="Đóng" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <CourseCheckpointTab
          lessonId={lessonId}
          lessonTitle={lessonTitle}
          sessionId={sessionId}
          onCompleteLesson={onPassed}
        />

        <footer className="lh-cp-gate-footer">
          <button type="button" className="lh-btn-secondary" onClick={onClose}>Quay lại video</button>
          {onSkip ? (
            <button type="button" className="lh-btn-secondary" onClick={onSkip}>Bỏ qua, sang bài tiếp theo →</button>
          ) : null}
        </footer>
      </div>
    </div>
  )
}
