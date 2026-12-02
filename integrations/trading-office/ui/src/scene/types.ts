import * as THREE from 'three';
import type {AgentView} from '../types';

export interface OfficeScene {
  update(agents: AgentView[], selectedId?: string | null): void;
  focus(id: string): void;
  zoom(delta: number): void;
  reset(): void;
  setMotion(enabled: boolean): void;
  setVisible(enabled: boolean): void;
  dispose(): void;
}

export interface Person3D {
  id: string;
  role: string;
  team: string;
  group: THREE.Group;
  baseRing: THREE.Mesh;
  outerRing: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  outerRingMat: THREE.MeshBasicMaterial;
  body: THREE.Mesh;
  head: THREE.Mesh;
  visor: THREE.Mesh;
  legLeft: THREE.Mesh;
  legRight: THREE.Mesh;
  armLeft: THREE.Mesh;
  armRight: THREE.Mesh;
  screen: HTMLButtonElement;
  leader: HTMLDivElement;
  thoughtBubble: HTMLDivElement;
  thoughtContent: HTMLSpanElement;
  point: THREE.Vector3;
  basePos: THREE.Vector3;
  targetPos: THREE.Vector3;
  walkCycle: number;
  status: string;
  color: string;
  thought?: string;
}

export interface HologramCore {
  particles: THREE.Points;
  update(now: number, motion: boolean): void;
  dispose(): void;
}

export const AGENT_POSITIONS: Record<string, [number, number]> = {
  market: [-10.3, -5.1],
  social: [-5.6, -5.1],
  news: [-10.3, -0.9],
  fundamentals: [-5.6, -0.9],
  bull: [-1.1, -5.2],
  bear: [4.1, -5.2],
  research_manager: [1.5, -3.2],
  trader: [8.3, -4.4],
  aggressive: [-6.9, 4.8],
  conservative: [-1.1, 4.8],
  neutral: [-4, 6.9],
  portfolio_manager: [8.1, 5.4],
};

export const DEBATE_POSITIONS: Record<string, [number, number]> = {
  bull: [-0.2, -0.5],
  bear: [3.2, -0.5],
  research_manager: [1.5, -2.2],
  trader: [1.5, 1.2],
  portfolio_manager: [1.5, 0.2],
};

export const CYBER_THEME = {
  bg: '#151f25',
  floorBase: '#8b9498',
  floorGridPrimary: '#626f71',
  floorGridNeon: '#64858d',
  deskSurface: '#bdab97',
  deskMetal: '#2d404a',
  chairFabric: '#486766',
  chairFrame: '#30454e',
  glassWall: '#889899',
  neonEmerald: '#8bcea8',
  neonCyan: '#87c8d7',
  neonAmber: '#d6b878',
  neonCoral: '#dc8d96',
  neonPurple: '#a6a5d1',
} as const;
