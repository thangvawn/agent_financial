import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  DOCUMENT_FOLDERS,
  DOCUMENT_TYPES,
  matchesDocumentSearch,
  matchesFolder,
  mergeDiscoveredPapers,
  normalizeDbPaper,
} from '../features/learn-hub/content/paperCatalogData.js'

import { fetchPaperCatalog } from '../features/learn-hub/services/learningApi.js'
import { closeViteServer, loadComponent, React, renderToString } from './test-helpers.js'

after(closeViteServer)

describe('Document Library & Thematic Folders Contract', () => {
  it('defines distinct document types for separating books and research papers', () => {
    const ids = DOCUMENT_TYPES.map((t) => t.id)
    assert.deepEqual(ids, ['all', 'book', 'paper'])
  })

  it('defines comprehensive thematic folders with descriptions and icons', () => {
    assert.ok(DOCUMENT_FOLDERS.length >= 10, 'Must have at least 10 folders')
    const allFolder = DOCUMENT_FOLDERS.find((f) => f.id === 'all')
    assert.ok(allFolder, 'All folder must exist')

    const macroFolder = DOCUMENT_FOLDERS.find((f) => f.id === 'macro_crisis')
    assert.ok(macroFolder, 'Macro & Crisis folder must exist')
    assert.match(macroFolder.label, /vĩ mô/i)

    const quantFolder = DOCUMENT_FOLDERS.find((f) => f.id === 'quant_risk')
    assert.ok(quantFolder, 'Quant & Risk folder must exist')
  })

  it('normalizes research paper from DB correctly with source label and authors', () => {
    const raw = {
      paper_id: 'paper_test_123',
      source: 'arxiv',
      title: 'Wasserstein Distributionally Robust Portfolio Optimization',
      authors: ['Alice Smith', 'Bob Jones'],
      abstract: 'We present a distributionally robust framework for multi-asset portfolios.',
      published_at: '2026-10-08T12:00:00Z',
      topics: ['quantitative_finance', 'risk_management'],
      category: 'q-fin.PM',
      url: 'https://arxiv.org/abs/2610.12345',
      pdf_url: 'https://arxiv.org/pdf/2610.12345.pdf',
    }

    const normalized = normalizeDbPaper(raw)
    assert.equal(normalized.type, 'paper')
    assert.equal(normalized.paper_id, 'paper_test_123')
    assert.equal(normalized.source_label, 'arXiv (q-fin)')
    assert.equal(normalized.author, 'Alice Smith, Bob Jones')
    assert.equal(normalized.pdf_url, 'https://arxiv.org/pdf/2610.12345.pdf')
  })

  it('correctly matches items into corresponding thematic folders', () => {
    const quantPaper = {
      title: 'Factor Models and Covariance Estimation',
      topics: ['quantitative_finance'],
      summary: 'Statistical factor models for risk parity portfolios',
    }
    assert.equal(matchesFolder(quantPaper, 'all'), true)
    assert.equal(matchesFolder(quantPaper, 'quant_risk'), true)
    assert.equal(matchesFolder(quantPaper, 'behavioral'), false)

    const macroBook = {
      title: 'Big Debt Crises',
      topics: ['macroeconomics', 'inflation'],
      summary: 'A template for understanding debt cycles',
    }
    assert.equal(matchesFolder(macroBook, 'macro_crisis'), true)
    assert.equal(matchesFolder(macroBook, 'bctc_valuation'), false)
  })
})

describe('paper search and translation hand-off', () => {
  it('keeps unknown publication details empty and preserves year-only metadata', () => {
    const record = { paper_id: 'p1', title: 'Research', source: 'openalex' }
    const paper = normalizeDbPaper(record)
    assert.equal(paper.author, '')
    assert.equal(paper.date, '')
    assert.ok(!paper.category)
    assert.equal(paper.summary, '')
    assert.equal(normalizeDbPaper({ ...record, published_at: '2008' }).date, '2008')
    assert.equal(normalizeDbPaper({ ...record, published_at: 'invalid' }).date, '')
  })

  it('finds a fourth author, a Vietnamese topic with or without accents, a synopsis and an identifier', () => {
    const paper = normalizeDbPaper({
      paper_id: 'p1', title: 'Tail Dependence', authors: ['First', 'Second', 'Third', 'Đặng Bình'],
      abstract: 'English abstract', synopsis_vi: 'Mô hình phụ thuộc đuôi.',
      topics: ['risk_management'], translation_source: '2101.12345v2',
    })
    for (const query of ['Đặng Bình', 'dang binh', 'rủi ro', 'rui ro', 'phu thuoc duoi', 'English abstract', '2101.12345v2']) {
      assert.ok(matchesDocumentSearch(paper, query), query)
    }
    assert.equal(matchesDocumentSearch(paper, 'chính sách tiền tệ'), false)
  })

  it('keeps translated discovery queries attached to their own hits, including repeats', () => {
    const one = { paper_id: 'p1', title: 'Forecasting', source: 'openalex' }
    const two = { paper_id: 'p2', title: 'Asset Pricing' }
    const first = mergeDiscoveredPapers([normalizeDbPaper(two)], [one, one], 'dự báo')
    const second = mergeDiscoveredPapers(first, [one], 'ước lượng')
    assert.equal(second.length, 2)
    for (const query of ['du bao', 'Ước lượng']) {
      assert.deepEqual(second.filter(p => matchesDocumentSearch(p, query)).map(p => p.paper_id), ['p1'])
    }
  })

  it('uses the backend translation source independently of publisher and PDF location', async () => {
    const Card = await loadComponent('./src/features/learn-hub/pages/PaperCard.jsx')
    const Detail = await loadComponent('./src/features/learn-hub/pages/PaperDetailModal.jsx')
    const record = { paper_id: 'p3', title: 'Study', source: 'openalex', url: 'https://example.org/doi', pdf_url: 'https://example.org/file.pdf', abstract: 'Published abstract' }
    for (const component of [Card, Detail]) {
      const render = raw => renderToString(React.createElement(component, { paper: normalizeDbPaper(raw), onTranslatePaper() {} }))
      assert.match(render(record), /Tải PDF lên để dịch/)
      assert.doesNotMatch(render(record), /Dịch trong Research Hub/)
      assert.match(render(record), /Published abstract/)
      for (const source of ['2101.12345v2', '10.21105/joss.01234']) {
        assert.match(render({ ...record, translation_source: source }), /Dịch trong Research Hub/)
      }
    }
  })

  it('loads older pages for search and keeps completed pages if a later request fails', async t => {
    const offsets = []
    let failOnNextPage = false
    t.mock.method(globalThis, 'fetch', async path => {
      const query = new URL(path, 'http://local.test').searchParams
      const offset = Number(query.get('offset'))
      offsets.push(offset)
      if (failOnNextPage && offset) return new Response(null, { status: 503 })
      const limit = Number(query.get('limit'))
      const items = Array.from({ length: Math.min(limit, 127 - offset) }, (_, i) => ({
        paper_id: `p${offset + i}`, title: offset + i === 126 ? 'Historical study' : `Study ${offset + i}`,
      }))
      return Response.json({ items, total: 127 })
    })
    const all = await fetchPaperCatalog()
    assert.equal(all.items.length, 127)
    assert.ok(all.items.some(p => matchesDocumentSearch(normalizeDbPaper(p), 'Historical')))
    assert.deepEqual(offsets, [0, 120])
    failOnNextPage = true
    const partial = await fetchPaperCatalog()
    assert.equal(partial.warning, true)
    assert.equal(partial.items.length, 120)
  })
})
