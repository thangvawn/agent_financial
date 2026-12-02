'use strict'

// VND from FPT's audited consolidated statements, printed pages 9 and 10.
// The Vietnamese filing includes three cover pages before printed page 1.
const filing = 'https://fpt.com/api/media/20260319_fpt_bctc_hop_nhat_nam_2025_da_kiem_toan_0159f59257.pdf'
const rows = {
  profit: {
    label: 'Lợi nhuận sau thuế', code: '60', page: 9,
    amounts: [9427422530444, 11232339450734],
    detail: 'Lợi nhuận của toàn tập đoàn sau thuế, gồm phần thuộc cổ đông công ty mẹ và cổ đông không kiểm soát.',
    question: 'Phần tăng lợi nhuận đi cùng thay đổi nào trong dòng tiền kinh doanh?',
  },
  cash: {
    label: 'Dòng tiền kinh doanh', code: '20', page: 10,
    amounts: [11703777188868, 10136043915911],
    detail: 'Tiền thuần từ hoạt động kinh doanh trong cả năm, sau các điều chỉnh vốn lưu động, lãi vay đã trả và thuế đã nộp.',
    question: 'Khoản điều chỉnh nào thay đổi nhiều nhất so với năm trước?',
  },
  receivables: {
    label: 'Tăng các khoản phải thu', code: '09', page: 10,
    amounts: [-1913663012505, -2874821969471],
    detail: 'Phải thu tăng làm giảm dòng tiền kinh doanh thêm 961 tỷ đồng so với năm 2024.',
    question: 'Phải thu tăng do quy mô kinh doanh hay do thời gian thu tiền kéo dài?',
  },
  tax: {
    label: 'Thuế TNDN đã nộp', code: '15', page: 10,
    amounts: [-1209921507569, -2238070257305],
    detail: 'Số tiền chi nộp thuế năm 2025 tăng khoảng 1.028 tỷ đồng so với năm trước.',
    question: 'Khoản thuế đã nộp thuộc nghĩa vụ của kỳ nào?',
  },
  payables: {
    label: 'Tăng các khoản phải trả', code: '11', page: 10,
    amounts: [2875571263689, 2556427255416],
    detail: 'Phải trả tăng đóng góp dương vào dòng tiền ở cả hai năm. Năm 2025, mức đóng góp thấp hơn khoảng 319 tỷ đồng.',
    question: 'Thời hạn thanh toán với nhà cung cấp đã thay đổi thế nào?',
  },
}
const conversion = { label: 'Dòng tiền trên 100 đồng lợi nhuận' }
const drivers = ['receivables', 'tax', 'payables']
const byId = id => document.getElementById(id)
const vn = digits => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: digits })
const billions = v => vn(0).format(v / 1e9).replace('-', '−')
const exactBillions = v => vn(1).format(v / 1e9).replace('-', '−')
const ratios = rows.cash.amounts.map((amount, i) => amount / rows.profit.amounts[i] * 100)
const panel = byId('inspector')
const sheet = byId('sheet')
const narrow = window.matchMedia('(max-width: 920px)')
const storageKey = 'northstar:evidence-desk:FPT:2025:audited:v1'
let selected = 'receivables'
let returnFocus = null
let storageFailed = false

function readNote() {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey)) || {}
    return {
      observation: typeof raw.observation === 'string' ? raw.observation : '',
      followup: typeof raw.followup === 'string' ? raw.followup : '',
      clips: [...new Set(Array.isArray(raw.clips) ? raw.clips : [])].filter(key => Object.hasOwn(rows, key) || key === 'ratio'),
    }
  } catch {
    storageFailed = true
    return { observation: '', followup: '', clips: [] }
  }
}
const note = readNote()

function saveNote() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(note))
    storageFailed = false
    byId('save-state').textContent = 'Đã lưu trên thiết bị này.'
  } catch {
    storageFailed = true
    byId('save-state').textContent = 'Trình duyệt chưa lưu được. Hãy sao chép nhận định trước khi đóng.'
  }
}

