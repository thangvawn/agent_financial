import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, PanelRight } from 'lucide-react'

import {
  findCourseById,
  findLessonIndex,
  getAllLessons,
  isYouTubeUrl,
  toYouTubeEmbed,
} from '../content/courseCatalogData'
import CourseCheckpointGate from '../components/CourseCheckpointGate'
import CourseLessonCard from './CourseLessonCard'
import CourseVideoPlayer from './CourseVideoPlayer'
import VideoLearningAgentPanel from './VideoLearningAgentPanel'
import LessonSidebar from './LessonSidebar'
import SpecialistChat from '../../../shared/agentic/SpecialistChat'
import './course-player-layout.css'

export default function CoursePlayerPage({ courseId, course: initialCourse, initialLessonId, sessionId, progress, onBack }) {
  const course = initialCourse || findCourseById(courseId)
  const allLessons = course ? getAllLessons(course) : []
  const [activeLessonId, setActiveLessonId] = useState(() => allLessons.find(lesson => lesson.lesson_id === initialLessonId)?.lesson_id || allLessons[0]?.lesson_id || '')
  const { completed: completedSet, mark: markComplete } = progress
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [videoErrorLesson, setVideoErrorLesson] = useState(null)
  const [pendingNextId, setPendingNextId] = useState(null)

  const selectLesson = (lessonId) => {
    setPendingNextId(null)
    setActiveLessonId(lessonId)
    const params = new URLSearchParams({ course: course.external_id || course.course_id, lesson: lessonId })
    window.history.replaceState(window.history.state, '', window.location.pathname + '?' + params)
  }
  const videoRef = useRef(null)

  const activeLesson = allLessons.find((l) => l.lesson_id === activeLessonId) || allLessons[0]
  const activeIndex = findLessonIndex(course, activeLessonId)
  const isYouTube = isYouTubeUrl(activeLesson?.video_url)
  const youtubeEmbed = toYouTubeEmbed(activeLesson?.video_url)

  useEffect(() => {
    if (!isYouTube && videoRef.current) {
      videoRef.current.load()
      videoRef.current.play().catch(() => {})
    }
  }, [activeLessonId, isYouTube])

  const prevLesson = activeIndex > 0 ? allLessons[activeIndex - 1] : null
  const nextLesson = activeIndex >= 0 && activeIndex + 1 < allLessons.length ? allLessons[activeIndex + 1] : null
  const doneCount = allLessons.filter((l) => completedSet.has(l.lesson_id)).length
  const progressPct = allLessons.length ? Math.round((doneCount / allLessons.length) * 100) : 0

  const requestAdvance = (nextLessonId) => {
    if (completedSet.has(activeLessonId) && nextLessonId && nextLessonId !== '__finish__') {
      selectLesson(nextLessonId)
      return
    }
    videoRef.current?.pause?.()
    setPendingNextId(nextLessonId || '__finish__')
  }

  const handleVideoEnded = () => {
    if (nextLesson && !completedSet.has(activeLessonId)) {
      requestAdvance(nextLesson.lesson_id)
      return
    }
    markComplete(activeLessonId)
    if (nextLesson) {
      selectLesson(nextLesson.lesson_id)
    }
  }

  if (!course) {
    return (
      <section className="lh-shell lh-shell--center">
        <div className="lh-empty-card">
          <h1>Không tìm thấy khóa học</h1>
          <button type="button" className="lhc-btn lhc-btn--primary" onClick={onBack}>Quay lại</button>
        </div>
      </section>
    )
  }

  return (
    <section className="lhp-shell" data-domain="learn_hub">
      <header className="lhp-header">
        <button type="button" className="lhp-back" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>Khóa học</span>
        </button>
        <h1 className="lhp-header__title">{course.title}</h1>
        <div className="lhp-header__progress" title={`Tiến độ ${progressPct}%`}>
          <div className="lhp-header__progress-bar"><span className="lhp-header__progress-fill" style={{ width: `${progressPct}%` }} /></div>
          <span>{doneCount}/{allLessons.length} bài</span>
        </div>
        <button type="button" className="lhp-sidebar-toggle" aria-pressed={sidebarOpen} onClick={() => setSidebarOpen((v) => !v)}>
          <PanelRight size={15} />
          <span>Mục lục</span>
        </button>
      </header>

      {progress.warning && <p role="status">{progress.warning} <button type="button" onClick={progress.retry}>Thử lại</button></p>}
      <div className={`lhp-workspace ${sidebarOpen ? '' : 'lhp-workspace--no-sidebar'}`}>
        <div className="lhp-main">
          <div className="lhp-stage">
            <CourseVideoPlayer
              activeLessonId={activeLessonId}
              activeLesson={activeLesson}
              courseTitle={course.title}
              isYouTube={isYouTube}
              youtubeEmbed={youtubeEmbed}
              videoError={videoErrorLesson === activeLessonId}
              videoRef={videoRef}
              onVideoEnded={handleVideoEnded}
              onVideoError={() => setVideoErrorLesson(activeLessonId)}
            />

            <CourseLessonCard
              course={course}
              activeLesson={activeLesson}
              activeIndex={activeIndex}
              totalLessons={allLessons.length}
              isCompleted={completedSet.has(activeLessonId)}
              isYouTube={isYouTube}
              prevLesson={prevLesson}
              nextLesson={nextLesson}
              onSelectLesson={selectLesson}
              onMarkComplete={() => markComplete(activeLessonId)}
              onRequestAdvance={requestAdvance}
            />
            <details key={activeLessonId} className="lhp-lesson-card">
              <summary>Hỏi về nội dung bài học</summary>
              <VideoLearningAgentPanel lessonId={activeLessonId} lesson={activeLesson} sessionId={sessionId} />
            </details>
          </div>
        </div>

        {sidebarOpen ? (
          <LessonSidebar
            course={course}
            activeLessonId={activeLessonId}
            completedSet={completedSet}
            onSelectLesson={selectLesson}
            onClose={() => setSidebarOpen(false)}
          />
        ) : null}
      </div>
      {pendingNextId ? (
        <CourseCheckpointGate
          lessonId={activeLessonId}
          lessonTitle={activeLesson?.title}
          nextLessonTitle={pendingNextId !== '__finish__' ? nextLesson?.title : ''}
          sessionId={sessionId}
          onPassed={() => {
            const target = pendingNextId
            markComplete(activeLessonId)
            setPendingNextId(null)
            if (target && target !== '__finish__') selectLesson(target)
          }}
          onSkip={pendingNextId !== '__finish__' ? () => {
            const target = pendingNextId
            setPendingNextId(null)
            selectLesson(target)
          } : undefined}
          onClose={() => setPendingNextId(null)}
        />
      ) : null}
      <SpecialistChat key={sessionId} bubbleOnly agent="learn" sessionId={sessionId} caption={activeLesson?.title || course.title || 'Học viện Northstar'} context={{ subtab: 'courses', course_id: courseId || '', lesson_id: activeLessonId || '', topic: activeLesson?.title || course.title || '' }} />
    </section>
  )
}
