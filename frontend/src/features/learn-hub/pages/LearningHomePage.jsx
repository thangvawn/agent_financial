import { resolveLearningTarget } from '../content/newsLessonLinks'
import { useAccountId } from '../../../shared/auth/accountContext'
import { useEffect, useMemo, useState } from 'react'

import { useCourseProgress } from '../hooks/useCourseProgress'
import { DEMO_COURSES, getAllLessons, filterCourses, normalizeDbCourse } from '../content/courseCatalogData'
import { useCourseBookmarks } from '../hooks/useCourseBookmarks'
import { fetchLearningCatalog } from '../services/learningApi'
import { BookReaderWorkspace } from './BookReaderWorkspace'
import { toReadableBook } from './bookSource'
import DocumentLibrary from './DocumentLibrary'
import PersonalLibrary from './PersonalLibrary'
import UploadDocumentDialog from './UploadDocumentDialog'
import {usePersonalLibrary} from '../hooks/usePersonalLibrary'
import {resolveBookSource} from './bookSource'
import CourseCard from './CourseCard'
import CoursePlayerPage from './CoursePlayerPage'
import CourseSectionHeader from './CourseSectionHeader'
import ResearchHub from '../research/ResearchHub'
import LearningTopControls from './LearningTopControls'
import { LEARN_SUBTABS } from '../content/learnSubTabs'
import { AgentRunPanel } from '../../../shared/agentic/AgentRunPanel'
import SpecialistChat from '../../../shared/agentic/SpecialistChat'
import './learn-hub.css'
import './learn-hub-catalog.css'
import './learn-subtabs.css'

