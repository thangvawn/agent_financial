import { applyBinary, parseExpression } from '../../simulation-lab/utils/quantaExpression.js'

export const WORKBOOK_FORMULAS = {
  cost_of_goods_sold: 'REVENUE - GROSS_PROFIT',
  gross_margin_pct: 'GROSS_PROFIT / REVENUE * 100',
  operating_margin_pct: 'OPERATING_PROFIT / REVENUE * 100',
  net_margin_pct: 'NET_INCOME / REVENUE * 100',
  free_cash_flow: 'OPERATING_CASH_FLOW - ABS(CAPEX)',
  cash_conversion_pct: 'OPERATING_CASH_FLOW / NET_INCOME * 100',
  current_ratio: 'CURRENT_ASSETS / CURRENT_LIABILITIES',
  quick_ratio: '(CURRENT_ASSETS - INVENTORY) / CURRENT_LIABILITIES',
  debt_to_equity: 'DEBT / EQUITY',
  roe_pct: 'NET_INCOME / EQUITY * 100',
  roa_pct: 'NET_INCOME / TOTAL_ASSETS * 100',
  ocf_to_net_income: 'OPERATING_CASH_FLOW / NET_INCOME',
}

// Workbook drafts created before the identifiers were standardized use display labels.
function normalize(formula) {
  return formula.trim().replace(/^=/, '').toUpperCase()
    .replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-')
    .replace(/\|CAPITAL EXPENDITURE\|/g, 'ABS(CAPEX)')
    .replace(/SHAREHOLDERS[’'] EQUITY/g, 'EQUITY')
    .replace(/OPERATING INCOME/g, 'OPERATING_PROFIT')
    .replace(/NET INCOME|GROSS PROFIT|OPERATING CASH FLOW|CURRENT ASSETS|CURRENT LIABILITIES|TOTAL ASSETS/g,
      name => name.replaceAll(' ', '_'))
}

// Only registered arithmetic trees reach the evaluator. Parentheses, whitespace and
// the conventional fraction or percent presentations of a margin are interchangeable.
const templates = new Map()
for (const [key, expression] of Object.entries(WORKBOOK_FORMULAS)) {
  const forms = new Map()
  const add = (source, scale = 1) => forms.set(JSON.stringify(parseExpression(source)), scale)
  add(expression)
  if (expression.endsWith(' * 100')) {
    const [numerator, denominator] = expression.slice(0, -6).split(' / ')
    add(`${numerator} / ${denominator}`, 100)
    add(`${numerator} * 100 / ${denominator}`)
    add(`100 * ${numerator} / ${denominator}`)
    add(`100 * (${numerator} / ${denominator})`)
  }
  templates.set(key, forms)
}

function evaluate(node, readOperand) {
  if (node.type === 'ref') return readOperand(node.name.toLowerCase())
  if (node.type === 'number') return node.value
  if (node.type === 'call') {
    const arg = evaluate(node.args[0], readOperand)
    return Number.isFinite(arg) ? Math.abs(arg) : null
  }
  return applyBinary(node.op, evaluate(node.left, readOperand), evaluate(node.right, readOperand))
}

export function checkWorkbookFormula(key, formula, readOperand) {
  const source = normalize(formula)
  const invalid = { valid: false, value: null, message: 'Công thức chưa đúng' }
  let value
  if (!templates.has(key)) {
    if (source.trim() !== key.toUpperCase()) return invalid
    value = readOperand(key)
  } else {
    if (source.length > 1024) return invalid
    try {
      const tree = parseExpression(source)
      const scale = templates.get(key).get(JSON.stringify(tree))
      if (scale === undefined) return invalid
      const result = evaluate(tree, readOperand)
      value = Number.isFinite(result) ? result * scale : null
    } catch {
      return invalid
    }
  }
  return Number.isFinite(value) ? { valid: true, value, message: 'Công thức hợp lệ' }
    : { valid: false, value: null, message: 'Thiếu dữ liệu hoặc mẫu số bằng 0' }
}
