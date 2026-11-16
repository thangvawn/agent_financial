import { useState } from 'react'

export default function TrustFeedCard({ trust, topics }) {
  const [open, setOpen] = useState(false)
  return (
    <section className={`gt-card gt-trust ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="gt-trust__toggle"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span>Trust layer · {topics.length} feeds</span>
        <span className="gt-trust__chevron">›</span>
      </button>
      {open ? (
        <div className="gt-trust__body">
          {trust?.what_this_is ? (
            <div className="gt-trust__section">
              <h4>What this is</h4>
              <p>{trust.what_this_is}</p>
            </div>
          ) : null}
          {trust?.what_this_is_not ? (
            <div className="gt-trust__section">
              <h4>What this is not</h4>
              <p>{trust.what_this_is_not}</p>
            </div>
          ) : null}
          <div className="gt-trust__section">
            <h4>DataHub feeds</h4>
            <div className="gt-trust__topics">
              {topics.slice(0, 6).map((topic) => (
                <div key={topic.topic} className="gt-trust__topic">
                  <span><span className={`gt-trust__topic-dot ${topic.freshness || 'stale'}`} />{topic.topic}</span>
                  <b>{topic.freshness}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}

