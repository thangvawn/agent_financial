import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {AgentView} from '../types';
import {createAgentManager} from './agents';
import {buildEnvironment} from './environment';
import {createHologramCore} from './hologram';
import {CYBER_THEME, type OfficeScene} from './types';

export function createOfficeScene(
  container: HTMLElement,
  {onSelect}: {onSelect: (id: string) => void}
): OfficeScene {
  const scene = new THREE.Scene();

  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;

  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label', 'Trading Office 3D. Kéo xoay, cuộn thu phóng, chọn agent để xem báo cáo.');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;';
  container.appendChild(canvas);

  const labels = document.createElement('div');
  labels.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;';
  container.appendChild(labels);
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';

  const camera = new THREE.OrthographicCamera(-19, 19, 15, -15, 0.1, 180);
  camera.position.set(28, 32, 35);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0, 0);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enablePan = true; controls.screenSpacePanning = true;
  controls.minZoom = 0.65; controls.maxZoom = 3.4;
  controls.minPolarAngle = 0.12; controls.maxPolarAngle = Math.PI / 2.15;
  controls.maxTargetRadius = 32; controls.update();

  scene.add(new THREE.HemisphereLight(0xd7ecf1, 0x566b73, 2.5));
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.2);
  sun.position.set(-10, 26, 18); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -22, right: 22, top: 22, bottom: -22});
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const accentCyan = new THREE.PointLight(CYBER_THEME.neonCyan, 2.2, 24);
  accentCyan.position.set(-8, 6, -5); scene.add(accentCyan);
  const accentEmerald = new THREE.PointLight(CYBER_THEME.neonEmerald, 2.0, 24);
  accentEmerald.position.set(6, 6, 4); scene.add(accentEmerald);

  const disposeEnv = buildEnvironment(scene);
  const hologram = createHologramCore(scene);
  const hitTargets: THREE.Object3D[] = [];
  const agentsMgr = createAgentManager(scene, labels, hitTargets, onSelect);

  let selected: string | null = null;
  let motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame = 0; let disposed = false; let visible = true; let focusing = false;
  const targetLook = new THREE.Vector3(0, 0, 0);

  const resize = () => {
    const w = container.clientWidth || 640, h = container.clientHeight || 480;
    renderer.setSize(w, h, false);
    const span = Math.max(14.7, 19 / (w / h));
    camera.left = -span * w / h; camera.right = span * w / h; camera.top = span; camera.bottom = -span;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize); observer.observe(container); resize();

  const pointer = new THREE.Vector2(); const raycaster = new THREE.Raycaster();
  let down = [0, 0];
  const pointerDown = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
  const pointerUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(hitTargets)[0];
    if (hit) onSelect(hit.object.userData.agentId);
  };
  canvas.addEventListener('pointerdown', pointerDown); canvas.addEventListener('pointerup', pointerUp);

  const projected = new THREE.Vector3();
  const render = (now: number) => {
    if (disposed || !visible || document.hidden) return;
    if (focusing && controls.target.distanceTo(targetLook) > 0.05) {
      controls.target.lerp(targetLook, 0.08); controls.update();
    } else { focusing = false; controls.update(); }

    hologram.update(now, motion);
    agentsMgr.animate(now, motion, selected);

    const w = container.clientWidth, h = container.clientHeight;
    for (const [, p] of agentsMgr.people) {
      projected.copy(p.point).project(camera);
      const inView = projected.z >= -1 && projected.z <= 1 &&
                     projected.x >= -0.96 && projected.x <= 0.96 &&
                     projected.y >= -0.96 && projected.y <= 0.96;

      if (!inView) {
        p.screen.hidden = true;
        p.leader.hidden = true;
        p.thoughtBubble.hidden = true;
        continue;
      }

      p.screen.hidden = p.id !== selected && p.status !== 'running' && p.status !== 'error';
      p.leader.hidden = true;
      const sx = Math.round((projected.x * 0.5 + 0.5) * w);
      const sy = Math.round((-projected.y * 0.5 + 0.5) * h);

      p.screen.style.left = `${sx}px`;
      p.screen.style.top = `${sy}px`;

      const showBubble = p.thoughtBubble.classList.contains('visible');
      p.thoughtBubble.hidden = !showBubble;
      if (showBubble) {
        p.thoughtBubble.style.left = `${sx}px`;
        p.thoughtBubble.style.top = `${sy - 28}px`;
      }
    }

    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  };
  const onVisibility=()=>{cancelAnimationFrame(frame);if(visible&&!document.hidden&&!disposed)frame=requestAnimationFrame(render);};
  document.addEventListener('visibilitychange',onVisibility);
  frame = requestAnimationFrame(render);

  return {
    update(agents, selectedId = null) { selected = selectedId; agentsMgr.update(agents, selectedId); },
    focus(id) {
      const p = agentsMgr.people.get(id);
      if (p) { focusing = true; targetLook.copy(p.group.position); camera.zoom = 1.75; camera.updateProjectionMatrix(); }
    },
    zoom(delta) {
      camera.zoom = THREE.MathUtils.clamp(camera.zoom * (delta > 0 ? 1.2 : 1 / 1.2), 0.65, 3.4);
      camera.updateProjectionMatrix();
    },
    reset() {
      focusing = false; camera.position.set(28, 32, 35);
      targetLook.set(0, 0, 0); controls.target.set(0, 0, 0);
      camera.zoom = 1; camera.updateProjectionMatrix(); controls.update();
    },
    setVisible(enabled) { visible = enabled; cancelAnimationFrame(frame); if (enabled) { resize(); frame = requestAnimationFrame(render); } },
    setMotion(enabled) { motion = enabled; controls.enableDamping = enabled; },
    dispose() {
      disposed = true; cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',onVisibility); observer.disconnect();
      controls.dispose(); canvas.removeEventListener('pointerdown', pointerDown); canvas.removeEventListener('pointerup', pointerUp);
      disposeEnv(); hologram.dispose(); agentsMgr.dispose();
      renderer.dispose(); canvas.remove(); labels.remove();
    },
  };
}
