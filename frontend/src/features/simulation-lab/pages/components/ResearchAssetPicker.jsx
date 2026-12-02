import { useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { RESEARCH_ASSETS } from '../../content/simulationTickers'

function normalize(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd').trim()
}

export default function ResearchAssetPicker({value, onChange, disabled}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const toggle = useRef(null)
  const matches = Object.entries(RESEARCH_ASSETS).filter(([code,name]) =>
    normalize(name + ' ' + code).includes(normalize(query)))
  function close() {
    setOpen(false)
    setQuery('')
    toggle.current?.focus()
  }
  return <div className="aq-asset" onBlur={e=>{
    if (!e.currentTarget.contains(e.relatedTarget)) { setOpen(false); setQuery('') }
  }} onKeyDown={e=>{
    if (open && e.key === 'Escape') { e.preventDefault(); close() }
  }}>
    <span id="aq-asset-label">Mã cổ phiếu</span>
    <button className="aq-asset-toggle" type="button" ref={toggle} disabled={disabled} aria-expanded={open}
      aria-labelledby="aq-asset-label aq-asset-value" onClick={()=>{setQuery('');setOpen(!open)}}>
      <span id="aq-asset-value">{RESEARCH_ASSETS[value]} · {value}</span><ChevronDown size={14}/>
    </button>
    {open && <div className="aq-asset-menu">
      <input type="search" autoFocus placeholder="Tìm tên công ty hoặc mã" aria-label="Tìm tên công ty hoặc mã"
        value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
          if (e.key === 'Enter') {
            e.preventDefault()
            if (matches.length === 1) { onChange(matches[0][0]); close() }
          }
          if (e.key === 'ArrowDown') { e.preventDefault(); e.currentTarget.nextElementSibling?.querySelector('button')?.focus() }
        }}/>
      <div role="group" aria-label="Gợi ý cổ phiếu">{matches.map(([code,name])=>
        <button type="button" key={code} aria-pressed={value===code} onClick={()=>{onChange(code);close()}}>
          <span>{name}</span><small>{code}</small>{value===code && <Check size={13}/>}
        </button>)}</div>
      {!matches.length && <p role="status">Chưa có mã phù hợp.</p>}
    </div>}
  </div>
}
