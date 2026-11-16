export default function FilterChipsBar({
  sort,
  onSortChange,
  exchange,
  onExchangeChange,
  pageSize,
  onPageSizeChange,
  selectedSector = '',
  sectorOptions = [],
  unclassifiedCount = 0,
  onSelectSector,
}) {
  const sortOptions = [
    { value: 'market_cap_desc', label: 'Vốn hóa' },
    { value: 'volume_desc', label: 'Thanh khoản' },
    { value: 'change_desc', label: 'Tăng giá' },
    { value: 'change_asc', label: 'Giảm giá' },
    { value: 'foreign_net_buy_desc', label: 'NN mua ròng' },
    { value: 'symbol_asc', label: 'Vần A–Z' },
  ]
  const exchangeOptions = [
    { value: '', label: 'Tất cả sàn' },
    { value: 'HOSE', label: 'Sàn HSX' },
    { value: 'HNX', label: 'Sàn HNX' },
    { value: 'UPCOM', label: 'Sàn UPCOM' },
  ]

  return (
    <div className="gt-filter-bar">
      <div className="gt-filter-bar__market-row">
        <div className="gt-filter-bar__sort-sector">
          <div className="gt-filter-bar__chips gt-filter-bar__sort" aria-label="Sắp xếp bảng giá">
            {sortOptions.map((opt) => (
              <button
                type="button"
                key={opt.value}
                className={`gt-chip ${sort === opt.value ? 'is-active' : ''}`}
                aria-pressed={sort === opt.value}
                onClick={() => onSortChange?.(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="gt-filter-bar__sector">
            <span>Ngành</span>
            <select
              value={selectedSector}
              onChange={(e) => onSelectSector?.(e.target.value)}
              className="gt-select-custom"
              aria-label="Chọn nhóm ngành"
              title={sectorOptions.find((sector) => sector.code === selectedSector)?.name || 'Phân ngành ICB · Vietcap'}
            >
              <option value="">Tất cả ngành</option>
              {sectorOptions.map((sec) => (
                <option key={sec.code} value={sec.code}>{sec.name} ({sec.count})</option>
              ))}
              {unclassifiedCount > 0 && <option value="unclassified">Chưa phân ngành ({unclassifiedCount})</option>}
            </select>
          </label>
        </div>

        <div className="gt-filter-bar__chips gt-filter-bar__exchanges" aria-label="Lọc theo sàn">
          {exchangeOptions.map((opt) => (
            <button
              type="button"
              key={opt.value || 'all'}
              className={`gt-chip ${exchange === opt.value ? 'is-active' : ''}`}
              aria-pressed={exchange === opt.value}
              onClick={() => onExchangeChange?.(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="gt-filter-bar__chips gt-filter-bar__page-size" aria-label="Số dòng">
          {[20, 50, 100].map((size) => (
            <button
              type="button"
              key={size}
              className={`gt-chip gt-chip--compact ${pageSize === size ? 'is-active' : ''}`}
              aria-pressed={pageSize === size}
              onClick={() => onPageSizeChange?.(size)}
            >
              {size}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

