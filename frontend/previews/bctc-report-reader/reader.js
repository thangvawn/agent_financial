import { getDocument, GlobalWorkerOptions } from './vendor/pdf.min.mjs'
import { chapters, figures, opening, anchorAt, chapterFor, pageName } from './report-data.js'
import { bindNotes, showNote, savedAnchors, pageAnchor } from './notes.js'

GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href
const get = id => document.getElementById(id)
const viewport = get('viewport')
const paper = get('paper')
const wrap = get('paper-wrap')
const toc = get('toc')
const sheet = get('notes-sheet')
const small = matchMedia('(max-width: 760px)')
const overlayToc = matchMedia('(max-width: 1050px)')
const remote = get('online').href
const zoomLevels = [.75, 1, 1.25, 1.5, 2, 2.75]
let pdf = null
let page = opening.page
let selection = opening
let zoom = small.matches ? 2 : 1
let painting = null
let version = 0
let lastWidth = 0
let resizeFrame
let sheetOpener
let reveal = small.matches ? opening.y : null

function setToc(open) {
  toc.hidden = !open
  get('toc-toggle').setAttribute('aria-expanded', String(open))
}
function renderMenu() {
  const chapter = chapterFor(page)
  for (const [number, label] of chapters) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.section = label
    if (chapter === label) button.setAttribute('aria-current', 'page')
    button.innerHTML = '<span class="thumb"><img alt="" src="./assets/muc-' + number + '.webp"><small>' +
      number + '</small></span><span>' + label + '</span>'
    button.addEventListener('click', () => { goPage(number); if (overlayToc.matches) setToc(false) })
    toc.append(button)
  }
}
function openNotes(opener) {
  if (!small.matches || sheet.open) return
  sheetOpener = opener
  sheet.append(get('notebook'))
  sheet.showModal()
}
function updateAnchors() {
  const overlay = get('anchors')
  const anchors = new Map()
  for (const a of [...figures.filter(f => f.page === page), ...savedAnchors(page), selection]) {
    if (a.page === page && a.key !== page + ':page') anchors.set(a.key, a)
  }
  const saved = new Set(savedAnchors(page).map(a => a.key))
  // Retain the same focusable buttons when a note selection or draft changes.
  for (const el of [...overlay.children]) {
    if (!anchors.has(el.dataset.key)) el.remove()
  }
  for (const a of anchors.values()) {
    let btn = overlay.querySelector('[data-key="' + a.key + '"]')
    if (!btn) {
      btn = document.createElement('button')
      btn.type = 'button'
      btn.dataset.key = a.key
      btn.addEventListener('click', () => selectAnchor(a, btn))
      overlay.append(btn)
    }
    btn.setAttribute('aria-label', a.label + (a.code ? ' · Mã ' + a.code : ' · ' + pageName(page)))
    btn.title = btn.getAttribute('aria-label')
    btn.style.top = a.y * 100 + '%'
    btn.className = ['line', a.key === selection.key ? 'active' : '', saved.has(a.key) ? 'has-note' : ''].join(' ')
    btn.setAttribute('aria-pressed', String(a.key === selection.key))
  }
}
function selectAnchor(a, opener) {
  selection = a
  showNote(a)
  updateAnchors()
  openNotes(opener)
}
function fitWidth() {
  const inset = getComputedStyle(wrap)
  return Math.max(200, viewport.clientWidth - parseFloat(inset.paddingLeft) - parseFloat(inset.paddingRight))
}
function updateTools() {
  get('back').disabled = page <= 1
  get('next').disabled = !pdf || page >= pdf.numPages
  get('minus').disabled = zoom === zoomLevels[0]
  get('plus').disabled = zoom === zoomLevels.at(-1)
  get('fit').textContent = Math.round(zoom * 100) + '%'
  get('page-number').value = String(page)
  get('page-label').textContent = chapterFor(page) + ' · ' + pageName(page)
  get('online').href = remote + '#page=' + page
  for (const el of toc.children) {
    if (el.dataset.section === chapterFor(page)) el.setAttribute('aria-current','page')
    else el.removeAttribute('aria-current')
  }
}
function positionPage(target) {
  if (target === 'top') viewport.scrollTo(0, 0)
  else if (typeof target === 'number') {
    const top = paper.offsetTop + target * paper.clientHeight - viewport.clientHeight * .43
    viewport.scrollTop = Math.max(0, top)
  }
}
async function paint() {
  if (!pdf) return
  const ticket = ++version
  painting?.cancel()
  painting = null
  try {
    const current = await pdf.getPage(page)
    if (ticket !== version) return
    const width = Math.floor(fitWidth() * zoom)
    const original = current.getViewport({scale: 1})
    const dpr = Math.max(1.5, Math.min(2, window.devicePixelRatio))
    const scale = Math.min(width * dpr / original.width, 2800 / original.width)
    const view = current.getViewport({scale})
    const image = document.createElement('canvas')
    image.width = Math.ceil(view.width)
    image.height = Math.ceil(view.height)
    image.id = 'page-image'
    image.setAttribute('aria-label', 'FPT 2025, ' + chapterFor(page) + ', ' + pageName(page))
    const task = current.render({canvasContext: image.getContext('2d'), viewport: view})
    painting = task
    await task.promise
    if (ticket !== version) return
    painting = null
    paper.style.setProperty('--page-width', width + 'px')
    paper.style.aspectRatio = original.width + '/' + original.height
    get('page-image').replaceWith(image)
    paper.dataset.rendered = String(page)
    paper.style.visibility = 'visible'
    get('pdf-status').hidden = true
    updateAnchors()
    positionPage(reveal)
    reveal = null
  } catch (error) {
    if (ticket !== version || error.name === 'RenderingCancelledException') return
    showError()
  }
}
function showError() {
  get('pdf-status').hidden = false
  get('pdf-status').textContent = 'Chưa mở được trang. Bạn có thể xem bản công bố của FPT ở thanh trên.'
}
function goPage(number, anchor) {
  if (!pdf || !Number.isInteger(number) || number < 1 || number > pdf.numPages) { updateTools(); return }
  page = number
  selection = anchor || pageAnchor(page)
  showNote(selection)
  reveal = anchor ? anchor.y : 'top'
  paper.style.visibility = 'hidden'
  updateTools()
  paint()
}
function changeZoom(value) {
  if (zoom === value) return
  reveal = Math.max(0,(viewport.scrollTop + viewport.clientHeight * .43 - paper.offsetTop) / paper.clientHeight)
  zoom = value
  updateTools()
  paint()
}
function jumpToNote(anchor) {
  if (sheet.open) sheet.close()
  goPage(anchor.page, anchor)
}
bindNotes({onJump: jumpToNote, onSave: updateAnchors})
showNote(selection)
setToc(!overlayToc.matches)
renderMenu()
updateTools()
get('toc-toggle').addEventListener('click', () => setToc(toc.hidden))
overlayToc.addEventListener('change', () => setToc(!overlayToc.matches))
get('back').addEventListener('click', () => goPage(page - 1))
get('next').addEventListener('click', () => goPage(page + 1))
const input = get('page-number')
input.addEventListener('change', () => goPage(Number(input.value)))
input.addEventListener('keydown', event => { if (event.key === 'Enter') input.blur() })
get('minus').onclick = () => changeZoom(zoomLevels[Math.max(0,zoomLevels.indexOf(zoom)-1)])
get('plus').onclick = () => changeZoom(zoomLevels[Math.min(zoomLevels.length-1,zoomLevels.indexOf(zoom)+1)])
get('fit').onclick = () => changeZoom(1)
get('anchors').addEventListener('click', event => {
  if (event.target !== get('anchors')) return
  const box = paper.getBoundingClientRect()
  selectAnchor(anchorAt(page, (event.clientY - box.top) / box.height), viewport)
})
get('open-notes').onclick = event => openNotes(event.currentTarget)
get('close-notes').onclick = () => sheet.close()
sheet.addEventListener('click', event => { if (event.target === sheet) sheet.close() })
sheet.addEventListener('close', () => {
  get('desk-notes').append(get('notebook'))
  if (sheetOpener?.isConnected) sheetOpener.focus({preventScroll:true})
  sheetOpener = null
})
small.addEventListener('change', () => { if (!small.matches && sheet.open) sheet.close() })
new ResizeObserver(() => {
  if (viewport.clientWidth === lastWidth) return
  lastWidth = viewport.clientWidth
  cancelAnimationFrame(resizeFrame)
  resizeFrame = requestAnimationFrame(paint)
}).observe(viewport)
try {
  pdf = await getDocument({url:'./assets/FPT-2025.pdf', isEvalSupported:false, useWasm:false}).promise
  get('page-total').textContent = '/ ' + pdf.numPages
  updateTools()
  await paint()
} catch { showError() }
