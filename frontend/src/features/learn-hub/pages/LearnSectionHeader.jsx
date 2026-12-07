export default function LearnSectionHeader({ title, count, children }) {
  return <header className="lh-section-head">
    <div>
      <div className="lh-courses-header__left">
        <h2 className="lh-courses-header__title">{title}</h2>
        {count != null && <span className="lh-courses-header__badge">{count}</span>}
      </div>
    </div>
    {children && <div className="lh-section-actions">{children}</div>}
  </header>
}
