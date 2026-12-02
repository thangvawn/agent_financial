import { figures, pageName, anchorAt } from './report-data.js'

const prefix = 'northstar:report:FPT:2025:630f61f6:'
const get = id => document.getElementById(id)
const noteList = new Map()
const drafts = new Map()
const fmt = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })
let active = null
let persistent = true

function restore(value) {
  const record = JSON.parse(value)
  if (!record || typeof record.text !== 'string') return null
  const { page, y, key } = record.anchor || {}
  if (!Number.isInteger(page) || page < 1 || page > 73 || !Number.isFinite(y) || y < 0 || y > 1) return null
  const anchor = figures.find(f => f.key === key && f.page === page) ||
    (key === page + ':page' ? pageAnchor(page) : anchorAt(page, y))
  return {anchor, text: record.text.slice(0, 8000), time: Number(record.time) || 0}
}
export function pageAnchor(page) {
  return {page, y: .11, key: page + ':page', label: 'Ghi chú cho cả trang'}
}
function hydrate() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k?.startsWith(prefix)) continue
      try {
        const record = restore(localStorage.getItem(k))
        if (record && k === prefix + 'note:' + record.anchor.key) noteList.set(record.anchor.key, record)
        if (record && k === prefix + 'draft:' + record.anchor.key) drafts.set(record.anchor.key, record)
      } catch { /* An unreadable entry does not affect the other notes. */ }
    }
  } catch { persistent = false }
}
function writeRecord(kind, key, value) {
  try {
    if (value) localStorage.setItem(prefix + kind + ':' + key, JSON.stringify(value))
    else localStorage.removeItem(prefix + kind + ':' + key)
    persistent = true
  } catch { persistent = false }
}
export function savedAnchors(page) {
  return [...noteList.values()].filter(n => n.anchor.page === page).map(n => n.anchor)
}
function where(anchor) {
  return pageName(anchor.page) + (anchor.code ? ' · Mã ' + anchor.code : '')
}
function showList(onJump) {
  const parent = get('entries')
  parent.replaceChildren()
  get('count').textContent = String(noteList.size)
  if (!noteList.size) {
    const hint = document.createElement('p')
    hint.className = 'empty'
    hint.textContent = 'Ghi chú đã lưu sẽ đưa bạn trở lại đúng dòng trên bản gốc.'
    parent.append(hint)
    return
  }
  for (const record of [...noteList.values()].sort((a,b) => b.time-a.time)) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'entry'
    const pos = document.createElement('span')
    pos.textContent = where(record.anchor) + ' ↗'
    const title = document.createElement('strong')
    title.textContent = record.anchor.label
    const content = document.createElement('small')
    content.textContent = record.text
    btn.append(pos, title, content)
    btn.addEventListener('click', () => onJump(record.anchor))
    parent.append(btn)
  }
}

export function showNote(anchor) {
  active = anchor
  get('location').textContent = where(anchor)
  get('quote').textContent = anchor.label
  const values = get('values')
  values.replaceChildren()
  values.hidden = !anchor.code
  if (anchor.code) {
    for (const [year, value] of [[2025,anchor.current],[2024,anchor.previous]]) {
      const group = document.createElement('div')
      const label = document.createElement('span')
      label.textContent = year + ' · tỷ đồng'
      const number = document.createElement('b')
      number.textContent = fmt.format(value/1e9).replace('-', '−')
      group.append(label, number)
      values.append(group)
    }
  }
  const saved = noteList.get(anchor.key)?.text || ''
  const draft = drafts.get(anchor.key)
  get('body-text').value = draft ? draft.text : saved
  get('save').disabled = !get('body-text').value.trim() || saved === get('body-text').value.trim()
  get('save-status').textContent = !persistent ? 'Bộ nhớ trình duyệt chưa khả dụng.' :
    draft ? 'Bản nháp' : saved ? 'Đã lưu trên máy' : ''
}

export function bindNotes({onJump, onSave}) {
  hydrate()
  showList(onJump)
  get('body-text').addEventListener('input', event => {
    if (!active) return
    const text = event.target.value
    const original = noteList.get(active.key)?.text || ''
    if (text === original) {
      drafts.delete(active.key)
      writeRecord('draft', active.key, null)
    } else {
      const record = {anchor: active, text, time: Date.now()}
      drafts.set(active.key, record)
      writeRecord('draft', active.key, record)
    }
    get('save').disabled = !text.trim() || text.trim() === original
    get('save-status').textContent = !persistent ? 'Bản nháp chỉ giữ trong phiên.' : drafts.has(active.key) ? 'Bản nháp' : ''
  })
  get('note-form').addEventListener('submit', event => {
    event.preventDefault()
    const text = get('body-text').value.trim()
    if (!active || !text) return
    const record = {anchor: active, text, time: Date.now()}
    noteList.set(active.key, record)
    writeRecord('note', active.key, record)
    if (persistent) {
      drafts.delete(active.key)
      writeRecord('draft', active.key, null)
    }
    showNote(active)
    if (!persistent) get('save-status').textContent = 'Chỉ lưu trong phiên này.'
    showList(onJump)
    onSave()
  })
}
