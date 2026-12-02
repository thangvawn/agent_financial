import { QUANTA_SECTIONS } from '../content/quantaCurriculumData'
import { WIKI_FUNCTION_GROUPS, WIKI_NAMESPACES } from '../content/quantaWikiData'

const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ','d').trim()
const wikiGroups = [
  ...WIKI_FUNCTION_GROUPS.map(group => ({ ...group, title: group.title.replace(/^Hàm:\s*/, '') })),
  { id: 'namespaces', title: 'Nhóm dữ liệu (namespace)', items: WIKI_NAMESPACES.map(ns => ns.name) },
]

export default function QuantaDocsHome({ section, search, onClear, onSelect }) {
  const term = normalize(search)
  const wiki = section === 'wiki'
  const cards = (wiki ? wikiGroups : QUANTA_SECTIONS).map(group => {
    const matchesGroup = normalize(group.title).includes(term)
    const entries = wiki ? group.items.filter(name => matchesGroup || normalize(name).includes(term))
      : group.lessons.filter(lesson => matchesGroup || normalize(lesson.title + ' ' + lesson.subtitle).includes(term))
    if (!entries.length) return null
    return <section key={group.id} className="lh-topic-card">
      <header><h3>{group.title}</h3><small>{entries.length} {wiki ? 'mục' : 'bài'}</small></header>
      {wiki ? <div className="lh-function-list">{entries.map(name =>
        <button type="button" key={name} onClick={() => onSelect(name)}>{name}</button>)}</div> :
        <ul>{entries.map(lesson => <li key={lesson.slug}><button type="button" onClick={() => onSelect(lesson.slug)}>
          <span>{lesson.title}</span><small>{lesson.estimated_min} phút</small></button></li>)}</ul>}
    </section>
  }).filter(Boolean)
  return cards.length ? <div className="lh-topic-grid">{cards}</div> :
    <div className="pl-empty"><h3>Không có kết quả phù hợp</h3><button type="button" className="lhc-btn lhc-btn--outline" onClick={onClear}>Xóa tìm kiếm</button></div>
}
