import * as THREE from 'three';
import type {AgentView} from '../types';

export function createAvatarMesh(agent: AgentView, materials: THREE.Material[]) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({color: agent.color, roughness: 0.25, metalness: 0.75});
  materials.push(bodyMat);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.34), bodyMat);
  body.position.set(0, 1.05, 0); body.castShadow = true; group.add(body);

  const darkMat = new THREE.MeshStandardMaterial({color: '#0c161e', roughness: 0.5, metalness: 0.6});
  materials.push(darkMat);

  // Articulated Legs
  const legGeom = new THREE.BoxGeometry(0.15, 0.52, 0.18);
  const legLeft = new THREE.Mesh(legGeom, darkMat); legLeft.position.set(-0.14, 0.48, 0); group.add(legLeft);
  const legRight = new THREE.Mesh(legGeom, darkMat); legRight.position.set(0.14, 0.48, 0); group.add(legRight);

  // Articulated Arms for Typing & Debating Gestures
  const armGeom = new THREE.BoxGeometry(0.12, 0.48, 0.14);
  const armMat = new THREE.MeshStandardMaterial({color: agent.color, roughness: 0.4, metalness: 0.5});
  materials.push(armMat);
  const armLeft = new THREE.Mesh(armGeom, armMat); armLeft.position.set(-0.32, 1.05, 0); group.add(armLeft);
  const armRight = new THREE.Mesh(armGeom, armMat); armRight.position.set(0.32, 1.05, 0); group.add(armRight);

  // Sleek Visor Helmet
  const headMat = new THREE.MeshStandardMaterial({color: '#142530', roughness: 0.3, metalness: 0.85});
  materials.push(headMat);
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), headMat);
  head.position.set(0, 1.58, 0); head.castShadow = true; group.add(head);

  const visorMat = new THREE.MeshBasicMaterial({color: agent.color}); materials.push(visorMat);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.15), visorMat);
  visor.position.set(0, 1.6, 0.14); group.add(visor);

  // Dual Halo Energy Rings
  const ringMat = new THREE.MeshBasicMaterial({color: agent.color, transparent: true, opacity: 0.45, side: THREE.DoubleSide});
  materials.push(ringMat);
  const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.54, 32), ringMat);
  baseRing.rotation.x = -Math.PI / 2; baseRing.position.y = 0.03; group.add(baseRing);

  const outerRingMat = new THREE.MeshBasicMaterial({color: agent.color, transparent: true, opacity: 0.2, side: THREE.DoubleSide});
  materials.push(outerRingMat);
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.7, 32), outerRingMat);
  outerRing.rotation.x = -Math.PI / 2; outerRing.position.y = 0.02; group.add(outerRing);

  return {group, body, head, visor, legLeft, legRight, armLeft, armRight, baseRing, outerRing, ringMat, outerRingMat};
}
