import test, {after} from 'node:test'
import assert from 'node:assert/strict'
import {mergeBookCatalog} from '../../features/learn-hub/services/bookAvailability.js'
import * as availability from '../../features/learn-hub/services/bookAvailability.js'
import {loadComponent,closeViteServer,React,renderToString} from '../test-helpers.js'
after(closeViteServer)
const pdf={book_id:'full',title:'Full textbook',url:'/learning-assets/books/full.pdf'}
const notes={book_id:'notes',title:'Study notes',url:'/learning-assets/books/book-notes.html'}
const sample={book_id:'sample',title:'Sample',url:'/learning-assets/books/northstar-sample-reader.pdf'}
test('the book catalog does not offer a summary or a format switch',async()=>{
 const Library=await loadComponent('./src/features/learn-hub/pages/DocumentLibrary.jsx')
 const html=renderToString(React.createElement(Library))
 assert.match(html,/Sách và giáo trình/)
 assert.doesNotMatch(html,/Loại bản đọc|Xem ghi chú phù hợp|Ghi chú &amp; tài liệu mẫu/)
})
test('real books sort ahead of local notes and sample PDFs',()=>{
 const [first]=mergeBookCatalog([notes,sample,pdf])
 assert.equal(first.book_id,'full')
})
test('catalog accepts only verified full PDFs including PDF editions resolved from Archive', () => {
 const ready={status:'ready',kind:'pdf',viewUrl:pdf.url}
 assert.ok(availability.isReadableBookPdf(pdf,ready))
 for(const book of [notes,sample,{...pdf,content_role:'reference'},{...pdf,content_role:'notes'}]) {
   assert.equal(availability.isBookPdfCandidate(book),false)
   assert.equal(availability.isReadableBookPdf(book,ready),false)
 }
 const archive={url:'https://archive.org/details/book'}
 assert.ok(availability.isBookPdfCandidate(archive))
 assert.ok(availability.isReadableBookPdf(archive,ready))
 for(const check of [null,{status:'missing',kind:'pdf'},{status:'ready',kind:'html'}])
   assert.equal(availability.isReadableBookPdf(archive,check),false)
})
test('ready full PDF offers reading and downloading the actual PDF',async()=>{
 const Card=await loadComponent('./src/features/learn-hub/pages/BookCardItem.jsx')
 const html=renderToString(React.createElement(Card,{book:{...pdf,summary:'Old synopsis',key_takeaways:['Old takeaways']},availability:{status:'ready',kind:'pdf',viewUrl:pdf.url}}))
 assert.match(html,/Đọc PDF/);assert.match(html,/Tải PDF/)
 assert.match(html,/download=/)
 assert.doesNotMatch(html,/Tóm tắt|Old synopsis|Old takeaways/)
})

test('an empty API catalog still has packaged full-text PDFs that pass the reader and download checks', async () => {
  const { readFile } = await import('node:fs/promises')
  const { FULL_PDF_BOOKS } = await import('../../features/learn-hub/content/fullPdfBooks.js')
  assert.ok(FULL_PDF_BOOKS.length > 0)
  for (const book of mergeBookCatalog(FULL_PDF_BOOKS)) {
    assert.ok(availability.isBookPdfCandidate(book))
    const bytes = await readFile(new URL('../../../public' + book.pdf_url, import.meta.url))
    const fetchImpl = async () => new Response(bytes, { headers: { 'Content-Type':'application/pdf' } })
    const check = await availability.checkBookSource(book, { fetchImpl, force:true })
    assert.equal(check.status, 'ready')
    const { blob } = await availability.loadBookDocument(check, { fetchImpl })
    assert.equal(blob.size, bytes.byteLength)
    assert.match(book.source_url, /^https:\/\//)
  }
})

test('a reference or supplementary note is not presented as a full edition', async () => {
  const { catalogDocument } = await import('../../features/learn-hub/services/personalLibraryApi.js')
  assert.equal(availability.isBookPdfCandidate({ ...pdf, content_role:'reference' }), false)
  assert.equal(catalogDocument({ ...notes, pages:216 }).page_count, null)
})
