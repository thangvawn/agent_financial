import assert from 'node:assert/strict'
import test from 'node:test'
import { checkWorkbookFormula } from '../features/bctc/utils/workbookFormula.js'

test('grades ratios from their operands and applies percentage formatting once', () => {
  const check = formula => checkWorkbookFormula('net_margin_pct', formula,
    key => ({ revenue: 200, net_income: 20 })[key])
  for (const input of ['=NET_INCOME / REVENUE', '= (net_income / revenue) × 100', '=100 * net_income / revenue']) {
    assert.equal(check(input).value, 10)
  }
  for (const input of ['=NET_INCOME + REVENUE', '=REVENUE / NET_INCOME', '=10', '=NET_INCOME / REVENUE + 0.1']) {
    assert.equal(check(input).valid, false)
    assert.equal(check(input).value, null)
  }
})

test('preserves missing operands, zero denominators and legacy free cash flow expressions', () => {
  const check = revenue => checkWorkbookFormula('gross_margin_pct', 'gross_profit / revenue',
    key => key === 'gross_profit' ? 15 : revenue)
  assert.equal(check(0).value, null)
  assert.equal(check(null).valid, false)
  const cash = checkWorkbookFormula('free_cash_flow', 'Operating Cash Flow − |Capital Expenditure|',
    key => ({ operating_cash_flow: 100, capex: -30 })[key])
  assert.equal(cash.value, 70)
})