export default function LearningHomePage({ sessionId, onBack, initialSubTab = 'courses', initialSearch = '' }) {
  const accountId = useAccountId()
  const progress = useCourseProgress(accountId, sessionId)
  const [activeSubTab, setActiveSubTab] = useState(() => LEARN_SUBTABS.find(tab => tab.id === (new URLSearchParams(window.location.search).get('tab') || initialSubTab))?.id ?? 'courses')
  const [catalogId, setCatalogId] = useState(() => new URLSearchParams(window.location.search).get('catalogPaper'))
  function openTab(tab, paperId = null) {
    setActiveSubTab(tab)
    setCatalogId(paperId)
    const url = new URL(window.location.href)
    url.searchParams.set('tab', tab)
    url.searchParams.delete('paper')
    if (paperId) url.searchParams.set('catalogPaper', paperId)
    else url.searchParams.delete('catalogPaper')
    if (tab !== 'research') url.searchParams.delete('settings')
    window.history[paperId ? 'pushState' : 'replaceState'](window.history.state, '', url.pathname + url.search + url.hash)
  }
  useEffect(() => {
    const restore = () => {
      const params = new URLSearchParams(window.location.search)
      setActiveSubTab(LEARN_SUBTABS.find(tab => tab.id === params.get('tab'))?.id || 'courses')
      setCatalogId(params.get('catalogPaper'))
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  const [search, setSearch] = useState(initialSearch)
  const [difficulty, setDifficulty] = useState('all')
  const [sortBy, setSortBy] = useState('latest')
  const [deepLink, setDeepLink] = useState(() => resolveLearningTarget(window.location.search))
  const [activeCourseId, setActiveCourseId] = useState(() => resolveLearningTarget(window.location.search)?.course.course_id || null)
  const [activeBook, setActiveBook] = useState(null)
  const [activeRunId, setActiveRunId] = useState(null)
  const [activeRunStatus, setActiveRunStatus] = useState(null)
  const [dbCourses, setDbCourses] = useState([])
  const [showUpload,setShowUpload]=useState(false)
  const library=usePersonalLibrary(sessionId)
  function openBook(book) {
    const saved=library.items.find(item=>item.id===book.library_id || item.source_url===resolveBookSource(book).sourceUrl)
    setActiveBook(saved?{...book,library_id:saved.id,libraryItem:saved}:book)
  }

  const { bookmarks, toggleBookmark } = useCourseBookmarks(accountId)

  useEffect(() => {
    let cancelled = false
    fetchLearningCatalog('course', { limit: 100 })
      .then((res) => {
        if (cancelled) return
        if (Array.isArray(res?.items) && res.items.length > 0) {
          const normalized = res.items.map(normalizeDbCourse)
          setDbCourses(normalized)
        } else {
          setDbCourses(DEMO_COURSES)
        }
      })
      .catch(() => { if (!cancelled) setDbCourses(DEMO_COURSES) })
    return () => { cancelled = true }
  }, [])

  const allCourses = dbCourses.length > 0 ? dbCourses : DEMO_COURSES

  const filteredCourses = useMemo(() => {
    let list = filterCourses(allCourses, { search, difficulty })
    if (sortBy === 'bookmarked') {
      list = [...list].sort((a, b) => {
        const aBm = bookmarks.includes(a.course_id) ? 1 : 0
        const bBm = bookmarks.includes(b.course_id) ? 1 : 0
        return bBm - aBm
      })
    } else if (sortBy === 'lessons') {
      list = [...list].sort((a, b) => (b.lesson_count || 0) - (a.lesson_count || 0))
    } else if (sortBy === 'duration') {
      list = [...list].sort((a, b) => {
        const getHours = (str) => parseFloat(String(str || '0').replace(',', '.')) || 0
        return getHours(b.total_duration) - getHours(a.total_duration)
      })
    }
    return list
  }, [allCourses, search, difficulty, sortBy, bookmarks])

  const selectedCourse = useMemo(
    () => (activeCourseId ? allCourses.find((c) => (c.course_id === activeCourseId || c.external_id === activeCourseId)) || null : null),
    [activeCourseId, allCourses]
  )

  if (!sessionId) {
    return (
      <section className="lh-shell lh-shell--center">
        <div className="lh-empty-card">
          <h1>Cần đăng nhập</h1>
          <p>Learn Hub cần session để mở thư viện khóa học.</p>
          {onBack ? <button type="button" className="lhc-btn lhc-btn--primary" onClick={onBack}>Về trang chủ</button> : null}
        </div>
      </section>
    )
  }

  if (activeCourseId) {
    return <CoursePlayerPage key={`${activeCourseId}:${deepLink?.lesson.lesson_id || ''}`} courseId={activeCourseId}
      course={selectedCourse || deepLink?.course} initialLessonId={deepLink?.lesson.lesson_id} sessionId={sessionId} progress={progress}
      onBack={() => { setActiveCourseId(null); setDeepLink(null); window.history.replaceState(window.history.state, '', window.location.pathname) }} />
  }

  function renderHub(content) {
    return <><section className="lh-shell" data-domain="learn_hub" data-subtab={activeSubTab} hidden={Boolean(activeBook)}>
      <LearningTopControls
        activeSubTab={activeSubTab}
        onSubTabChange={value => openTab(value)}
        search={search}
        onSearchChange={setSearch}
        difficulty={difficulty}
        onDifficultyChange={setDifficulty}
      />

      {activeRunId && (
        <div className="lh-agent-panel-container">
          <AgentRunPanel runId={activeRunId} status={activeRunStatus} onCancel={() => { setActiveRunId(null); setActiveRunStatus(null) }} />
        </div>
      )}

      <div className="lh-body" key={activeSubTab} id={'lh-panel-' + activeSubTab} role="tabpanel" aria-labelledby={'lh-tab-' + activeSubTab}>
        {content}
      </div>
      {showUpload && <UploadDocumentDialog onClose={()=>setShowUpload(false)} onUpload={library.upload} onAdded={()=>openTab('shelf')}/>}
      <SpecialistChat
        bubbleOnly
        key={sessionId} agent="learn" sessionId={sessionId} caption={selectedCourse?.title || 'Học viện Northstar'}
        context={{ subtab: activeSubTab, course_id: activeCourseId || '', courses: allCourses.slice(0, 30).map((c) => ({ title: c.title, difficulty: c.difficulty, lesson_count: c.lesson_count, instructor: c.instructor, description: String(c.description || '').slice(0, 120) })) }}
      />
    </section>
    {activeBook && <BookReaderWorkspace key={`${accountId}:${activeBook.library_id || activeBook.book_id || activeBook.paper_id}`} book={toReadableBook(activeBook)} sessionId={sessionId} library={library} onClose={() => setActiveBook(null)} />}
    </>
  }

  return renderHub(<>
        {activeSubTab === 'courses' ? (
          <div className="lh-catalog-container">
            {null}
            <CourseSectionHeader count={filteredCourses.length} sortBy={sortBy} onSortChange={setSortBy} />
            {filteredCourses.length === 0 ? (
              <div className="lh-empty-state">
                <p>Không tìm thấy khóa học nào phù hợp với bộ lọc hiện tại.</p>
                <button type="button" className="lh-reset-filter-btn" onClick={() => { setSearch(''); setDifficulty('all'); setSortBy('latest') }}>
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              <div className="lhc-grid">
                {filteredCourses.map((course) => (
                  <CourseCard
                    key={course.course_id}
                    course={course}
                    progress={{ pct: 100 * getAllLessons(course).filter(lesson => progress.completed.has(lesson.lesson_id)).length / (course.lesson_count || 1) }}
                    onClick={() => {
                      setActiveCourseId(course.course_id)
                      const params = new URLSearchParams({ course: course.external_id || course.course_id })
                      window.history.replaceState(window.history.state, '', window.location.pathname + '?' + params)
                    }}
                    isBookmarked={bookmarks.includes(course.course_id)}
                    onToggleBookmark={toggleBookmark}
                  />
                ))}
              </div>
            )}
          </div>
        ) : null}

        {activeSubTab === 'docs' ? (
          <div className="lh-catalog-container">
            <DocumentLibrary onTranslatePaper={paper => openTab('research', paper.paper_id)} onOpenBook={openBook} onUpload={()=>setShowUpload(true)} library={library} onShowShelf={()=>openTab('shelf')} />
          </div>
        ) : null}

        {activeSubTab === 'research' && <ResearchHub key={sessionId} sessionId={sessionId} catalogId={catalogId}
          onCloseCatalog={() => openTab('research')} />}
        {activeSubTab === 'shelf' && <div className="lh-catalog-container"><PersonalLibrary library={library} onOpenBook={openBook} onUpload={()=>setShowUpload(true)} onBrowse={()=>openTab('docs')}/></div>}

  </>)
}
