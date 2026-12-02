// Walk the positive predicates of the selected sell rule. Do not infer an exit
// from its fill price: an opening gap or T+2 can change the realised return.
const riskTypes = { gain: 'take_profit', loss: 'stop_loss', drawdown_from_peak: 'trailing_stop' }

export function exitTriggers(condition, definitions, params, isTrue) {
  const found = []
  const visited = new Set()
  function visit(node) {
    if (!node || visited.has(node) || (isTrue && !isTrue(node))) return
    visited.add(node)
    if (node.type === 'ref' && Object.hasOwn(definitions, node.name)) {
      if (node.name === 'take_profit') found.push({ reason: 'take_profit', threshold: null })
      visit(definitions[node.name])
      return
    }
    if (node.type !== 'binary') return
    if (node.op === 'or' || node.op === 'and') {
      visit(node.left)
      visit(node.right)
      return
    }
    const forward = node.op === '>' || node.op === '>='
    if (!forward && node.op !== '<' && node.op !== '<=') return
    const variable = forward ? node.left : node.right
    const limit = forward ? node.right : node.left
    const reason = variable.type === 'ref' && riskTypes[variable.name]
    const threshold = limit.type === 'number' ? limit.value : limit.type === 'ref' ? params[limit.name] : null
    if (typeof reason === 'string' && Number.isFinite(threshold) && threshold > 0)
      found.push({ reason, threshold })
  }
  visit(condition)
  return found
}

export function taggedExitReason(tag) {
  const key = tag?.trim().toLowerCase().replace(/[_-]+/g, ' ')
  if (['tp', 'take profit', 'chốt lời'].includes(key)) return 'take_profit'
  if (['sl', 'stop loss', 'cắt lỗ'].includes(key)) return 'stop_loss'
  if (['trailing stop', 'dừng lỗ từ đỉnh'].includes(key)) return 'trailing_stop'
  return null
}
