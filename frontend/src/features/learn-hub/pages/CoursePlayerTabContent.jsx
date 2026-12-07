import CourseCheckpointTab from '../components/CourseCheckpointTab'
import CoursePracticeBridge from './components/CoursePracticeBridge'

export default function CoursePlayerTabContent({
  activeTab,
  course,
  activeLesson,
  activeLessonId,
  sessionId,
  completedSet,
  allLessons,
  onCompleteCheckpoint,
}) {
  return (
    <div
      id={`lhp-panel-${activeTab}`}
      className="lhp-tab-content"
      role="tabpanel"
      aria-labelledby={`lhp-tab-${activeTab}`}
    >
      {activeTab === 'checkpoint' ? (
        <CourseCheckpointTab
          lessonId={activeLessonId}
          lessonTitle={activeLesson?.title}
          sessionId={sessionId}
          onCompleteLesson={onCompleteCheckpoint}
        />
      ) : null}

      {activeTab === 'overview' ? (
        <div className="lhp-overview">
          <h3>Về khóa học</h3>
          <p>{course.description}</p>
          <div className="lhp-overview__meta">
            <span>Giảng viên: <strong>{course.instructor}</strong></span>
            <span>Độ khó: <strong>{course.difficulty}</strong></span>
            <span>Thời lượng: <strong>{course.total_duration}</strong></span>
          </div>
          <h3>Tiến độ</h3>
          <div className="lhp-overview__progress">
            <div className="lhc-card__progress-bar lhp-overview__bar">
              <div
                className="lhc-card__progress-fill"
                style={{ width: `${allLessons.length ? (completedSet.size / allLessons.length) * 100 : 0}%` }}
              />
            </div>
            <span>{completedSet.size}/{allLessons.length} bài đã hoàn thành</span>
          </div>
          <CoursePracticeBridge course={course} activeLesson={activeLesson} />
        </div>
      ) : null}
    </div>
  )
}
