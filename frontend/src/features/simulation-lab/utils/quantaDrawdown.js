export function drawdownHistory(curve, capital) {
  let peak = capital,
    peakTime = curve[0]?.time ?? null
  let worst = 0,
    from = null,
    trough = null,
    recovered = null,
    target = null
  const series = curve.map(({ time, equity }) => {
    if (target !== null && recovered === null && equity >= target) recovered = time
    if (equity >= peak) {
      peak = equity
      peakTime = time
    }
    const depth = peak > 0 ? (100 * (peak - equity)) / peak : 0
    if (depth > worst) {
      worst = depth
      from = peakTime
      trough = time
      target = peak
      recovered = null
    }
    return { time, value: depth === 0 ? 0 : -depth }
  })
  return { series, worst, from, trough, recovered }
}
