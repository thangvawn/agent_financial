import { Award, Calendar, ExternalLink, FileText, Sparkles, User } from 'lucide-react'
import { formatTopicLabel } from '../content/paperCatalogData'
import AddToShelfButton from './AddToShelfButton'
import { safeBookUrl } from './bookSource'

export default function PaperCard({ paper, onViewDetail, onOpenBook, library }) {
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
    <article className="lh-paper-card">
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
        <div className="lh-paper-card__date" title="Ngày công bố">
          <Calendar size={12} />
          <span>{paper.date}</span>
        </div>
      </div>

      <h3 className="lh-paper-card__title" title={paper.title}>
        {paper.title}
      </h3>

      <div className="lh-paper-card__authors">
        <User size={13} className="lh-paper-card__author-icon" />
        <span className="lh-paper-card__author-text">{paper.author}</span>
      </div>

      <p className="lh-paper-card__abstract">
        {paper.abstract || paper.summary}
      </p>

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
        {pdfHref ? (
          <button type="button" className="lhc-btn lhc-btn--primary" onClick={() => onOpenBook?.(paper)}>
            <FileText size={13} />
            <span>Đọc PDF</span>
          </button>
        ) : (
          <button type="button" className="lhc-btn lhc-btn--primary" onClick={() => onViewDetail?.(paper)}>
            <Sparkles size={13} />
            <span>Xem chi tiết</span>
          </button>
        )}

        <button type="button" className="lhc-btn lhc-btn--outline" onClick={() => onViewDetail?.(paper)}>
          Tóm tắt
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
