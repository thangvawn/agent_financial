import { BoxGeometry, BufferAttribute, BufferGeometry, PlaneGeometry } from 'three'

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/** Positions have real depth; the vertex shader adapts the frustum on resize. */
function starGeometry(count, seed, dust = false) {
  const random = seededRandom(seed)
  const positions = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const phases = new Float32Array(count)
  const brightness = new Float32Array(count)
  const colors = new Float32Array(count * 3)
  const seeds = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    positions.set([(random() * 2 - 1) * 1.12, (random() * 2 - 1) * 1.12, random() * 26 - 20], i * 3)
    const bright = random()
    sizes[i] = dust ? 1.5 + bright * 2.8 : 2.2 + Math.pow(bright, 2.8) * 8.5
    phases[i] = random() * Math.PI * 2
    brightness[i] = dust ? 0.28 + random() * 0.58 : 0.42 + Math.pow(random(), 1.45) * 0.92
    seeds[i] = random()
    const warm = random()
    colors.set(dust ? [1, .67 + warm * .22, .25 + warm * .35] : [0.83 + warm * .17, .87 + warm * .13, 1 - warm * .12], i * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('aSize', new BufferAttribute(sizes, 1))
  geometry.setAttribute('aPhase', new BufferAttribute(phases, 1))
  geometry.setAttribute('aBrightness', new BufferAttribute(brightness, 1))
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 1))
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  return geometry
}

export function createCelestialGeometry(track) {
  return {
    // The cloud is sampled inside a 3D box, not painted onto a 2D canvas.
    volume: track(new BoxGeometry(90, 32, 22)),
    stars: track(starGeometry(3000, 32491)),
    dust: track(starGeometry(1100, 82931, true)),
    flare: track(new PlaneGeometry(8.5, 8.5)),
  }
}
