import { Maximize2, Minimize2 } from 'lucide-react'
import { formatAge, formatTimestamp, freshnessHelp } from '../../utils/terminalFormatters'

export default function CompactSearchBar({
  inputRef,
  command,
  onCommandChange,
  onCommandSubmit,
  timestamp,
  freshness,
  ageSeconds,
  syncing,
  onRefresh,
  isFullscreen,
  onToggleFullscreen,
}) {
  const status = syncing ? 'syncing' : freshness || 'degraded'
  const statusLabel = syncing ? 'SYNC' : status === 'fresh' ? 'LIVE' : status === 'stale' ? 'STALE' : 'DEGRADED'

  return (
    <header className="gt-search-bar">
      <form className="gt-search-bar__form" onSubmit={onCommandSubmit}>
        <span className="gt-search-bar__icon" aria-hidden="true">⌕</span>
        <input
          ref={inputRef}
          aria-label="Tìm mã cổ phiếu"
          value={command}
          onChange={(event) => onCommandChange(event.target.value)}
          placeholder="Tìm mã cổ phiếu… (FPT, VCB, VNINDEX)"
        />
        <kbd className="gt-search-bar__kbd">⌘K</kbd>
      </form>
      <div className="gt-search-bar__status">
        <span className={`gt-search-bar__dot ${status} ${syncing ? 'is-syncing' : ''}`} aria-hidden="true" />
        <span className="gt-search-bar__live" title={freshnessHelp(freshness)}>{statusLabel}</span>
        <span>{formatTimestamp(timestamp)}</span>
        {Number.isFinite(Number(ageSeconds)) ? <span className="gt-search-bar__age">{formatAge(ageSeconds)}</span> : null}
        <button
          type="button"
          className="gt-search-bar__refresh"
          onClick={onRefresh}
          disabled={syncing}
          title="Làm mới dữ liệu"
          aria-label="Làm mới dữ liệu"
        >
          ↻
        </button>
        {onToggleFullscreen ? (
          <button
            type="button"
            className="gt-search-bar__refresh"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Thu nhỏ tab (ESC)' : 'Toàn màn hình tab'}
            aria-label={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {isFullscreen ? <Minimize2 size={13} strokeWidth={2} /> : <Maximize2 size={13} strokeWidth={2} />}
          </button>
        ) : null}
      </div>
    </header>
  )
}

