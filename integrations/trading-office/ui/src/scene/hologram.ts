import * as THREE from 'three';
import {CYBER_THEME, type HologramCore} from './types';

export function createHologramCore(scene: THREE.Scene): HologramCore {
  // Ambient Quantum Data Stream Particles
  const pCount = 140;
  const pGeom = new THREE.BufferGeometry();
  const positions = new Float32Array(pCount * 3);
  const vels = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 28;
    positions[i * 3 + 1] = 0.4 + Math.random() * 3.8;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    vels[i] = 0.003 + Math.random() * 0.006;
  }
  pGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: CYBER_THEME.neonCyan,
    size: 0.12,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(pGeom, pMat);
  scene.add(particles);

  // Bull & Bear Debate Optical Link
  const beamMat = new THREE.LineBasicMaterial({
    color: CYBER_THEME.neonCyan,
    transparent: true,
    opacity: 0.35,
  });
  const beamGeom = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-1.1, 1.8, -5.2),
    new THREE.Vector3(1.5, 2.2, -4.7),
    new THREE.Vector3(4.1, 1.8, -5.2),
  ]);
  const debateBeam = new THREE.Line(beamGeom, beamMat);
  scene.add(debateBeam);

  return {
    particles,
    update(now: number, motion: boolean) {
      if (!motion) return;
      beamMat.opacity = 0.2 + Math.sin(now * 0.004) * 0.2;
      const pos = pGeom.attributes.position.array as Float32Array;
      for (let i = 0; i < pCount; i++) {
        pos[i * 3 + 1] += vels[i];
        if (pos[i * 3 + 1] > 4.2) pos[i * 3 + 1] = 0.3;
      }
      pGeom.attributes.position.needsUpdate = true;
    },
    dispose() {
      pGeom.dispose(); pMat.dispose();
      beamGeom.dispose(); beamMat.dispose();
      scene.remove(particles); scene.remove(debateBeam);
    },
  };
}
