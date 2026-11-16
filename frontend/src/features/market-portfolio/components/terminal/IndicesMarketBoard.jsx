import { memo } from 'react'
import { INDEX_REGIONS, VN_INDEX_FALLBACKS } from '../../constants/terminalConfig'
import { formatChange, formatPrice, formatSigned } from '../../utils/terminalFormatters'
import { InstrumentSparkline } from '../PriceSparkline'

export default function IndicesMarketBoard({ items, selectedSymbol, onSelect }) {
  const lookup = new Map(items.map((item) => [String(item.symbol || '').toUpperCase(), item]))
  return (
    <section className="gt-indices-board" aria-label="Các chỉ số thị trường">
      {INDEX_REGIONS.map((region) => {
        let regionItems = region.symbols.map((symbol) => lookup.get(symbol.toUpperCase())).filter(Boolean)
        if (!regionItems.length && region.id === 'vietnam') {
          regionItems = VN_INDEX_FALLBACKS
        }
        return (
          <section className="gt-indices-board__section" key={region.id} aria-labelledby={`gt-index-region-${region.id}`}>
            <h2 id={`gt-index-region-${region.id}`}>{region.label}</h2>
            {regionItems.length ? (
              <div className="gt-indices-board__table-wrap">
                <table className="gt-indices-board__table">
                  <thead>
                    <tr><th>#</th><th>Mã CK</th><th>Giá</th><th>+/-</th><th>%</th><th>Biểu đồ</th></tr>
                  </thead>
                  <tbody>
                    {regionItems.map((item, index) => (
                      <IndexMarketRow
                        key={item.symbol}
                        item={item}
                        index={index + 1}
                        selected={item.symbol === selectedSymbol}
                        onSelect={onSelect}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="gt-indices-board__empty">Chưa có dữ liệu chỉ số.</div>
            )}
          </section>
        )
      })}
    </section>
  )
}

const IndexMarketRow = memo(function IndexMarketRow({ item, index, selected, onSelect }) {
  const change = Number(item.change_pct || 0)
  const positive = change > 0
  const negative = change < 0
  const toneClass = positive ? 'is-pos gt-px-up' : negative ? 'is-neg gt-px-dn' : 'is-ref gt-px-tc'
  return (
    <tr className={selected ? 'is-selected' : ''} onClick={() => onSelect(item.symbol)}>
      <td className="num gt-indices-board__rank">{index}</td>
      <td className="gt-indices-board__symbol">
        <strong className={toneClass}>{item.symbol}</strong>
        <small>{item.name || item.focus || '—'}</small>
      </td>
      <td className={`num strong ${toneClass}`}>{formatPrice(item.price)}</td>
      <td className={`num ${toneClass}`}>{formatSigned(item.change)}</td>
      <td className={`num ${toneClass}`}>{formatChange(item.change_pct)}</td>
      <td className="gt-indices-board__chart">
        <InstrumentSparkline symbol={item.symbol} width={120} height={36} />
      </td>
    </tr>
  )
})

