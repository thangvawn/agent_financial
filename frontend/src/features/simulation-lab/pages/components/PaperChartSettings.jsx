import { useId, useLayoutEffect, useRef } from 'react'
import { CandlestickChart, ChartLine, RotateCcw, Settings2, X } from 'lucide-react'
import '../styles/paper-chart-settings.css'

function Switch({ label, checked, disabled, onChange }) {
  return (
    <label className="pt-setting-switch">
      {label}
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}

function Choice({ label, value, options, onChange }) {
  const name = useId()
  return (
    <fieldset className="pt-setting-choice">
      <legend>{label}</legend>
      <div>
        {options.map(([id, text, Icon]) => (
          <label key={id}>
            <input name={name} type="radio" value={id} checked={value === id} onChange={() => onChange(id)} />
            <span>{Icon && <Icon aria-hidden="true" />}{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default function PaperChartSettings({ id, anchorRef, preferences: prefs, updatePreferences, resetPreferences, close }) {
  const panel = useRef(null)
  const dismiss = useRef(null)
  useLayoutEffect(() => {
    const element = panel.current
    const anchor = anchorRef.current
    const position = () => {
      const bounds = anchor.getBoundingClientRect()
      const left = Math.min(Math.max(8, bounds.right - element.offsetWidth), window.innerWidth - element.offsetWidth - 8)
      element.style.setProperty('--settings-left', left + 'px')
      element.style.setProperty('--settings-top', Math.max(8, Math.min(bounds.bottom + 5, window.innerHeight - element.offsetHeight - 8)) + 'px')
    }
    element.showPopover?.()
    position()
    dismiss.current.focus({ preventScroll: true })
    const observer = new ResizeObserver(position)
    observer.observe(element)
    observer.observe(anchor.parentElement)
    window.addEventListener('resize', position)
    document.addEventListener('scroll', position, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      document.removeEventListener('scroll', position, true)
      element.hidePopover?.()
    }
  }, [anchorRef])

  const update = (field) => (value) => updatePreferences({ [field]: value })

  return (
    <section className="pt-chart-settings" popover="manual" id={id} ref={panel} role="dialog" aria-labelledby={id + '-heading'}>
      <header>
        <strong id={id + '-heading'}><Settings2 aria-hidden="true" /> Cài đặt biểu đồ</strong>
        <button ref={dismiss} type="button" aria-label="Đóng cài đặt biểu đồ" onClick={close}><X /></button>
      </header>
      <div className="pt-settings-body">
        <section>
          <h3>Hiển thị</h3>
          <Choice label="Kiểu biểu đồ" value={prefs.style} options={[['candles', 'Nến', CandlestickChart], ['line', 'Đường', ChartLine]]} onChange={update('style')} />
          <Switch label="Bóng nến" checked={prefs.wicks} disabled={prefs.style !== 'candles'} onChange={update('wicks')} />
          <Switch label="Đường lưới" checked={prefs.grid} onChange={update('grid')} />
          <Switch label="Mã chứng khoán nền" checked={prefs.watermark} onChange={update('watermark')} />
        </section>
        <section>
          <h3>Điều khiển</h3>
          <Choice label="Khung nhìn khi mở" value={prefs.openView} options={[['recent', 'Gần nhất'], ['all', 'Toàn bộ']]} onChange={update('openView')} />
          <Choice label="Con trỏ chữ thập" value={prefs.crosshair} options={[['normal', 'Tự do'], ['magnet', 'Bám giá']]} onChange={update('crosshair')} />
          <Switch label="Thu phóng mượt" checked={prefs.smoothZoom} onChange={update('smoothZoom')} />
          <Switch label="Quán tính khi kéo" checked={prefs.momentum} onChange={update('momentum')} />
        </section>
      </div>
      <footer>
        <button type="button" onClick={resetPreferences}><RotateCcw /> Khôi phục mặc định</button>
        <button type="button" onClick={close}>Xong</button>
      </footer>
    </section>
  )
}
