import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { React, renderToString, getViteServer, closeViteServer } from '../test-helpers.js'

after(closeViteServer)
async function render(name, props = {}) {
  const server = await getViteServer()
  const components = await server.ssrLoadModule('/src/features/market-portfolio/pages/GlobalTerminalPage.jsx')
  return renderToString(React.createElement(components[name], { symbol: 'QA', ...props }))
}
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')

test('ticker without a quote or financial statements never presents invented market facts', async () => {
  const html = await render('VnDetailedTickerPage')
  assert.doesNotMatch(html, /gt-fin-perf-bar-wrap|gt-fin-rev-bars/)
  assert.doesNotMatch(plain(html), /49\.0%|154,200|82\.5%|HSX/)
  assert.match(plain(html), /Khối lượng —/)
  assert.match(plain(html), /Mở cửa —/)
})

test('ticker displays reported turnover in billion VND and retains actual zero volume', async () => {
  const html = await render('VnDetailedTickerPage', { quote: { symbol: 'QA', price: 50000, volume: 0, value: 2500000000, ref_price: 49000, open: 48000 } })
  const text = plain(html)
  assert.match(text, /Giá trị \(tỷ\) 2[.,]5/)
  assert.match(text, /Khối lượng 0/)
  assert.match(text, /Tham chiếu 49[.,]000/)
  assert.doesNotMatch(text, /49\.0%|154,200/)
})

test('short chart history is not represented as a year of returns or a 52-week range', async () => {
  const text = plain(await render('VnDetailedTickerPage', { history: { points: [{ date: '2026-11-02', close: 100 }, { date: '2026-11-09', close: 110 }] } }))
  assert.match(text, /% 1 tuần \+10\.00%/)
  assert.match(text, /% 1 năm —/)
  assert.doesNotMatch(text, /Vùng 52 tuần/)
})

test('sidebar does not synthesize orders, price limits or supply imbalance for absent depth', async () => {
  const html = await render('VnSidebarOrderBook', { quote: {}, price: 50000 })
  const text = plain(html)
  assert.doesNotMatch(text, /104\.0K|68\.5K|45\.0K|100%|53,500|46,500/)
  assert.match(text, /Chưa có dữ liệu độ sâu/)
})

test('reported zero depth remains zero and partial books do not imply a complete imbalance', async () => {
  const html = await render('VnSidebarOrderBook', { quote: { bid_1_price: 50000, bid_1_volume: 0 }, price: 50000 })
  assert.match(plain(html), /M1 50,000 0/)
  assert.doesNotMatch(html, /gt-dom-imbalance-track/)
})
