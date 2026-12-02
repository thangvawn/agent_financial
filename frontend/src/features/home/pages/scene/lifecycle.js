import { ACESFilmicToneMapping, SRGBColorSpace, WebGLRenderer } from 'three'
import { createSceneCamera } from './camera'
import { observeSceneEnvironment } from './environment'
import { createSceneState, advanceScene } from './state'
import { createSceneWorld } from './world'

/** Owns one canvas, one animation loop and every resource/listener it creates. */
export function mountMarketScene(host, preferences, onStatus) {
  const state = createSceneState()
  let renderer
  let world
  let disconnect
  let disposed = false
  let hasSize = false
  let looping = false
  let previousTime = null
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const view = createSceneCamera()

  const dispose = () => {
    if (disposed) return
    disposed = true
    disconnect?.()
    canvas.removeEventListener('webglcontextlost', contextLost)
    renderer?.setAnimationLoop(null)
    // Three schedules its next RAF after the current callback returns. Stop
    // again after it unwinds; the synchronous stop already disables scene work.
    if (renderer) queueMicrotask(() => renderer.setAnimationLoop(null))
    world?.dispose()
    renderer?.dispose()
    renderer?.forceContextLoss()
    canvas.remove()
  }
  const fail = () => {
    dispose()
    onStatus('fallback')
  }
  function contextLost(event) {
    event.preventDefault()
    fail()
  }
  const draw = () => {
    if (disposed || !hasSize || !state.visible || document.hidden) return
    try {
      world.update(state)
      view.update(state)
      renderer.render(world.scene, view.camera)
    } catch { fail() }
  }
  const tick = time => {
    if (previousTime !== null && time - previousTime < 1000 / 30 - 0.5) return
    const delta = previousTime === null ? 0 : (time - previousTime) / 1000
    previousTime = time
    advanceScene(state, delta)
    draw()
  }
  const syncPlayback = () => {
    if (disposed) return
    const animate = hasSize && state.visible && !document.hidden && state.running && !state.reducedMotion
    if (animate !== looping) {
      looping = animate
      previousTime = null
      renderer.setAnimationLoop(animate ? tick : null)
    }
    if (!animate) draw()
  }
  const setPreferences = ({ activeTicker, theme, running, reducedMotion }) => {
    if (disposed) return
    state.running = running
    state.reducedMotion = reducedMotion
    if (reducedMotion) {
      state.pointer.x = 0
      state.pointer.y = 0
      state.targetPointer.x = 0
      state.targetPointer.y = 0
    }
    world.setAppearance(activeTicker, theme)
    draw()
    syncPlayback()
  }

  try {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
    if (!context) {
      fail()
      return { dispose, setPreferences }
    }
    renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
    renderer.outputColorSpace = SRGBColorSpace
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.setClearColor(0x000000, 0)
    world = createSceneWorld()
    state.running = preferences.running
    state.reducedMotion = preferences.reducedMotion
    world.setAppearance(preferences.activeTicker, preferences.theme)
    canvas.addEventListener('webglcontextlost', contextLost)
    host.append(canvas)
    disconnect = observeSceneEnvironment(host, state, {
      resize(width, height) {
        hasSize = width > 0 && height > 0
        if (disposed) return
        if (hasSize) {
          // The volume shader is fill-rate bound; keep its resolution bounded.
          const pixelRatio = Math.min(window.devicePixelRatio || 1, width < 700 ? 1.25 : 1)
          state.viewport = { width, height, aspect: width / height, pixelRatio }
          renderer.setPixelRatio(pixelRatio)
          renderer.setSize(Math.round(width), Math.round(height), false)
          view.resize(width, height)
          draw()
        }
        syncPlayback()
      },
      syncPlayback,
    })
    if (disposed) disconnect()
    else onStatus('ready')
  } catch { fail() }

  return { dispose, setPreferences }
}
