// Visual declarations can only reference named, already-compiled series.
export function strategyPlots(code, bars, strategy) {
  const render = code.split(/^\s*render:\s*$/m)[1]
  if (!render) return []
  const plots = []
  let pane = 'main'
  for (const raw of render.split('\n')) {
    const line = raw.trim()
    const panel = /^panel\s+(\w+):$/.exec(line)
    if (panel) {
      pane = panel[1]
      continue
    }
    const match = /^(line|band|hist)\s+(\w+)\s+as\s+"([^"]+)"(?:\s+in\s+(\w+))?/.exec(line)
    if (!match || plots.length >= 16) continue
    const [, kind, variable, title, color] = match
    const series = strategy.values(variable)
    if (!series) continue
    for (const field of kind === 'band' ? ['upper', 'middle', 'lower'] : [null]) {
      const values = series.map((value, i) => {
        const number = field ? value?.[field] : value
        return Number.isFinite(number) ? { time: bars[i].time, value: number } : { time: bars[i].time }
      })
      plots.push({ kind, pane, title: field ? title + ' ' + field : title, color, values })
    }
  }
  return plots
}
