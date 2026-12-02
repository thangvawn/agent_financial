import * as THREE from 'three';
import {CYBER_THEME} from './types';

export function createChartTexture(type: 'candles' | 'terminal' | 'depth'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#061017'; ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#0e2430'; ctx.lineWidth = 1;
  for (let x = 16; x < 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke(); }
  for (let y = 16; y < 128; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }

  if (type === 'candles') {
    let p = 64;
    for (let i = 0; i < 18; i++) {
      const up = Math.sin(i * 1.3) > -0.15; const chg = (Math.sin(i * 2.1) + 1.2) * 6;
      const o = p; const c = up ? o - chg : o + chg;
      p = c; const x = 14 + i * 13;
      ctx.strokeStyle = up ? '#00ff9d' : '#ff4d6d'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x, Math.min(o, c) - 4); ctx.lineTo(x, Math.max(o, c) + 4); ctx.stroke();
      ctx.fillStyle = up ? '#00ff9d' : '#ff4d6d'; ctx.fillRect(x - 3.5, Math.min(o, c), 7, Math.max(3, Math.abs(c - o)));
    }
  } else if (type === 'terminal') {
    ctx.fillStyle = '#00f0ff'; ctx.font = 'bold 9px monospace';
    const lines = ['AGENT WORKSPACE', 'RESEARCH / ANALYSIS', 'DATA > EVIDENCE', 'REVIEW > DECISION', 'MODEL WORKSTATION', 'ILLUSTRATIVE DISPLAY'];
    lines.forEach((l, i) => ctx.fillText(l, 10, 20 + i * 17));
  } else {
    ctx.fillStyle = '#00e5ff33'; ctx.beginPath(); ctx.moveTo(10, 110);
    for (let x = 10; x < 246; x += 10) ctx.lineTo(x, 90 - Math.sin(x * 0.05) * 35);
    ctx.lineTo(246, 110); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 2; ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function buildEnvironment(scene: THREE.Scene): () => void {
  const materials: THREE.Material[] = [];
  const mat = (color: string, roughness = 0.45, metalness = 0.4, emissive = '#000000', emissiveIntensity = 0) => {
    const m = new THREE.MeshStandardMaterial({color, roughness, metalness, emissive, emissiveIntensity});
    materials.push(m); return m;
  };

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, parent: THREE.Object3D = scene) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const cyl = (r: number, h: number, x: number, y: number, z: number, material: THREE.Material, parent: THREE.Object3D = scene) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), material);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };

  const floor = mat(CYBER_THEME.floorBase, 0.82, 0.04);
  const wall = mat(CYBER_THEME.glassWall, 0.72, 0.12);
  const wood = mat(CYBER_THEME.deskSurface, 0.68, 0.12);
  const root = document.documentElement;
  function matchFinishes() {
    const daylight = root.dataset.officeTheme === 'light';
    floor.color.set(daylight ? CYBER_THEME.floorBase : '#414a50');
    wall.color.set(daylight ? CYBER_THEME.glassWall : '#566466');
    wood.color.set(daylight ? CYBER_THEME.deskSurface : '#948573');
  }
  matchFinishes();
  const themeObserver = new MutationObserver(matchFinishes);
  themeObserver.observe(root, {attributes:true, attributeFilter:['data-office-theme']});

  box(30, 0.7, 22, 0, -0.58, 0, mat(CYBER_THEME.bg, 0.9, 0.1));
  box(28.8, 0.22, 20.8, 0, -0.12, 0, floor);
  const grid = new THREE.GridHelper(28, 28, CYBER_THEME.floorGridNeon, CYBER_THEME.floorGridPrimary);
  grid.scale.z = 20 / 28;
  grid.position.y = 0.005; (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.35;
  scene.add(grid);

  const neonMat = mat(CYBER_THEME.neonCyan, 0.2, 0.9, CYBER_THEME.neonCyan, 0.85);
  box(28, 0.025, 0.04, 0, 0.01, 10, neonMat); box(0.04, 0.025, 20, 14, 0.01, 0, neonMat);
  box(28.8, 4.2, 0.3, 0, 1.95, -10.4, wall);
  box(0.3, 3.2, 20.8, -14.4, 1.45, 0, wall);

  // Central Debate Round Table (Nơi Bò & Gấu ngồi tranh luận)
  const debateTableGroup = new THREE.Group(); debateTableGroup.position.set(1.5, 0, -0.5); scene.add(debateTableGroup);
  cyl(0.35, 1.05, 0, 0.52, 0, mat(CYBER_THEME.deskMetal, 0.3, 0.8), debateTableGroup);
  cyl(2.2, 0.12, 0, 1.08, 0, wood, debateTableGroup);
  cyl(2.24, 0.02, 0, 1.15, 0, mat(CYBER_THEME.neonCyan, 0.1, 0.9, CYBER_THEME.neonCyan, 0.25), debateTableGroup);
  // Debate Chairs around central table
  [-1.7, 1.7].forEach(dx => box(0.7, 0.1, 0.7, dx, 0.55, 0, mat(CYBER_THEME.chairFabric, 0.5, 0.3), debateTableGroup));
  box(0.7, 0.1, 0.7, 0, 0.55, -1.7, mat(CYBER_THEME.chairFabric, 0.5, 0.3), debateTableGroup);

  const chartTex = createChartTexture('candles'); const termTex = createChartTexture('terminal'); const depthTex = createChartTexture('depth');
  const deskLegMat = mat(CYBER_THEME.deskMetal, 0.4, 0.8);
  const monBezel = mat('#0b141a', 0.6, 0.5);
  const screenMat = (tex: THREE.CanvasTexture) => { const m = new THREE.MeshBasicMaterial({map: tex}); materials.push(m); return m; };

  const desk = (x: number, z: number, accentColor: string = CYBER_THEME.neonCyan) => {
    const group = new THREE.Group(); group.position.set(x, 0, z); scene.add(group);
    box(2.9, 0.14, 1.45, 0, 1.16, 0, wood, group);
    box(2.92, 0.02, 0.03, 0, 1.23, 0.72, mat(accentColor, 0.1, 0.9, accentColor, 0.45), group);
    [-1.2, 1.2].forEach(dx => box(0.1, 1.1, 1.1, dx, 0.55, 0, deskLegMat, group));
    cyl(0.04, 0.55, 0, 1.5, -0.3, deskLegMat, group);
    const centerMon = box(1.25, 0.72, 0.06, 0, 1.82, -0.28, monBezel, group);
    const centerScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.67), screenMat(chartTex));
    centerScreen.position.set(0, 0, 0.032); centerMon.add(centerScreen);
    const leftMon = box(0.78, 0.62, 0.05, -0.98, 1.8, -0.15, monBezel, group); leftMon.rotation.y = 0.38;
    const leftScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.58), screenMat(termTex));
    leftScreen.position.set(0, 0, 0.027); leftMon.add(leftScreen);
    const rightMon = box(0.78, 0.62, 0.05, 0.98, 1.8, -0.15, monBezel, group); rightMon.rotation.y = -0.38;
    const rightScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.58), screenMat(depthTex));
    rightScreen.position.set(0, 0, 0.027); rightMon.add(rightScreen);
    box(0.9, 0.12, 0.85, 0, 0.66, 0.95, mat(CYBER_THEME.chairFabric, 0.5, 0.3), group);
    box(0.85, 0.85, 0.1, 0, 1.05, 1.35, mat(CYBER_THEME.chairFabric, 0.5, 0.3), group);
    cyl(0.08, 0.6, 0, 0.3, 0.95, mat(CYBER_THEME.chairFrame, 0.4, 0.8), group);
  };

  desk(-10.3, -6.2, CYBER_THEME.neonCyan); desk(-5.6, -6.2, CYBER_THEME.neonCyan);
  desk(-10.3, -2.0, CYBER_THEME.neonCyan); desk(-5.6, -2.0, CYBER_THEME.neonCyan);
  desk(-1.1, -6.2, CYBER_THEME.neonEmerald); desk(4.1, -6.2, CYBER_THEME.neonCoral);
  desk(1.5, -4.2, CYBER_THEME.neonPurple); desk(8.3, -5.5, CYBER_THEME.neonAmber);
  desk(-6.9, 3.8, CYBER_THEME.neonCoral); desk(-1.1, 3.8, CYBER_THEME.neonEmerald);
  desk(-4.0, 5.9, CYBER_THEME.neonCyan); desk(8.1, 4.3, CYBER_THEME.neonAmber);

  // Architectural details: plants and equipment racks make each zone legible in 3D.
  for (const [x, z] of [[-12, 8], [12, -8], [12, 8]]) {
    cyl(0.43, 0.65, x, 0.33, z, mat('#5f7779', .85, .1));
    cyl(0.08, 1.05, x, 1.05, z, mat('#526f59', .9, 0));
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(.48, 12, 8), mat('#648c72', .85, 0));
      leaf.scale.set(.58, 1.15, .72);
      leaf.position.set(x + Math.cos(i * 2.4) * .35, 1.35 + (i % 2) * .35, z + Math.sin(i * 2.4) * .35);
      leaf.rotation.z = Math.cos(i * 2.4) * .7; leaf.castShadow = true; scene.add(leaf);
    }
  }
  for (const x of [7, 9.1, 11.2]) {
    box(1.3, 2.8, .8, x, 1.4, -9.6, mat('#263841', .6, .6));
    for (let i = 0; i < 7; i++) {
      box(1.05, .22, .05, x, .35 + i * .34, -9.17, mat('#536770', .45, .4));
      box(.06, .05, .06, x + .4, .35 + i * .34, -9.13, neonMat);
    }
  }

  return () => {
    themeObserver.disconnect();
    chartTex.dispose(); termTex.dispose(); depthTex.dispose();
    materials.forEach(m => m.dispose());
  };
}
