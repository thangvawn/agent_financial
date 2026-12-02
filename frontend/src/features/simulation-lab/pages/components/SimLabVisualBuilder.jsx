import { VISUAL_MODELS } from '../../utils/visualBacktest'

const FIELDS = {
  fast: ['EMA nhanh (phiên)', 2, 199],
  slow: ['EMA chậm (phiên)', 3, 200],
  rsi: ['Chu kỳ RSI', 2, 100],
  oversold: ['Ngưỡng quá bán', 1, 99],
  overbought: ['Ngưỡng quá mua', 1, 99],
  band: ['Chu kỳ Bollinger', 3, 200],
  multiple: ['Hệ số độ lệch chuẩn', 0.1, 10, 0.1],
  take: ['Chốt lời (%)', 0.1, 100, 0.1],
  stop: ['Cắt lỗ (%)', 0.1, 100, 0.1],
  trailing: ['Dừng lỗ từ đỉnh (%)', 0.1, 100, 0.1],
  size: ['Tỷ trọng mỗi lệnh (%)', 1, 100, 1],
}
const SIGNAL_FIELDS = {
  ema_cross: ['fast', 'slow'],
  rsi_reversion: ['rsi', 'oversold', 'overbought'],
  bb_breakout: ['band', 'multiple'],
}

export default function SimLabVisualBuilder({ model, onModel, values, onValues, code, onCode }) {
  const numberField = (key) => {
    const [label, min, max, step = 1] = FIELDS[key]
    return (
      <label key={key}>
        {label}
        <input
          type="number"
          required
          min={min}
          max={max}
          step={step}
          value={values[key]}
          onChange={(e) => onValues({ ...values, [key]: e.target.value })}
        />
      </label>
    )
  }
  return (
    <div className="backtest-rules">
      <label>
        Mô hình tín hiệu
        <select value={model} onChange={(e) => onModel(e.target.value)}>
          <option value="current">Mã Quanta đang chọn</option>
          {Object.entries(VISUAL_MODELS).map(([id, label]) => (
            <option value={id} key={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {model === 'current' ? (
        <details>
          <summary>Chỉnh sửa mã Quanta</summary>
          <textarea
            aria-label="Quy tắc Quanta"
            spellCheck={false}
            value={code}
            onChange={(e) => onCode(e.target.value)}
          />
        </details>
      ) : (
        <>
          <p className="bt-model-note">{model === 'ema_cross'
            ? 'Mua khi EMA nhanh cắt lên EMA chậm và khối lượng vượt 1,2 lần trung bình 20 phiên.'
            : model === 'rsi_reversion' ? 'Mua khi RSI xuống dưới ngưỡng quá bán. Thoát khi RSI vượt ngưỡng quá mua hoặc chạm điều kiện quản trị vị thế.'
            : 'Mua khi giá đóng cửa vượt dải Bollinger trên.'}</p>
          <div className="backtest-rule-fields">{SIGNAL_FIELDS[model].map(numberField)}</div>
          <h4 className="bt-rule-heading">Quản trị vị thế</h4>
          <div className="backtest-rule-fields">{['size', 'take', 'stop', 'trailing'].map(numberField)}</div>
        </>
      )}
    </div>
  )
}
