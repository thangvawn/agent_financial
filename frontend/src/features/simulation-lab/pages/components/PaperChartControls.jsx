import { useEffect, useRef, useState } from 'react'
import { Activity, CandlestickChart, Check, ChevronDown, Crosshair, Focus, History, PencilRuler, Redo2, ScanLine, Trash2, Undo2, X } from 'lucide-react'
import { drawingTools } from '../../utils/paperDrawings'
import { studies } from '../../utils/paperStudies'
import { toolIcons } from '../../utils/paperToolIcons'

export default function PaperChartControls({
  tool, choose, shapes, remove, undo, redo, canUndo, canRedo, canPickLimit,
  active, toggle, line, toggleLine, fit, replayActive, onToggleReplay, replayBarSlot,
}) {
  const [menu, setMenu] = useState('')
  const container = useRef(null)
  const trigger = useRef(null)

  useEffect(() => {
    if (!menu) return undefined
    const outside = (e) => { if (!container.current?.contains(e.target)) setMenu('') }
    const key = (e) => { if (e.key === 'Escape') { setMenu(''); trigger.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', key) }
  }, [menu])

  const open = (name, event) => { trigger.current = event.currentTarget; setMenu(menu === name ? '' : name) }
  const select = (id) => { choose(id); setMenu(''); trigger.current?.focus() }

  return (
    <div className="pt-analysis" ref={container}>
      <div className="pt-analysis-controls">
        <button type="button" aria-expanded={menu === 'draw'} onClick={(e) => open('draw', e)}><PencilRuler /> Vẽ <ChevronDown /></button>
        <button type="button" aria-expanded={menu === 'studies'} onClick={(e) => open('studies', e)}><Activity /> Chỉ báo {active.length > 0 && <b>{active.length}</b>}<ChevronDown /></button>
        <i />
        <button type="button" title="Chuyển nến hoặc đường" aria-label="Chuyển nến hoặc đường" onClick={toggleLine}><CandlestickChart />{line ? 'Đường' : 'Nến'}</button>
        {onToggleReplay && (
          <button type="button" aria-pressed={replayActive} onClick={onToggleReplay} title="Tua lại diễn biến từng nến">
            <History /> Replay
          </button>
        )}
        <span className="pt-analysis-spacer" />
        <button type="button" title="Hoàn tác nét vẽ" aria-label="Hoàn tác nét vẽ" onClick={undo} disabled={!canUndo}><Undo2 /></button>
        <button type="button" title="Làm lại nét vẽ" aria-label="Làm lại nét vẽ" onClick={redo} disabled={!canRedo}><Redo2 /></button>
        <button type="button" title="Xem toàn bộ nến" aria-label="Xem toàn bộ nến" onClick={fit}><Focus /></button>
      </div>

      {replayBarSlot}

      {menu && (
        <section className="pt-palette" aria-label={menu === 'draw' ? 'Công cụ vẽ' : 'Chỉ báo kỹ thuật'}>
          <header>
            <strong>{menu === 'draw' ? 'Công cụ vẽ' : 'Chỉ báo kỹ thuật'}</strong>
            <button type="button" aria-label="Đóng danh sách" onClick={() => { setMenu(''); trigger.current?.focus() }}><X /></button>
          </header>
          {menu === 'studies' ? studies.map(({ id, label, detail }) => (
            <button type="button" className="pt-study-option" key={id} aria-pressed={active.includes(id)} onClick={() => toggle(id)}>
              <span><strong>{label}</strong><small>{detail}</small></span>
              <span className="pt-check">{active.includes(id) && <Check />}</span>
            </button>
          )) : (
            <>
              {[{ id: 'cross', label: 'Chữ thập', icon: Crosshair }, ...drawingTools, ...(canPickLimit ? [{ id: 'limit', label: 'Chọn giá LO trên biểu đồ', icon: ScanLine }] : [])].map(({ id, label, icon }) => {
                const Icon = icon || toolIcons[id]
                return <button type="button" key={id} aria-pressed={tool === id} onClick={() => select(id)}><Icon />{label}</button>
              })}
              {shapes.length > 0 && (
                <details>
                  <summary>Hình đã vẽ ({shapes.length})</summary>
                  {shapes.map((s, i) => (
                    <button type="button" key={s.id} aria-label={'Xóa hình ' + (i + 1)} onClick={() => remove(s.id)}>
                      <Trash2 />{s.text || drawingTools.find((t) => t.id === s.kind)?.label} · {i + 1}
                    </button>
                  ))}
                </details>
              )}
            </>
          )}
        </section>
      )}
    </div>
  )
}
