import { useState } from 'react'
import { X } from 'lucide-react'
import { compileStrategy } from '../../utils/quantaStrategy'
import { extractQuantaParams, updateQuantaParamInCode } from '../../utils/quantaParamParser'

export default function SimLabAiCopilotModal({ code, bars = [], metrics, onClose, onApplyOptimizedCode }) {
  const [error, setError] = useState('')
  let validation = ''
  try {
    const strategy = compileStrategy(code, bars)
    validation = bars.length > strategy.warmup
      ? `Cú pháp hợp lệ trên ${bars.length} nến (cần ${strategy.warmup + 1} nến khởi tạo).`
      : `Cần tối thiểu ${strategy.warmup + 1} nến lịch sử.`
  } catch (reason) {
    validation = reason.message
  }

  const trendParams = extractQuantaParams(code).filter((p) => ['fast_len', 'slow_len', 'fast_period', 'slow_period'].includes(p.name))
  function applyExample() {
    try {
      let candidate = code
      for (const p of trendParams) candidate = updateQuantaParamInCode(candidate, p.name, Math.min(p.max, Math.max(p.min, Math.round(p.value * 1.2))))
      compileStrategy(candidate, bars)
      onApplyOptimizedCode(candidate)
    } catch (reason) {
      setError(reason.message)
    }
  }

  return (
    <div className="simlab-modal-backdrop" onClick={onClose}>
      <section className="pt-modal" role="dialog" aria-modal="true" aria-labelledby="copilot-title" onClick={(e) => e.stopPropagation()}>
        <div className="pt-modal-head">
          <h3 id="copilot-title">Kiểm tra chiến lược & Tham số</h3>
          <button type="button" className="pt-modal-close" aria-label="Đóng trợ lý" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="pt-modal-body">
          <p>Kiểm tra cú pháp cục bộ trước khi chạy mô phỏng. Thay đổi gợi ý chỉ mang tính thử nghiệm tham số.</p>
          <p role="status">{validation}</p>
          {metrics && (
            <p>
              Kết quả hiện tại: {metrics.total_trades} lệnh đã đóng · Lợi nhuận {metrics.total_return.toFixed(2)}% · Sharpe{' '}
              {metrics.sharpe == null ? '—' : metrics.sharpe.toFixed(2)}.
            </p>
          )}
          {trendParams.length > 0 && (
            <>
              <p>Thử nới chu kỳ EMA thêm khoảng 20% trong giới hạn tham số rồi chạy lại để đối chiếu.</p>
              <button type="button" className="pt-btn-primary" onClick={applyExample}>Áp dụng chu kỳ dài hơn</button>
            </>
          )}
          {error && <p className="pt-error-strip" role="alert">{error}</p>}
        </div>
      </section>
    </div>
  )
}
