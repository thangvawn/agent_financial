import { formatNewsTime } from '../../utils/terminalFormatters'

export default function InstrumentNews({ items, onOpenNews }) {
  return (
    <section className="gt-card">
      <div className="gt-card__head">
        <h2 className="gt-card__title">Market news</h2>
        <button type="button" className="gt-card__action" onClick={onOpenNews}>Open News Desk →</button>
      </div>
      {items.length ? (
        items.slice(0, 6).map((item) => (
          <article key={item.article_id || `${item.time}-${item.headline}`} className="gt-news__row">
            <time className="gt-news__time">{item.time || formatNewsTime(item.published_at)}</time>
            <div className="gt-news__body">
              <p>{item.headline}</p>
              <div className="gt-news__chips">
                {item.category ? <span className="gt-news__chip">{item.category}</span> : null}
                {item.sentiment ? <span className={`gt-news__chip sentiment-${item.sentiment}`}>{item.sentiment}</span> : null}
                {item.impact ? <span className="gt-news__chip">{item.impact} impact</span> : null}
              </div>
            </div>
            <span className="gt-news__source">{item.source}</span>
          </article>
        ))
      ) : (
        <p className="gt-news__empty">News feed chưa có dữ liệu. Hệ thống dùng cache khi RSS producer chạy thành công.</p>
      )}
    </section>
  )
}

