import { findRowWithAliases } from './statementMapper'

const DATA_ROWS = {
  income: [
    ['revenue', 'Doanh thu thuần', 'VND', true],
    ['cost_of_goods_sold', 'Giá vốn hàng bán', 'VND', false],
    ['gross_profit', 'Lợi nhuận gộp', 'VND', true],
    ['operating_profit', 'Lợi nhuận hoạt động', 'VND', true],
    ['net_income', 'Lợi nhuận sau thuế', 'VND', true],
    ['gross_margin_pct', 'Biên lợi nhuận gộp', '%', false],
    ['operating_margin_pct', 'Biên hoạt động', '%', false],
    ['net_margin_pct', 'Biên lợi nhuận ròng', '%', true],
  ],
  balance: [
    ['cash', 'Tiền và tương đương tiền', 'VND', false],
    ['receivables', 'Phải thu', 'VND', false],
    ['inventory', 'Hàng tồn kho', 'VND', false],
    ['current_assets', 'Tài sản ngắn hạn', 'VND', true],
    ['total_assets', 'Tổng tài sản', 'VND', true],
    ['current_liabilities', 'Nợ ngắn hạn', 'VND', false],
    ['total_liabilities', 'Tổng nợ phải trả', 'VND', true],
    ['equity', 'Vốn chủ sở hữu', 'VND', true],
    ['debt', 'Nợ vay', 'VND', false],
  ],
  cash_flow: [
    ['operating_cash_flow', 'Dòng tiền kinh doanh', 'VND', true],
    ['investing_cash_flow', 'Dòng tiền đầu tư', 'VND', false],
    ['financing_cash_flow', 'Dòng tiền tài chính', 'VND', false],
    ['capex', 'Chi đầu tư tài sản cố định', 'VND', false],
    ['free_cash_flow', 'Dòng tiền tự do', 'VND', true],
    ['cash_conversion_pct', 'Tỷ lệ chuyển đổi tiền', '%', true],
  ],
}

const RATIO_ROWS = [
  ['gross_margin_pct', 'Biên lợi nhuận gộp', '%', true],
  ['operating_margin_pct', 'Biên hoạt động', '%', false],
  ['net_margin_pct', 'Biên lợi nhuận ròng', '%', true],
  ['roe_pct', 'ROE', '%', false],
  ['roa_pct', 'ROA', '%', false],
  ['current_ratio', 'Hệ số thanh toán hiện hành', 'x', false],
  ['quick_ratio', 'Hệ số thanh toán nhanh', 'x', false],
  ['debt_to_equity', 'Nợ vay / Vốn chủ sở hữu', 'x', false],
  ['ocf_to_net_income', 'Dòng tiền kinh doanh / LNST', 'x', false],
]

export function numeric(value) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return null
  const number = Number(value)
  return !Number.isFinite(number) ? null : number
}

/** Normalize provider period spellings before joining report and trend rows. */
export function periodKey(value) {
  const text = String(value ?? '').trim().toUpperCase().replace(/\s+/g, '')
  const quarterFirst = text.match(/^Q([1-4])[-/]?(\d{4})$/)
  if (quarterFirst) return `${quarterFirst[2]}-Q${quarterFirst[1]}`
  const yearFirst = text.match(/^(\d{4})[-/]?Q([1-4])$/)
  if (yearFirst) return `${yearFirst[1]}-Q${yearFirst[2]}`
  const annual = text.match(/^(?:FY)?(\d{4})(?:FY|A)?$/)
  return annual ? annual[1] : text
}

export function mergedPeriodValues(...sources) {
  const values = new Map()
  // Later sources take precedence when they have a finite value for the period.
  for (const source of sources) {
    for (const item of source || []) {
      const key = periodKey(item?.period)
      const value = numeric(item?.value)
      if (key && value !== null) values.set(key, value)
    }
  }
  return values
}

function displayPeriods(statement, workspace) {
  const statementPeriods = statement?.periods || []
  const periods = statementPeriods.length ? statementPeriods : workspace?.trend?.periods || []
  return [...periods].sort((a, b) => periodKey(b).localeCompare(periodKey(a)))
}

export function formatNumber(value, unit, metricUnit) {
  const number = numeric(value)
  if (number === null) return '—'
  if (metricUnit === '%') return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(number)}%`
  if (metricUnit === 'x') return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(number)}x`
  const divisor = UNIT_DIVISORS[unit] || 1e9
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: unit === 'raw' ? 0 : 1 }).format(number / divisor)
}

export function sourceMap(statement) {
  return new Map((statement?.rows || []).map((row) => [row.key, row]))
}

function ratioMap(workspace) {
  return new Map((workspace?.ratio_groups || []).flatMap((group) => (group.metrics || []).map((metric) => [metric.key, metric])))
}

