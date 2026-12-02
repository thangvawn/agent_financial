import { Color, Mesh, Points, Scene } from 'three'
import { createCelestialGeometry } from './geometry'
import { createSceneMaterials } from './materials'
import { scenePalette, SKY, viewHalfHeight } from './state'

/** A depth-separated star field, volumetric plume and emissive light source. */
export function createSceneWorld() {
  const scene = new Scene()
  scene.background = new Color('#050507')
  const geometries = new Set()
  const palette = createSceneMaterials()
  const track = geometry => { geometries.add(geometry); return geometry }
  const dispose = () => {
    geometries.forEach(geometry => geometry.dispose())
    geometries.clear()
    palette.dispose()
    scene.clear()
  }

  try {
    const geometry = createCelestialGeometry(track)
    const volume = new Mesh(geometry.volume, palette.materials.volume)
    const stars = new Points(geometry.stars, palette.materials.stars)
    const dust = new Points(geometry.dust, palette.materials.dust)
    const flare = new Mesh(geometry.flare, palette.materials.flare)
    volume.name = 'Volumetric amber cloud'
    stars.name = 'Depth-separated stars'
    dust.name = 'Flowing light particles'
    flare.name = 'White light source'
    for (const [index, object] of [volume, stars, dust, flare].entries()) {
      object.frustumCulled = false
      object.renderOrder = index
      scene.add(object)
    }
    const halfHeight = viewHalfHeight()
    return {
      scene,
      setAppearance(ticker) { palette.setPalette(scenePalette(ticker)) },
      update(state) {
        palette.update(state, halfHeight)
        flare.position.set(SKY.headX * halfHeight * state.viewport.aspect, SKY.headY * halfHeight, 0)
        stars.rotation.z = Math.sin(state.elapsed * .022) * .002
      },
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}
