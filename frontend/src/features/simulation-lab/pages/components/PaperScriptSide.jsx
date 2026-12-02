import { Play, Trash2 } from 'lucide-react'
import { QUANTA_STRATEGY_PRESETS } from '../../content/quantaStrategyPresets'

export default function PaperScriptSide({
  code, setCode, result, error, onRunOverlay, onClearOverlay, onOpenStudio,
}) {
  const m = result?.metrics
  return (
    <div className="pt-script-side">
      <div className="pt-script-controls">
        <select
          aria-label="Chọn mẫu chiến lược chạy trên biểu đồ"
          className="simlab-preset-select"
          value=""
          onChange={(e) => {
            const found = QUANTA_STRATEGY_PRESETS.find((p) => p.id === e.target.value)
            if (found) setCode(found.code)
          }}
        >
          <option value="" disabled>Mẫu Quanta…</option>
          {QUANTA_STRATEGY_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button type="button" className="pt-script-run" onClick={onRunOverlay}>
          <Play size={12} /> Chạy lên chart
        </button>
        {result && (
          <button type="button" className="pt-tool" title="Gỡ tín hiệu khỏi biểu đồ" aria-label="Gỡ tín hiệu khỏi biểu đồ" onClick={onClearOverlay}>
            <Trash2 size={13} />
          </button>
        )}
      </div>

      <textarea
        aria-label="Quanta Script trên biểu đồ"
        className="pt-script-textarea"
        spellCheck={false}
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />

      {error && <p className="paper-loss" role="alert">{error}</p>}

      {m && (
        <div className="pt-script-summary">
          <div><span>Lợi nhuận</span><strong className={m.totalReturnPct >= 0 ? 'is-up' : 'is-dn'}>{m.totalReturnPct >= 0 ? '+' : ''}{m.totalReturnPct?.toFixed(2)}%</strong></div>
          <div><span>Win rate</span><strong>{m.winRate?.toFixed(1)}% ({m.totalTrades})</strong></div>
          <div><span>Sharpe</span><strong>{m.sharpeRatio?.toFixed(2) ?? '—'}</strong></div>
          <div><span>Max DD</span><strong className="is-dn">-{Math.abs(m.maxDrawdown || 0).toFixed(2)}%</strong></div>
        </div>
      )}

      <button type="button" className="pt-btn-ghost" onClick={onOpenStudio}>
        Mở Quanta Studio đầy đủ
      </button>
    </div>
  )
}
