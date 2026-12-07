import { ArrowLeft, ArrowRight, CheckCircle2, ExternalLink } from 'lucide-react'

export default function CourseLessonCard({
  course,
  activeLesson,
  activeIndex,
  totalLessons,
  isCompleted,
  isYouTube,
  prevLesson,
  nextLesson,
  onSelectLesson,
  onMarkComplete,
  onRequestAdvance,
}) {
  return (
    <div className="lhp-lesson-card">
      <div className="lhp-lesson-card__top">
        <div className="lhp-lesson-card__heading">
          <div className="lhp-lesson-card__badges">
            <span className="lhp-lesson-info__num">Bài {activeIndex + 1}/{totalLessons}</span>
            {activeLesson?.duration ? <span className="lhp-lesson-dur-chip">{activeLesson.duration}</span> : null}
          </div>
          <h2 className="lhp-lesson-info__title">{activeLesson?.title}</h2>
        </div>
        <div className="lhp-lesson-info__actions">
          {prevLesson ? (
            <button type="button" className="lhc-btn lhc-btn--outline" onClick={() => onSelectLesson(prevLesson.lesson_id)}>
              <ArrowLeft size={14} />Bài trước
            </button>
          ) : null}
          {isYouTube && activeLesson?.video_url ? (
            <a className="lhc-btn lhc-btn--outline" href={activeLesson.video_url} target="_blank" rel="noreferrer">
              <ExternalLink size={14} />YouTube
            </a>
          ) : null}
          {!isCompleted ? (
            <button type="button" className="lhc-btn lhc-btn--outline" onClick={onMarkComplete}>Đánh dấu hoàn thành</button>
          ) : (
            <span className="lhp-lesson-done-badge"><CheckCircle2 size={14} />Đã hoàn thành</span>
          )}
          {nextLesson ? (
            <button type="button" className="lhc-btn lhc-btn--primary" onClick={() => onRequestAdvance(nextLesson.lesson_id)}>
              Bài tiếp theo<ArrowRight size={14} />
            </button>
          ) : !isCompleted ? (
            <button type="button" className="lhc-btn lhc-btn--primary" onClick={() => onRequestAdvance('__finish__')}>
              Kiểm tra hoàn thành<ArrowRight size={14} />
            </button>
          ) : null}
        </div>
      </div>
      <div className="lhp-course-meta">
        <p>{course.description}</p>
        <div className="lhp-course-meta__stats">
          {activeLesson?.video_url && <span>Nguồn <a href={activeLesson.video_url} target="_blank" rel="noreferrer">{isYouTube ? 'YouTube' : 'Video gốc'}</a></span>}
          <span>Giảng viên: <strong>{course.instructor}</strong></span>
          <span>Độ khó: <strong>{course.difficulty}</strong></span>
          <span>Thời lượng: <strong>{course.total_duration}</strong></span>
        </div>
      </div>
    </div>
  )
}
