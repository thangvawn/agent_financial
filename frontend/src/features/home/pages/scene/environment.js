/** Connect DOM signals without owning animation or allocating GPU resources. */
export function observeSceneEnvironment(host, state, { resize, syncPlayback }) {
  const measure = () => {
    const { width, height } = host.getBoundingClientRect()
    resize(width, height)
  }
  const visibility = () => syncPlayback()
  const pointer = event => {
    if (event.pointerType === 'touch' || state.reducedMotion || !state.running) return
    const bounds = host.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    state.targetPointer.x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1))
    state.targetPointer.y = Math.max(-1, Math.min(1, 1 - (event.clientY - bounds.top) / bounds.height * 2))
  }
  const resetPointer = () => { state.targetPointer.x = 0; state.targetPointer.y = 0 }
  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
  const intersectionObserver = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(([entry]) => {
      state.visible = entry.isIntersecting
      syncPlayback()
    }, { threshold: 0 })
    : null

  const disconnect = () => {
    resizeObserver?.disconnect()
    intersectionObserver?.disconnect()
    window.removeEventListener('resize', measure)
    document.removeEventListener('visibilitychange', visibility)
    host.removeEventListener('pointermove', pointer)
    host.removeEventListener('pointerleave', resetPointer)
  }

  try {
    const initial = host.getBoundingClientRect()
    state.visible = initial.bottom > 0 && initial.top < window.innerHeight && initial.right > 0 && initial.left < window.innerWidth
    resizeObserver?.observe(host)
    intersectionObserver?.observe(host)
    window.addEventListener('resize', measure)
    document.addEventListener('visibilitychange', visibility)
    host.addEventListener('pointermove', pointer, { passive: true })
    host.addEventListener('pointerleave', resetPointer)
    measure()
    return disconnect
  } catch (error) {
    disconnect()
    throw error
  }
}
