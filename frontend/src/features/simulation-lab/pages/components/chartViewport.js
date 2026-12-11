// Animate explicit navigation on the logical time axis so drawings and price
// series continue to use the chart's native time / coordinate mapping.
export function createChartNavigator(chart, host, getBarCount) {
  const time = chart.timeScale()
  const count = getBarCount || (() => chart.panes()[0]?.getSeries()[0]?.data().length || 0)
  let frame = null
  let target = null
  let smoothWheel = false

  function cancel() {
    if (frame !== null) cancelAnimationFrame(frame)
    frame = null
    target = null
  }

  function move(next, animate) {
    const current = time.getVisibleLogicalRange()
    cancel()
    if (!animate || !current || current.to <= current.from) {
      time.setVisibleLogicalRange(next)
      return
    }
    target = next
    const start = performance.now()
    function step(now) {
      const elapsed = Math.max(0, Math.min(1, (now - start) / 140))
      const t = 1 - (1 - elapsed) ** 3
      time.setVisibleLogicalRange({
        from: current.from + (next.from - current.from) * t,
        to: current.to + (next.to - current.to) * t,
      })
      if (elapsed < 1) frame = requestAnimationFrame(step)
      else { frame = null; target = null }
    }
    frame = requestAnimationFrame(step)
  }

  function zoom(factor, animate, anchor = 1) {
    const range = target || time.getVisibleLogicalRange()
    if (!range) return
    const span = range.to - range.from
    const width = Math.max(6, Math.min(time.width() / 0.1, span * factor))
    const focus = range.from + span * anchor
    move({ from: focus - width * anchor, to: focus + width * (1 - anchor) }, animate)
  }

  function recent(animate = false) {
    const length = count()
    if (!length) return
    const candles = Math.max(40, Math.min(145, Math.round((time.width() || host.clientWidth) / 8)))
    const right = length - 1 + 3
    move({ from: Math.max(0, right - candles), to: right }, animate)
  }
  function fit(animate = false) {
    const length = count()
    if (!length) return
    if (animate) move({ from: 0, to: length - 1 + time.options().rightOffset }, true)
    else { cancel(); time.fitContent() }
  }

  // A notched mouse wheel sends large steps. Precision trackpad scrolling,
  // pinching and interactions on the axes keep their native handling.
  function wheel(event) {
    if (!smoothWheel || !event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey || event.deltaX) {
      cancel()
      return
    }
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? host.clientHeight : 1)
    const rect = host.getBoundingClientRect()
    const x = event.clientX - rect.left
    if (Math.abs(pixels) < 36 || x < 0 || x >= time.width() || event.clientY >= rect.bottom - time.height()) {
      cancel()
      return
    }
    event.preventDefault()
    event.stopPropagation()
    zoom(Math.exp(Math.max(-240, Math.min(240, pixels)) * 0.0018), true, x / time.width())
  }
  host.addEventListener('wheel', wheel, { capture: true, passive: false })
  host.addEventListener('pointerdown', cancel, true)
  return { zoom, fit, recent, cancel,
    setSmoothWheel(enabled) { smoothWheel = enabled; if (!enabled) cancel() },
    destroy() {
      cancel()
      host.removeEventListener('wheel', wheel, true)
      host.removeEventListener('pointerdown', cancel, true)
    },
  }
}
