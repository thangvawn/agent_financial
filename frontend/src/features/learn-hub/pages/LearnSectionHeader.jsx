export default function LearnSectionHeader({ title, description, count, children }) {
  return <header className="lh-section-head">
    <div>
      <div className="lh-courses-header__left">
        <h2 className="lh-courses-header__title">{title}</h2>
        {count != null && <span className="lh-courses-header__badge">{count}</span>}
      </div>
      {description && <p>{description}</p>}
    </div>
    {children && <div className="lh-section-actions">{children}</div>}
  </header>
}
