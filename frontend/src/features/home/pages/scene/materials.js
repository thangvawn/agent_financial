import { AdditiveBlending, Color, ShaderMaterial, Vector2 } from 'three'
import { SKY } from './state'
import { volumeVertex, volumeFragment, starVertex, starFragment, flareVertex, flareFragment } from './shaders'

export function createSceneMaterials() {
  const time = { value: 0 }
  const viewHalf = { value: new Vector2(10, 5) }
  const head = { value: new Vector2(SKY.headX, SKY.headY) }
  const hot = { value: new Color('#ffe9b3') }
  const common = { transparent: true, depthWrite: false, depthTest: false, toneMapped: false, blending: AdditiveBlending }
  const volume = new ShaderMaterial({
    ...common, vertexShader: volumeVertex, fragmentShader: volumeFragment,
    uniforms: { uTime: time, uViewHalf: viewHalf, uHead: head, uHot: hot, uWarm: { value: new Color('#ff9a21') }, uTail: { value: new Color('#f4470a') } },
  })
  const starUniforms = dust => ({
    uTime: time, uViewHalf: viewHalf, uHead: head,
    uPixelRatio: { value: 1 }, uDensity: { value: 1 }, uDust: { value: dust ? 1 : 0 },
  })
  const stars = new ShaderMaterial({ ...common, vertexColors: true, vertexShader: starVertex, fragmentShader: starFragment, uniforms: starUniforms(false) })
  const dust = new ShaderMaterial({ ...common, vertexColors: true, vertexShader: starVertex, fragmentShader: starFragment, uniforms: starUniforms(true) })
  const flare = new ShaderMaterial({ ...common, vertexShader: flareVertex, fragmentShader: flareFragment, uniforms: { uTime: time, uHot: hot } })
  const materials = { volume, stars, dust, flare }
  return {
    materials,
    setPalette(palette) {
      volume.uniforms.uTail.value.set(palette.tail)
      volume.uniforms.uWarm.value.set(palette.warm)
      hot.value.set(palette.hot)
    },
    update(state, halfHeight) {
      const { aspect, pixelRatio } = state.viewport
      time.value = state.elapsed
      viewHalf.value.set(halfHeight * aspect, halfHeight)
      for (const material of [stars, dust]) {
        material.uniforms.uPixelRatio.value = pixelRatio
        material.uniforms.uDensity.value = Math.min(1, Math.max(.68, aspect / 1.35))
      }
    },
    dispose() { Object.values(materials).forEach(material => material.dispose()) },
  }
}
