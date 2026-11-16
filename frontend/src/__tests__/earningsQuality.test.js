import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyzeYear, EMPTY_DRAFT, evidenceFor, readWorkspace } from '../features/bctc/earnings-quality/model.js'
import { readingSummary } from '../features/bctc/earnings-quality/readingGuide.js'
import { reportDocument } from '../features/bctc/earnings-quality/reportDocument.js'

function fixture({ years = ['2023', '2024', '2025', '2026'], profit = [100, 120, 150, 40], cash = [90, 130, 135, null] } = {}) {
  return { company: { ticker: 'QA' }, trend: { periods: years, series: [{ key: 'net_income', values: years.map((period, i) => ({ period, value: profit[i] * 1e9 })) }, { key: 'operating_cash_flow', values: years.map((period, i) => ({ period, value: cash[i] === null ? null : cash[i] * 1e9 })) }] }, data_provenance: { provider: 'test-fixture', fetched_at: '2026-06-01T00:00:00Z' } }
}

test('analysis excludes the collection year and retains historical annual values', () => {
  const workspace = readWorkspace(fixture())
  assert.deepEqual(workspace.years, ['2023', '2024', '2025'])
  assert.deepEqual(workspace.excluded, ['2026'])
  const analysis = analyzeYear(workspace, '2025')
  assert.equal(analysis.conversion, 90)
  assert.equal(analysis.gap, 15e9)
  assert.equal(analysis.profitGrowth, 25)
})

test('a missing cash value never becomes a zero or available evidence', () => {
  const workspace = readWorkspace(fixture({ cash: [90, 130, null, null] }))
  const analysis = analyzeYear(workspace, '2025')
  assert.equal(analysis.cash, null)
  assert.equal(analysis.conversion, null)
  assert.equal(analysis.gap, null)
  assert.equal(evidenceFor(workspace, analysis).filter(item => item.available).length, 1)
})

test('zero and negative profit do not produce a misleading conversion ratio', () => {
  for (const value of [0, -150]) {
    const workspace = readWorkspace(fixture({ profit: [100, 120, value, 40] }))
    assert.equal(analyzeYear(workspace, '2025').conversion, null)
  }
})

test('a gap in annual history is not labelled year-on-year growth', () => {
  const workspace = readWorkspace(fixture({ years: ['2022', '2023', '2025', '2026'] }))
  const analysis = analyzeYear(workspace, '2025')
  assert.equal(analysis.profitGrowth, null)
  assert.equal(analysis.cashGrowth, null)
  assert.equal(analysis.change, null)
})

test('reading headline follows the selected year instead of repeating a fixed verdict', () => {
  const workspace = readWorkspace(fixture({ cash: [90, 160, 135, null] }))
  assert.equal(readingSummary(analyzeYear(workspace, '2025')).headline, 'Lợi nhuận tăng, dòng tiền kinh doanh giảm')
  assert.equal(readingSummary(analyzeYear(workspace, '2024')).headline, 'Lợi nhuận và dòng tiền kinh doanh cùng tăng')
  assert.equal(readingSummary(analyzeYear(workspace, '2023')).headline, 'Đọc lợi nhuận cùng dòng tiền kinh doanh')
})

test('reading explains missing values, loss, negative cash and equal amounts without a false ratio', () => {
  for (const [profit, cash, headline] of [[150, null, 'Chưa đủ số liệu để so sánh'], [-50, 100, 'Doanh nghiệp ghi nhận lỗ trong năm này'], [0, 100, 'Lợi nhuận sau thuế bằng không'], [150, -20, 'Có lợi nhuận, nhưng dòng tiền kinh doanh âm']]) {
    const workspace = readWorkspace(fixture({ profit: [100, 120, profit, 40], cash: [90, 130, cash, null] }))
    const summary = readingSummary(analyzeYear(workspace, '2025'))
    assert.equal(summary.headline, headline)
    assert.doesNotMatch(summary.relationship, /Cứ 100 đồng/)
  }
  const equal = readWorkspace(fixture({ cash: [90, 130, 150, null] }))
  assert.equal(readingSummary(analyzeYear(equal, '2025')).gapText, 'Hai khoản mục bằng nhau trong dữ liệu năm này.')
})

test('HTML export preserves authored text, selected evidence and source limitations', () => {
  const workspace = readWorkspace(fixture()), analysis = analyzeYear(workspace, '2025'), evidence = evidenceFor(workspace, analysis)
  const output = reportDocument(workspace, analysis, { ...EMPTY_DRAFT, observation: 'Quan sát riêng của người học.', evidenceIds: ['conversion'] }, evidence)
  assert.match(output, /Quan sát riêng của người học/)
  assert.match(output, /90,0%/)
  assert.match(output, /test-fixture/)
  assert.match(output, /Chưa đối chiếu báo cáo gốc/)
  assert.match(output, /Chưa ghi thêm/)
  assert.doesNotMatch(output, /150 tỷ đồng/)
})

test('downloaded HTML treats authored markup and provider metadata as text', () => {
  const workspace = readWorkspace(fixture()), analysis = analyzeYear(workspace, '2025'), evidence = evidenceFor(workspace, analysis)
  workspace.provenance.provider = '<script>alert(1)</script>'
  const output = reportDocument(workspace, analysis, { ...EMPTY_DRAFT, observation: '<img src=x onerror="alert(1)"> & ý kiến riêng' }, evidence)
  assert.doesNotMatch(output, /<script>|<img/)
  assert.ok(output.includes('&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; ý kiến riêng'))
  assert.ok(output.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
  assert.match(output, /Chưa chọn số liệu đi kèm/)
})