export const UNIT_DIVISORS = { billion: 1e9, million: 1e6, raw: 1 }
export const UNIT_LABELS = { billion: 'Tỷ đồng', million: 'Triệu đồng', raw: 'Đồng' }

export function buildWorkbookSheet(workspace, tab, mode, scenarioResult) {
  const sourceTab = ['notes', 'model', 'ratios'].includes(tab) ? 'income' : tab
  const statement = workspace?.statements?.[sourceTab]
  const periods = displayPeriods(statement, workspace)
  const baseRows = tab === 'ratios' ? RATIO_ROWS : DATA_ROWS[sourceTab] || DATA_ROWS.income
  const knownKeys = new Set(baseRows.map(([key]) => key))
  const rawRows = tab === 'ratios' || tab === 'model' ? [] : (statement?.rows || [])
    .filter((row) => row?.key && !knownKeys.has(row.key))
    .map((row) => [row.key, row.label || row.label_en || row.key, 'VND', Boolean(row.emphasis)])
  const statementRows = sourceMap(statement)
  const ratios = ratioMap(workspace)
  const trendRows = new Map((workspace?.trend?.series || []).map((series) => [series.key, series]))
  function resolveRow([key, label, metricUnit, emphasis]) {
    const row = findRowWithAliases(statementRows, key)
    const ratio = ratios.get(key)
    const trend = trendRows.get(key)
    const rowValues = (row?.values || []).map((item) => ({
      ...item,
      value: key === 'cost_of_goods_sold' && numeric(item?.value) !== null ? Math.abs(numeric(item.value)) : item?.value,
    }))
    // A provider may return a canonical row with only one populated period
    // while the normalized trend/ratio series contains the complete history.
    // Merge by period instead of letting that partial row hide the other
    // reported values. Later sources are preferred when they contain a
    // finite value for the same period.
    const values = mergedPeriodValues(trend?.values, ratio?.series, rowValues)
    if (key === 'cost_of_goods_sold') {
      const revenueValues = mergedPeriodValues(trendRows.get('revenue')?.values, findRowWithAliases(statementRows, 'revenue')?.values)
      const grossValues = mergedPeriodValues(trendRows.get('gross_profit')?.values, findRowWithAliases(statementRows, 'gross_profit')?.values)
      periods.forEach((period) => {
        const canonicalPeriod = periodKey(period)
        if (values.get(canonicalPeriod) === undefined || values.get(canonicalPeriod) === null) {
          const revenue = numeric(revenueValues.get(canonicalPeriod))
          const gross = numeric(grossValues.get(canonicalPeriod))
          if (revenue !== null && gross !== null) values.set(canonicalPeriod, Math.abs(revenue - gross))
        }
      })
    }
    if (['gross_margin_pct', 'operating_margin_pct', 'net_margin_pct'].includes(key)) {
      periods.forEach((period) => {
        const canonicalPeriod = periodKey(period)
        if (values.get(canonicalPeriod) === undefined || values.get(canonicalPeriod) === null) {
          const revenueValues = mergedPeriodValues(trendRows.get('revenue')?.values, findRowWithAliases(statementRows, 'revenue')?.values)
          const targetKey = key === 'gross_margin_pct' ? 'gross_profit' : key === 'operating_margin_pct' ? 'operating_profit' : 'net_income'
          const targetValues = mergedPeriodValues(trendRows.get(targetKey)?.values, findRowWithAliases(statementRows, targetKey)?.values)
          const rev = numeric(revenueValues.get(canonicalPeriod))
          const tgt = numeric(targetValues.get(canonicalPeriod))
          if (rev && tgt !== null) {
            values.set(canonicalPeriod, (tgt / rev) * 100)
          }
        }
      })
    }
    const projection = scenarioResult?.scenario
    const projectionPeriod = scenarioResult?.base?.period
    if (mode !== 'actual' && sourceTab === 'income' && projection && projectionPeriod) {
      const projectedValues = {
        revenue: projection.revenue,
        cost_of_goods_sold: numeric(projection.revenue) !== null && numeric(projection.gross_profit) !== null
          ? projection.revenue - projection.gross_profit
          : null,
        gross_profit: projection.gross_profit,
        operating_profit: projection.operating_profit,
        net_income: projection.net_income,
        gross_margin_pct: projection.gross_margin_pct,
        operating_margin_pct: numeric(projection.operating_profit) !== null && numeric(projection.revenue) !== null && numeric(projection.revenue) !== 0
          ? projection.operating_profit / projection.revenue * 100
          : null,
        net_margin_pct: projection.net_margin_pct,
      }
      if (Object.prototype.hasOwnProperty.call(projectedValues, key)) values.set(periodKey(projectionPeriod), projectedValues[key])
    }
    return { key, label, metricUnit, emphasis, values: new Map(periods.map(period => [period, numeric(values.get(periodKey(period)))])) }
  }
  return { periods, rows: baseRows.map(resolveRow), rawRows, resolveRow }
}
