import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { needsBookPdf } from '../../features/learn-hub/pages/legacyShelfBook.js'
import { closeViteServer, loadComponent, React, renderToString } from '../test-helpers.js'

after(closeViteServer)

const saved = {
  origin: 'catalog', kind: 'book', id: 'old-item', source_id: 'b-psychology-of-money',
  source_url: '/learning-assets/books/psychology-of-money-notes.html',
  title: 'The Psychology of Money', author: 'Morgan Housel', status: 'reading',
  page_count: 256, current_page: 3, read_count: 1, size_bytes: 0,
}

test('legacy shelf distinguishes summaries and samples from full books and private uploads', () => {
  assert.ok(needsBookPdf(saved))
  assert.ok(needsBookPdf({ ...saved, source_url:'https://example.org/booklet.pdf', content_role:'sample' }))
  assert.equal(needsBookPdf({ ...saved, origin:'upload', content_role:'notes' }),false)
  assert.ok(needsBookPdf({ ...saved, source_url: '/learning-assets/books/northstar-sample-reader.pdf' }))
  for (const change of [
    { kind: 'paper' }, { kind: 'document' }, { origin: 'upload' },
    { source_url: 'https://example.org/learning-assets/books/psychology-of-money-notes.html' },
    { source_url: '/learning-assets/books/grinstead-snell-probability.pdf' },
  ]) assert.equal(needsBookPdf({ ...saved, ...change }), false)
})

test('shelf offers a PDF upload on the card and recent item, and keeps notes and management available', async () => {
  const PersonalLibrary = await loadComponent('./src/features/learn-hub/pages/PersonalLibrary.jsx')
  const notebook = 'https://notebooklm.google.com/notebook/example'
  const html = renderToString(React.createElement(PersonalLibrary, {
    library: { items: [saved], notebookLinks: { [saved.id]: notebook } },
  }))
  assert.equal(html.split('Thêm PDF của bạn').length - 1, 2)
  assert.ok(!html.includes('Đọc tiếp<'))
  for (const text of ['Mở ghi chú A4', notebook, 'Sửa thông tin', 'Xóa khỏi kệ']) assert.ok(html.includes(text))
})
