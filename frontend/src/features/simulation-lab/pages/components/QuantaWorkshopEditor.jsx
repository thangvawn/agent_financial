import { useRef, useState } from 'react'
import { Check, Code2, Copy } from 'lucide-react'
import { QUANTA_STRATEGY_PRESETS } from '../../content/quantaStrategyPresets'

export default function QuantaWorkshopEditor({ code, onChange, onApplyPreset, onRunBacktest, previewReady, previewError, hasFeed }) {
  const gutter = useRef(null)
  const [copied, setCopied] = useState(false)
  const lineCount = (code || '').split('\n').length

  function handleCopy() {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }).catch(() => {})
  }

  const statusLabel = !hasFeed ? 'Chờ dữ liệu' : previewError ? 'Lỗi xem trước' : previewReady ? 'Hợp lệ' : 'Đang kiểm tra…'
  const statusClass = hasFeed && previewError ? 'is-warning' : previewReady ? 'is-valid' : ''

  return (
    <div className="simlab-editor-box">
      <div className="simlab-editor-toolbar">
        <div className="simlab-editor-title">
          <Code2 size={14} />
          <span>Quanta DSL</span>
          <span className={`simlab-status-badge ${statusClass}`} title={previewError || statusLabel}>
            {statusLabel}
          </span>
        </div>

        <div className="simlab-editor-actions">
          <select
            className="simlab-preset-select"
            aria-label="Chọn mẫu chiến lược"
            onChange={(e) => {
              const selected = QUANTA_STRATEGY_PRESETS.find((p) => p.id === e.target.value)
              if (selected) onApplyPreset(selected)
            }}
            defaultValue=""
          >
            <option value="" disabled>Mẫu chiến lược…</option>
            {QUANTA_STRATEGY_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>{preset.name}</option>
            ))}
          </select>

          <button type="button" onClick={handleCopy} className="simlab-btn-tool" title="Sao chép mã">
            {copied ? <Check size={13} /> : <Copy size={13} />}
          </button>
        </div>
      </div>

      <div className="simlab-editor-workspace">
        <div ref={gutter} className="simlab-editor-lines" aria-hidden="true">
          {Array.from({ length: lineCount }, (_, i) => i + 1).join('\n')}
        </div>

        <textarea
          aria-label="Mã Quanta DSL"
          wrap="off"
          onScroll={event => { if (gutter.current) gutter.current.scrollTop = event.currentTarget.scrollTop }}
          value={code}
          onChange={(e) => onChange(e.target.value)}
          className="simlab-editor-textarea"
          spellCheck={false}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault()
              if (onRunBacktest) onRunBacktest()
            }
          }}
          placeholder="Viết mã Quanta DSL tại đây..."
        />
      </div>

      <div className="simlab-editor-statusbar">
        <span>{lineCount} dòng</span>
        <span><kbd className="pt-kbd">Ctrl+↵</kbd> Chạy</span>
      </div>
    </div>
  )
}
