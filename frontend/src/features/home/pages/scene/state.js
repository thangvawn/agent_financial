export const SKY = Object.freeze({ cameraZ: 12, fieldOfView: 42, headX: 0.56, headY: -0.14 })

const PALETTES = {
  FPT: { tail: '#f4470a', warm: '#ff9a21', hot: '#ffe9b3' },
  HPG: { tail: '#dc3210', warm: '#ff702c', hot: '#ffe0b1' },
  VCB: { tail: '#c15a20', warm: '#e9af49', hot: '#fff2d5' },
}

/** One clock and viewport shared by the volume, particles and camera. */
export function createSceneState() {
  return {
    elapsed: 0,
    running: true,
    reducedMotion: false,
    visible: true,
    viewport: { width: 1, height: 1, aspect: 1, pixelRatio: 1 },
    pointer: { x: 0, y: 0 },
    targetPointer: { x: 0, y: 0 },
  }
}

export function advanceScene(state, delta) {
  if (!state.running || state.reducedMotion) return
  const seconds = Math.min(Math.max(delta, 0), 0.05)
  state.elapsed += seconds
  const smoothing = 1 - Math.exp(-seconds * 3)
  state.pointer.x += (state.targetPointer.x - state.pointer.x) * smoothing
  state.pointer.y += (state.targetPointer.y - state.pointer.y) * smoothing
}

export function scenePalette(ticker) {
  return Object.hasOwn(PALETTES, ticker) ? PALETTES[ticker] : PALETTES.FPT
}

export function viewHalfHeight() {
  return Math.tan(SKY.fieldOfView * Math.PI / 360) * SKY.cameraZ
}
