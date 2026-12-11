import { useEffect, useRef } from 'react'
import { Calendar, ExternalLink, FileText, Languages, User, X } from 'lucide-react'
import { formatTopicLabel, paperTranslationLabel } from '../content/paperCatalogData'
import { resolveBookSource, safeBookUrl } from './bookSource'

export default function PaperDetailModal({ paper, onClose, onOpenBook, onTranslatePaper }) {
  const dialogRef = useRef(null)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !paper) return
    dialog.showModal()
    return () => dialog.close()
  }, [paper])
  if (!paper) return null
  const originHref = safeBookUrl(paper.url)
  return (
    <dialog ref={dialogRef} className="lh-modal lh-modal-dialog--paper" aria-labelledby="paper-modal-title"
      onCancel={onClose} onClick={event => {
        if (event.target !== event.currentTarget) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose()
      }}>
      <div className="lh-modal__header">
        <div className="lh-paper-card__badges">
          <span className="lh-paper-badge">{paper.source_label}</span>
          {paper.category && <span className="lh-paper-badge lh-paper-badge--cat">{paper.category}</span>}
        </div>
        <button type="button" className="lh-modal__close" onClick={onClose} aria-label="Đóng"><X size={18} /></button>
      </div>

      <div className="lh-modal__body">
        <h2 id="paper-modal-title" className="lh-paper-modal__title">{paper.title}</h2>
        <div className="lh-paper-modal__meta-grid">
          <div><User size={14} aria-hidden="true" /> <strong>Tác giả</strong><p>{paper.author || 'Chưa có thông tin'}</p></div>
          <div><Calendar size={14} aria-hidden="true" /> <strong>Ngày công bố</strong><p>{paper.date || 'Chưa có thông tin'}</p></div>
        </div>
        {safeBookUrl(paper.license) && <p><a href={safeBookUrl(paper.license)} target="_blank" rel="noreferrer">Giấy phép của bài nghiên cứu</a></p>}
        {paper.synopsis_vi && (
          <section><h4>Tóm lược tiếng Việt</h4><p>{paper.synopsis_vi}</p></section>
        )}
        {(!paper.synopsis_vi || (paper.abstract && paper.abstract !== paper.synopsis_vi)) && (
          <section>
            <h4>Tóm tắt nghiên cứu (Abstract)</h4>
            <div className="lh-paper-modal__abstract-box"><p>{paper.abstract || 'Nguồn chưa cung cấp tóm tắt.'}</p></div>
          </section>
        )}
        {paper.topics.length > 0 && (
          <div className="lh-paper-card__topics" aria-label="Chủ đề liên quan">
            {paper.topics.map(topic => <span key={topic} className="lh-paper-topic-tag">{formatTopicLabel(topic)}</span>)}
          </div>
        )}
        {!paper.translation_source && onTranslatePaper && (
          <p>Bạn có thể dịch bài này bằng cách tải lên bản PDF mà bạn có quyền sử dụng.</p>
        )}
      </div>

      <div className="lh-modal__footer">
        {onTranslatePaper && (
          <button type="button" className="lhc-btn lhc-btn--primary" onClick={() => { onClose(); onTranslatePaper(paper) }}>
            <Languages size={15} /> {paperTranslationLabel(paper)}
          </button>
        )}
        {safeBookUrl(paper.pdf_url) && (resolveBookSource(paper).canCheck ? (
          <button type="button" className="lhc-btn lhc-btn--outline" onClick={() => { onClose(); onOpenBook?.(paper) }}>
            <FileText size={15} /> Mở toàn văn PDF
          </button>
        ) : (
          <a className="lhc-btn lhc-btn--outline" href={safeBookUrl(paper.pdf_url)} target="_blank" rel="noreferrer">
            <ExternalLink size={15} /> Mở PDF tại nguồn
          </a>
        ))}
        {originHref && (
          <a className="lhc-btn lhc-btn--outline" href={originHref} target="_blank" rel="noreferrer">
            <ExternalLink size={15} /> Trang xuất bản gốc
          </a>
        )}
      </div>
    </dialog>
  )
}
