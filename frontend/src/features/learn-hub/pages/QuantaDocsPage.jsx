import { useRef, useState } from 'react'
import { Code2 } from 'lucide-react'
import LearnSectionHeader from './LearnSectionHeader'
import QuantaDocsHome from './QuantaDocsHome'
import QuantaLessonReader from './QuantaLessonReader'
import QuantaWikiReader from './QuantaWikiReader'
import QuantaStudioModal from './QuantaStudioModal'
import './quanta-docs.css'

export default function QuantaDocsPage() {
  const [section, setSection] = useState('curriculum')
  const [item, setItem] = useState('')
  const [studio, setStudio] = useState(false)
  const [search, setSearch] = useState('')
  const content = useRef(null)
  function openItem(id) {
    setItem(id)
    requestAnimationFrame(() => {
      content.current?.closest('.lh-body')?.scrollTo(0, 0)
      content.current?.focus({ preventScroll: true })
    })
  }
  function selectSection(next) {
    setSection(next)
    setItem('')
    setSearch('')
  }
  return <section className="lh-quanta" data-domain="quanta_docs">
    <LearnSectionHeader title="Quanta Docs" description="Học cách viết chỉ báo và chiến lược bằng Quanta, hoặc tra nhanh cú pháp của một hàm.">
      <button type="button" className="lhc-btn lhc-btn--outline" onClick={() => setStudio(true)}><Code2 size={16} /> Mở Studio</button>
    </LearnSectionHeader>
    <div className="lh-section-tools">
      <div className="lh-switch" role="group" aria-label="Nội dung Quanta">
        <button type="button" aria-pressed={section === 'curriculum'} onClick={() => selectSection('curriculum')}>Giáo trình</button>
        <button type="button" aria-pressed={section === 'wiki'} onClick={() => selectSection('wiki')}>Tra cứu hàm</button>
      </div>
      {!item && <input type="search" className="lh-sub-search" value={search} onChange={e=>setSearch(e.target.value)}
        aria-label="Tìm trong Quanta" placeholder={section === 'wiki' ? 'Tìm hàm, ví dụ: sma, rsi…' : 'Tìm bài học…'} />}
    </div>
    <div className="lh-quanta-content" ref={content} tabIndex={-1}>
      {!item ? <QuantaDocsHome section={section} search={search} onClear={() => setSearch('')} onSelect={openItem} /> :
        section === 'curriculum' ? <QuantaLessonReader key={item} lessonSlug={item} onSelectLesson={openItem} onGoHome={() => openItem('')} /> :
        <QuantaWikiReader key={item} fnName={item} onSelectFn={openItem} onGoHome={() => openItem('')} />}
    </div>
    <QuantaStudioModal isOpen={studio} onClose={() => setStudio(false)} />
  </section>
}
