import { formatAge, formatTimestamp, freshnessLabel } from '../../utils/terminalFormatters'

export default function StatusBar({ topics, timestamp, source, freshness, ageSeconds }) {
  const fresh = topics.filter((topic) => topic.freshness === 'fresh').length
  const degraded = topics.filter((topic) => topic.freshness === 'degraded').length
  const stale = topics.filter((topic) => topic.freshness === 'stale').length
  const overall = freshness || (stale ? 'stale' : degraded ? 'degraded' : 'fresh')
  return (
    <footer className="gt-status-bar">
      <span className="gt-status-bar__seg">
        <span className={`gt-trust__topic-dot ${overall}`} />
        <b>FEEDS</b> {fresh} fresh · {degraded} degraded · {stale} stale
      </span>
      <span className="gt-status-bar__seg"><b>SOURCE</b> {source || 'datahub'}</span>
      <span className="gt-status-bar__seg"><b>QUOTE</b> {freshnessLabel(freshness)}{Number.isFinite(Number(ageSeconds)) ? ` · ${formatAge(ageSeconds)}` : ''}</span>
      <span className="gt-status-bar__seg"><b>MODE</b> education-first</span>
      <span className="gt-status-bar__spacer" />
      <span className="gt-status-bar__seg">{formatTimestamp(timestamp)}</span>
    </footer>
  )
}

