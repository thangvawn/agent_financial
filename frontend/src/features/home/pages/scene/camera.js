import { PerspectiveCamera } from 'three'
import { SKY } from './state'

export function createSceneCamera() {
  const camera = new PerspectiveCamera(SKY.fieldOfView, 1, 0.1, 100)
  camera.position.set(0, 0, SKY.cameraZ)
  return {
    camera,
    resize(width, height) {
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    },
    update(state) {
      // Real parallax between near stars, the light cloud and distant stars.
      camera.position.set(state.pointer.x * 0.18, state.pointer.y * 0.12, SKY.cameraZ)
      camera.lookAt(state.pointer.x * 0.035, state.pointer.y * 0.025, 0)
    },
  }
}
