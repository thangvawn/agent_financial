import test, { describe } from 'node:test'
import assert from 'node:assert/strict'

import { resolveBookSource, toReadableBook } from '../../features/learn-hub/pages/bookSource.js'
import { FULL_PDF_BOOKS } from '../../features/learn-hub/content/fullPdfBooks.js'

describe('Book Reader & Document Ingestion Contract', () => {
  test('resolveBookSource correctly classifies PDF, HTML, and Local Assets', () => {
    for (const book of FULL_PDF_BOOKS) {
      const source = resolveBookSource(book)
      assert.equal(source.kind, 'pdf')
      assert.equal(source.contentRole, 'fulltext')
      assert.equal(source.isLocalAsset, true)
      assert.equal(source.viewUrl, book.pdf_url)
    }
    const legacy = resolveBookSource({url:'/learning-assets/books/common-sense-investing-notes.html'})
    assert.equal(legacy.kind, 'html')
    assert.equal(legacy.contentRole, 'notes')
    const original = resolveBookSource({url:'/learning-assets/books/original.pdf', download_url:legacy.sourceUrl})
    assert.equal(original.kind, 'pdf')
    assert.equal(original.sourceUrl, '/learning-assets/books/original.pdf')
  })

  test('toReadableBook attaches normalized source, isPdf, isHtml and isText properties', () => {
    const rawArchive = {
      book_id: 'b-archive-test',
      title: 'Archive Test',
      pdf_url: 'https://archive.org/download/sample/book.pdf',
    }

    const readable = toReadableBook(rawArchive)
    assert.equal(readable.isPdf, false, 'Archive sources require metadata verification first')
    assert.equal(readable.isHtml, false)
    assert.equal(readable.isText, false)
    assert.ok(readable.source, 'source object must be populated')
    assert.equal(readable.source.kind, 'archive')
  })

})
