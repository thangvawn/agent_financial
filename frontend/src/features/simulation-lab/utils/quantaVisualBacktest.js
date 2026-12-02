export const VISUAL_MODELS = {
  ema_cross: 'Giao cắt EMA và khối lượng',
  rsi_reversion: 'RSI quá bán / quá mua',
  bb_breakout: 'Phá dải Bollinger',
}
export const DEFAULT_RULES = {
  fast: 9,
  slow: 21,
  rsi: 14,
  oversold: 32,
  overbought: 70,
  band: 20,
  multiple: 2,
  take: 8,
  stop: 4,
  trailing: 2.5,
  size: 30,
}

export function visualBacktestCode(model, p) {
  if (!Object.hasOwn(VISUAL_MODELS, model)) throw new Error('Chọn mô hình tín hiệu.')
  if (model === 'ema_cross' && Number(p.fast) >= Number(p.slow))
    throw new Error('EMA nhanh phải ngắn hơn EMA chậm.')
  if (model === 'rsi_reversion' && Number(p.oversold) >= Number(p.overbought))
    throw new Error('Ngưỡng quá bán phải thấp hơn ngưỡng quá mua.')
  const risk = ['gain >= take_profit_pct', 'loss >= stop_loss_pct', 'drawdown_from_peak >= trailing_stop']
  let params, detect, render
  if (model === 'ema_cross') {
    params = [`fast_len = ${p.fast} in [2..199]`, `slow_len = ${p.slow} in [3..200]`]
    detect = [
      'fast = ema(market.close, fast_len)',
      'slow = ema(market.close, slow_len)',
      'vol = sma(market.volume, 20)',
      p.volumeFilter === false ? 'enter_rule = fast crossover slow' : 'enter_rule = fast crossover slow and market.volume > vol * 1.2',
    ]
    render = ['panel main:', '  line fast as "EMA nhanh" in cyan', '  line slow as "EMA chậm" in amber']
  } else if (model === 'rsi_reversion') {
    params = [
      `rsi_len = ${p.rsi} in [2..100]`,
      `buy_level = ${p.oversold} in [1..99]`,
      `sell_level = ${p.overbought} in [1..99]`,
    ]
    detect = ['r = rsi(market.close, rsi_len)', 'enter_rule = r < buy_level']
    risk.unshift('r > sell_level')
    render = ['panel rsi:', '  line r as "RSI" in purple']
  } else {
    params = [`band_len = ${p.band} in [3..200]`, `multiple = ${p.multiple} in [0.1..10]`]
    detect = ['bb = bbands(market.close, band_len, multiple)', 'enter_rule = market.close > bb.upper']
    render = ['panel main:', '  band bb as "Bollinger" in blue']
  }
  params.push(
    `take_profit_pct = ${p.take}pct in [0.1pct..100pct]`,
    `stop_loss_pct = ${p.stop}pct in [0.1pct..100pct]`,
    `trailing_stop = ${p.trailing}pct in [0.1pct..100pct]`,
    `position_size = ${p.size}pct in [1pct..100pct]`,
  )
  return [
    `strategy "${VISUAL_MODELS[model]}"`,
    'params:',
    ...params.map((v) => '  ' + v),
    'detect:',
    ...detect.map((v) => '  ' + v),
    'act:',
    '  when enter_rule and not position.is_long:',
    '    enter long with wnav position_size',
    `  when position.is_long and (${risk.join(' or ')}):`,
    '    close long',
    'render:',
    ...render.map((v) => '  ' + v),
  ].join('\n')
}
