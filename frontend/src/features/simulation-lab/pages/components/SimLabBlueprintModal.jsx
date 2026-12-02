import { useState } from 'react'
import { Trash2, X } from 'lucide-react'
import { loadSavedBlueprints, saveBlueprint, deleteBlueprint } from '../../services/quantaBlueprintStorage'

export default function SimLabBlueprintModal({ isOpen, onClose, currentConfig, onLoadBlueprint, owner }) {
  return isOpen
    ? <OpenBlueprintModal onClose={onClose} currentConfig={currentConfig} onLoadBlueprint={onLoadBlueprint} owner={owner} />
    : null
}

function OpenBlueprintModal({ onClose, currentConfig, onLoadBlueprint, owner }) {
  const [blueprints, setBlueprints] = useState(() => loadSavedBlueprints(owner))
  const [strategyName, setStrategyName] = useState(() => `Chiến lược ${currentConfig?.ticker || 'FPT'}`)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [error, setError] = useState('')

  const handleSave = (e) => {
    e.preventDefault()
    if (!strategyName.trim()) return
    setError('')
    try {
      saveBlueprint({
        name: strategyName,
        ticker: currentConfig.ticker,
        period: currentConfig.period,
        interval: currentConfig.interval,
        code: currentConfig.code,
        params: currentConfig.params,
        metrics: currentConfig.metrics,
      }, owner)
    } catch (reason) {
      setError(reason.message)
      return
    }
    setBlueprints(loadSavedBlueprints(owner))
    setSaveSuccess(true)
    setTimeout(() => setSaveSuccess(false), 2000)
  }

  const handleDelete = (id) => {
    try { setBlueprints(deleteBlueprint(id, owner)); setError('') }
    catch (reason) { setError(reason.message) }
  }

  return (
    <div className="simlab-modal-backdrop" onClick={onClose}>
      <section className="pt-modal" role="dialog" aria-modal="true" aria-labelledby="bp-modal-title" onClick={(e) => e.stopPropagation()}>
        <div className="pt-modal-head">
          <div className="simlab-editor-title">
            <h3 id="bp-modal-title">Bản thiết kế chiến lược</h3>
            <span className="pt-modal-badge">{blueprints.length} bản lưu</span>
          </div>
          <button type="button" onClick={onClose} className="pt-modal-close" aria-label="Đóng">
            <X size={15} />
          </button>
        </div>

        <div className="pt-modal-body">
          {error && <p className="pt-error-strip" role="alert">{error}</p>}
          <form onSubmit={handleSave} className="pt-modal-form">
            <input
              type="text"
              value={strategyName}
              onChange={(e) => setStrategyName(e.target.value)}
              placeholder="Tên chiến lược cần lưu…"
              className="pt-modal-input"
            />
            <button type="submit" className="pt-btn-primary">
              {saveSuccess ? 'Đã lưu' : 'Lưu bản hiện tại'}
            </button>
          </form>

          {blueprints.length === 0 ? (
            <p className="tearsheet-empty">
              Chưa có chiến lược nào được lưu. Lưu cấu hình hiện tại để dùng lại bất cứ lúc nào.
            </p>
          ) : (
            <div className="pt-blueprint-list">
              {blueprints.map((bp) => (
                <div key={bp.id} className="pt-blueprint-row">
                  <div>
                    <div className="simlab-editor-title">
                      <span>{bp.name}</span>
                      <span className="pt-modal-badge">{bp.ticker} · {bp.interval} · {bp.period}</span>
                    </div>
                    <div className="simlab-signal-meta">
                      Lợi nhuận: <strong className="profit-text">+{bp.metrics.totalReturn}%</strong> ·
                      Sharpe: <strong>{bp.metrics.sharpe ?? '—'}</strong> ·
                      MDD: <strong className="loss-text">{bp.metrics.maxDrawdown}%</strong>
                    </div>
                  </div>
                  <div className="simlab-editor-actions">
                    <button type="button" onClick={() => { onLoadBlueprint(bp); onClose() }} className="pt-btn-ghost">
                      Tải vào Lab
                    </button>
                    <button type="button" onClick={() => handleDelete(bp.id)} className="pt-modal-close" title="Xóa bản lưu" aria-label="Xóa bản lưu">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