function renderPlot() {
  const scale = 14000
  const grid = [0, 4000, 8000, 12000].map(tick =>
    '<div class="gridline" aria-hidden="true" style="bottom:' + tick / scale * 100 + '%"><span>' + vn(0).format(tick) + '</span></div>').join('')
  const groups = [2024, 2025].map((year, i) => {
    const bars = ['profit', 'cash'].map(key => {
      const row = rows[key]
      const value = row.amounts[i]
      const label = row.label + ' ' + year + ', ' + exactBillions(value) + ' tỷ đồng. Xem nguồn'
      return '<button type="button" class="bar ' + key + '" data-source="' + key + '" style="height:' +
        (value / 1e9 / scale * 100) + '%" aria-label="' + label + '" title="' + label + '"><span>' +
        billions(value) + '</span></button>'
    }).join('')
    return '<div class="year-group">' + bars + '<b>' + year + '</b></div>'
  }).join('')
  byId('plot').innerHTML = grid + '<div class="groups">' + groups + '</div>'
}

function renderLedger() {
  byId('drivers').innerHTML = drivers.map(key => {
    const r = rows[key]
    return '<tr data-driver="' + key + '"><th scope="row"><button class="driver" type="button" data-source="' +
      key + '">' + r.label + '<small>Mã ' + r.code + '</small></button></th><td>' + billions(r.amounts[0]) +
      '</td><td>' + billions(r.amounts[1]) + '</td><td>' + billions(r.amounts[1] - r.amounts[0]) + '</td></tr>'
  }).join('')
}

function pageLink(page, label) {
  return '<a class="pdf-link" target="_blank" rel="noreferrer" href="' + filing + '#page=' + (page + 3) + '">' + label + ' ↗</a>'
}

function excerpt(row) {
  const keys = row.page === 9 ? ['profit'] : ['receivables', 'payables', 'tax', 'cash']
  const body = keys.map(key => {
    const r = rows[key]
    return '<tr class="' + (key === selected ? 'marked' : '') + '"><td>' + r.code + ' · ' + r.label +
      '</td><td>' + billions(r.amounts[1]) + '</td><td>' + billions(r.amounts[0]) + '</td></tr>'
  }).join('')
  return '<div class="paper-mat"><div class="paper"><div class="docmeta">CÔNG TY CỔ PHẦN FPT</div><h3>' +
    (row.page === 9 ? 'Kết quả hoạt động kinh doanh' : 'Lưu chuyển tiền tệ hợp nhất') +
    '</h3><table><caption class="sr">Trích số liệu, tỷ đồng</caption><thead><tr><th>Dòng báo cáo</th><th>2025</th><th>2024</th></tr></thead><tbody>' +
    body + '</tbody></table><footer><span>Trích số liệu · tỷ đồng</span><span>Trang ' + row.page + '</span></footer></div></div>'
}

function ratioMarkup() {
  const result = '<tr><th scope="row">Đồng / 100 đồng lãi</th>' + ratios.map(v => '<td>' + vn(1).format(v) + '</td>').join('') + '</tr>'
  const inputs = ['cash', 'profit'].map(key => '<tr><th scope="row">' + rows[key].label + '</th>' +
    rows[key].amounts.map(v => '<td>' + exactBillions(v) + '</td>').join('') + '</tr>').join('')
  return '<div class="eyebrow">CHỈ TIÊU TÍNH TOÁN</div><h2>' + conversion.label + '</h2>' +
    '<p class="lead">Lấy dòng tiền kinh doanh chia cho lợi nhuận sau thuế hợp nhất cùng năm, rồi nhân với 100.</p>' +
    '<table class="ratio-table"><thead><tr><th>Đầu vào · tỷ đồng</th><th>2024</th><th>2025</th></tr></thead><tbody>' +
    inputs + result + '</tbody></table>' + pageLink(9, 'Lợi nhuận · trang 9') + ' &nbsp; ' + pageLink(10, 'Dòng tiền · trang 10')
}

