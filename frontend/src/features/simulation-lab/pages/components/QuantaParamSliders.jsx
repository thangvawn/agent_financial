import { useMemo } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { extractQuantaParams, updateQuantaParamInCode } from '../../utils/quantaParamParser'

export default function QuantaParamSliders({ code, onChangeCode, onReset }) {
  const schema = useMemo(() => extractQuantaParams(code), [code])

  if (schema.length === 0) {
    return (
      <div className="quanta-param-sliders empty">
        <div className="sliders-header">
          <span className="sliders-title"><SlidersHorizontal size={13} /> Tham số động</span>
        </div>
        <p className="sliders-empty-msg">
          Chưa tìm thấy tham số trong khối <code>params:</code>. Cú pháp: <code>fast_len = 20 in [5..100]</code>
        </p>
      </div>
    )
  }

  const handleSliderChange = (name, val) => {
    if (onChangeCode) onChangeCode(updateQuantaParamInCode(code, name, val))
  }

  return (
    <div className="quanta-param-sliders">
      <div className="sliders-header">
        <div className="sliders-title">
          <SlidersHorizontal size={13} />
          <span>Tham số động</span>
          <span className="sliders-badge">{schema.length}</span>
        </div>
        {onReset && (
          <button type="button" onClick={onReset} className="reset-code-btn">
            Khôi phục
          </button>
        )}
      </div>

      <div className="sliders-grid">
        {schema.map((p) => {
          const step = p.unit === 'pct' ? 0.5 : 1
          return (
            <div key={p.name} className="slider-item">
              <div className="slider-label-row">
                <span className="slider-param-name">{p.name}</span>
                <span className="slider-param-val">
                  {p.value} {p.unit === 'pct' ? '%' : p.unit}
                </span>
              </div>
              <div className="slider-control-row">
                <span className="slider-bound">{p.min}</span>
                <input
                  type="range"
                  aria-label={`Tham số ${p.name}`}
                  min={p.min}
                  max={p.max}
                  step={step}
                  value={p.value}
                  onChange={(e) => handleSliderChange(p.name, parseFloat(e.target.value))}
                  className="slider-input"
                />
                <span className="slider-bound">{p.max}</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
