import { Award, Calendar, ExternalLink, FileText, Languages, User } from 'lucide-react'
import { formatTopicLabel, paperTranslationLabel } from '../content/paperCatalogData'
import AddToShelfButton from './AddToShelfButton'
import { resolveBookSource, safeBookUrl } from './bookSource'

export default function PaperCard({ paper, onViewDetail, onOpenBook, library, onTranslatePaper }) {
  const isArxiv = paper.source === 'arxiv'
  const isFed = paper.source?.includes('fed')
  const isNber = paper.source === 'nber'
  const pdfHref = safeBookUrl(paper.pdf_url)
  const originHref = safeBookUrl(paper.url)

  const badgeClass = isArxiv
    ? 'lh-paper-badge--arxiv'
    : isFed
      ? 'lh-paper-badge--fed'
      : isNber
        ? 'lh-paper-badge--nber'
        : 'lh-paper-badge--default'

  return (
    <article className="lh-paper-card" data-paper-id={paper.paper_id}>
      <div className="lh-paper-card__header">
        <div className="lh-paper-card__badges">
          <span className={`lh-paper-badge ${badgeClass}`}>{paper.source_label}</span>
          {paper.citation_count > 0 ? (
            <span className="lh-paper-cite-pill" title="Số lượt trích dẫn">
              <Award size={11} />
              {paper.citation_count}
            </span>
          ) : null}
        </div>
        {paper.date && <div className="lh-paper-card__date" title="Ngày công bố">
          <Calendar size={12} />
          <span>{paper.date}</span>
        </div>}
      </div>

      <h3 className="lh-paper-card__title" title={paper.title}>
        {paper.title}
      </h3>

      {paper.author && <div className="lh-paper-card__authors">
        <User size={13} className="lh-paper-card__author-icon" />
        <span className="lh-paper-card__author-text" title={paper.author}>{paper.author}</span>
      </div>}

      {paper.summary && <p className="lh-paper-card__abstract">{paper.summary}</p>}

      {paper.topics && paper.topics.length > 0 ? (
        <div className="lh-paper-card__topics">
          {paper.topics.slice(0, 3).map((topic) => (
            <span key={topic} className="lh-paper-topic-tag">
              {formatTopicLabel(topic)}
            </span>
          ))}
        </div>
      ) : null}

      <div className="lh-paper-card__actions">
        {onTranslatePaper && (
          <button type="button" className="lhc-btn lhc-btn--primary" onClick={() => onTranslatePaper(paper)}
            title={paper.translation_source ? undefined : 'Chọn bản PDF mà bạn có quyền sử dụng trong Research Hub'}>
            <Languages size={14} />
            {paperTranslationLabel(paper)}
          </button>
        )}
        {pdfHref && (resolveBookSource(paper).canCheck ? (
          <button type="button" className="lhc-btn lhc-btn--outline" onClick={() => onOpenBook?.(paper)}>
            <FileText size={13} /> Đọc PDF
          </button>
        ) : (
          <a className="lhc-btn lhc-btn--outline" href={pdfHref} target="_blank" rel="noreferrer">
            <ExternalLink size={13} /> Mở PDF tại nguồn
          </a>
        ))}
        <button type="button" className="lhc-btn lhc-btn--outline" onClick={() => onViewDetail?.(paper)}>
          {paper.summary ? 'Tóm tắt' : 'Chi tiết'}
        </button>

        {originHref ? (
          <a className="lhc-btn lhc-btn--ghost" href={originHref} target="_blank" rel="noreferrer" title="Đến trang xuất bản chính thức">
            <ExternalLink size={13} />
          </a>
        ) : null}
        <AddToShelfButton book={paper} library={library} compact />
      </div>
    </article>
  )
}
