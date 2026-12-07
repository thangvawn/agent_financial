const STUDY_MATCHERS = [
  { id: 'ema', label: 'EMA 21', pattern: /\bema\b/i },
  { id: 'sma', label: 'SMA 20', pattern: /\bsma\b/i },
  { id: 'bb', label: 'Bollinger (20, 2)', pattern: /\b(bb|bollinger)\b/i },
  { id: 'rsi', label: 'RSI 14', pattern: /\brsi\b/i },
  { id: 'macd', label: 'MACD (12, 26, 9)', pattern: /\bmacd\b/i },
  { id: 'volume', label: 'Khối lượng', pattern: /(\bvolume\b|khối lượng)/i },
]

export function detectQuantStudies(msg) {
  if (!msg) return []
  const corpus = [
    msg.answer || '',
    ...(Array.isArray(msg.bullets) ? msg.bullets : []),
    msg.suggested_dsl || '',
  ].join('\n')
  if (!corpus.trim()) return []
  return STUDY_MATCHERS
    .filter(({ pattern }) => pattern.test(corpus))
    .map(({ id, label }) => ({ id, label }))
}