function renderSource() {
  const row = rows[selected]
  const content = selected === 'ratio' ? ratioMarkup() :
    '<div class="eyebrow">BCTC HỢP NHẤT / MÃ ' + row.code + '</div><h2>' + row.label + '</h2><p class="lead">' +
    row.detail + '</p>' + excerpt(row) + pageLink(row.page, 'Mở trang ' + row.page + ' trong PDF gốc')
  const question = row?.question || 'Chênh lệch này kéo dài qua nhiều kỳ hay chỉ xuất hiện trong năm 2025?'
  byId('source-pane').innerHTML = '<div class="pane">' + content + '<button type="button" class="attach" id="attach">' +
    (note.clips.includes(selected) ? 'Xem trong nhận định →' : '+ Gắn vào nhận định') +
    '</button><div class="prompt"><h3>Câu hỏi cần kiểm tra</h3><p>' + question + '</p></div></div>'
  document.querySelectorAll('[data-driver]').forEach(tr => {
    const active = tr.dataset.driver === selected
    tr.classList.toggle('selected', active)
    tr.querySelector('button').setAttribute('aria-pressed', String(active))
  })
}
function renderAttachments() {
  const parent = byId('attachments')
  if (!note.clips.length) {
    parent.innerHTML = '<p>Chọn một dòng số rồi bấm “Gắn vào nhận định”.</p>'
    return
  }
  parent.innerHTML = note.clips.map(key => {
    const item = key === 'ratio' ? conversion : rows[key]
    return '<div class="clip"><button type="button" data-source="' + key + '">' + item.label +
      (item.code ? ' · mã ' + item.code : '') + '</button><button type="button" data-remove="' + key +
      '" aria-label="Bỏ ' + item.label + ' khỏi nhận định">×</button></div>'
  }).join('')
}

function showPanel(tab, trigger) {
  const isNote = tab === 'note'
  byId('source-tab').setAttribute('aria-pressed', String(!isNote))
  byId('note-tab').setAttribute('aria-pressed', String(isNote))
  byId('source-pane').hidden = isNote
  byId('note-pane').hidden = !isNote
  if (narrow.matches && !sheet.open) {
    returnFocus = trigger
    sheet.append(panel)
    sheet.showModal()
  }
  if (isNote) {
    renderAttachments()
    byId('observation').focus({ preventScroll: true })
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('button')
  const source = button?.dataset.source || event.target.closest('[data-driver]')?.dataset.driver
  if (source || button?.hasAttribute('data-ratio')) {
    selected = source || 'ratio'
    renderSource()
    showPanel('source', button || document.querySelector('[data-source="' + selected + '"]'))
  } else if (button?.id === 'attach') {
    if (!note.clips.includes(selected)) { note.clips.push(selected); saveNote() }
    renderSource()
    showPanel('note', button)
  } else if (button?.dataset.remove) {
    note.clips = note.clips.filter(key => key !== button.dataset.remove)
    saveNote()
    renderAttachments()
    renderSource()
    byId('note-tab').focus()
  } else if (button?.id === 'note-tab' || button?.id === 'write') {
    showPanel('note', button)
  } else if (button?.id === 'source-tab') {
    showPanel('source', button)
  } else if (button?.id === 'close' || event.target === sheet) {
    sheet.close()
  }
})
sheet.addEventListener('close', () => {
  byId('desktop-panel').append(panel)
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true })
  returnFocus = null
})
narrow.addEventListener('change', () => { if (!narrow.matches && sheet.open) sheet.close() })

for (const field of ['observation', 'followup']) {
  byId(field).value = note[field]
  byId(field).addEventListener('input', event => { note[field] = event.target.value; saveNote() })
}
byId('save-state').textContent = storageFailed ? 'Bộ nhớ trình duyệt chưa khả dụng.' : 'Ghi chú được lưu trên thiết bị này.'
renderPlot()
renderLedger()
renderSource()
