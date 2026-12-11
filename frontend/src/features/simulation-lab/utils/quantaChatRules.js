// Shared with the server-side Node runner. Parsing only depends on the request text.
function normalize(prompt) {
  if (typeof prompt !== 'string') return ''
  return prompt.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd').replace(/\s+/g, ' ').trim()
}

const authoringPrefix = /^(?:(?:hay|vui long|please) )?(?:viet|tao|sinh|lap|write|generate|create|build) (?:(?:cho toi|for me) )?(?:(?:mot|a|an) )?(?:chien luoc|strategy|dsl|code)\b/
const entry = /(?:mua(?: vao)?|buy|enter long) (?:khi|neu|when|if|on) /.source
const exit = /(?:ban(?: ra)?|thoat(?: vi the)?|sell|exit(?: long)?|close long) (?:khi|neu|when|if|on) /.source
const startsWithEntry = new RegExp('^' + entry)
const includesExit = new RegExp('\\b' + exit)
const questionOrExplanation = /[?？]|\b(?:giai thich|phan tich|tai sao|vi sao|y nghia|nghia la|la gi|la sao|hop ly|the nao|nen mua|nen ban|co nen|hien tai|hom nay|bay gio|chua|khong|lieu|explain|analy[sz]e|why|what|should|today|right now|currently|please explain|is this|does this)\b/
const negationOrOrder = /\b(?:dung (?:mua|ban|viet|tao|dat)|not|never|don't|don’t|dat lenh|gui lenh|khop lenh|mua ngay|ban ngay|order|orders|execute|submit)\b/

export function quantRuleIntent(prompt) {
  const text = normalize(prompt)
  if (negationOrOrder.test(text)) return null
  if (authoringPrefix.test(text) && !/\b(?:giai thich|explain|tai sao|why)\b/.test(text)) return 'strategy'
  if (questionOrExplanation.test(text)) return null
  return startsWithEntry.test(text) && includesExit.test(text) ? 'strategy' : null
}

const average = /((?:ema|sma)\s*(?:\(\s*\d{1,4}\s*\)|\d{1,4}))/.source
const above = /cat (?:len(?: tren)?|tu duoi len)|cross(?:es)? (?:above|over|up)|crossover/.source
const below = /cat (?:xuong(?: duoi)?|tu tren xuong)|cross(?:es)? (?:below|under|down)|crossunder/.source
const upward = new RegExp('^(?:' + above + ')$')
const cross = average + ' (' + above + '|' + below + ') ' + average
const separator = /(?:\s*[,;.]+\s*(?:(?:va|and|then) )?| (?:va|and|then) | )/.source
const completeRule = new RegExp('^' + entry + cross + separator + exit + cross + '[.!]?$')

function parseAverage(text) {
  const kind = text.slice(0, 3)
  const period = Number(text.match(/\d+/)[0])
  return { kind, period, id: kind + period, label: kind.toUpperCase() + ' ' + period }
}

export function explicitCrossStrategy(prompt) {
  const text = normalize(prompt)
  const authored = authoringPrefix.test(text) ? text.replace(/(?:\s+duoc khong)?[?？]$/, '') : text
  const body = authored.replace(authoringPrefix, '').replace(/^\s*:\s*|^\s+/, '')
  const match = completeRule.exec(body)
  if (!match || !quantRuleIntent(text)) return null

  const averagesByLeg = [match[1], match[3], match[4], match[6]].map(parseAverage)
  const [buyLeft, buyRight, sellLeft, sellRight] = averagesByLeg
  const averages = [...new Map(averagesByLeg.map(ma => [ma.id, ma])).values()]
  if (averages.some(ma => ma.period < 1 || ma.period > 2000)) return null

  const buyUp = upward.test(match[2])
  const sellUp = upward.test(match[5])
  const colors = ['cyan', 'amber', 'purple', 'teal']
  const dsl = [
    'strategy "Moving Average Cross"',
    'params:',
    '  risk_size = 30pct',
    'detect:',
    ...averages.map(ma => '  ' + ma.id + ' = ' + ma.kind + '(market.close, ' + ma.period + ')'),
    'act:',
    '  when ' + buyLeft.id + (buyUp ? ' crossover ' : ' crossunder ') + buyRight.id + ' and not position.is_long:',
    '    enter long with wnav risk_size',
    '  when ' + sellLeft.id + (sellUp ? ' crossover ' : ' crossunder ') + sellRight.id + ' and position.is_long:',
    '    close long',
    'render:',
    '  panel main:',
    ...averages.map((ma, i) => '    line ' + ma.id + ' as "' + ma.label + '" in ' + colors[i]),
  ]
  return {
    mode: 'strategy',
    answer: 'Chiến lược mở và đóng vị thế mua theo giao cắt của các đường trung bình trên giá đóng cửa.',
    bullets: [
      'Mua khi ' + buyLeft.label + (buyUp ? ' cắt lên ' : ' cắt xuống ') + buyRight.label + '. Tỷ trọng mặc định mỗi lần mua là 30%.',
      'Đóng toàn bộ vị thế khi ' + sellLeft.label + (sellUp ? ' cắt lên ' : ' cắt xuống ') + sellRight.label + '.',
    ],
    suggested_dsl: dsl.join('\n'),
    suggested_order: null,
  }
}
