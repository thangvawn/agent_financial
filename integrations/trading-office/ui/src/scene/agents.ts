import * as THREE from 'three';
import {qualityLabel} from '../quality';
import type {AgentView} from '../types';
import {createAvatarMesh} from './avatar';
import {AGENT_POSITIONS, DEBATE_POSITIONS, CYBER_THEME, type Person3D} from './types';

export function createAgentManager(
  scene: THREE.Scene, labelsContainer: HTMLElement, hitTargets: THREE.Object3D[], onSelect: (id: string) => void
) {
  const people = new Map<string, Person3D>();
  const materials: THREE.Material[] = [];

  const addPerson = (agent: AgentView, index: number): Person3D => {
    const [x, z] = AGENT_POSITIONS[agent.id] || [index - 6, 0];
    const basePos = new THREE.Vector3(x, 0, z);
    const targetPos = basePos.clone();
    const avatar = createAvatarMesh(agent, materials);
    avatar.group.position.copy(basePos); scene.add(avatar.group);

    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.3, 1.2), new THREE.MeshBasicMaterial({visible: false}));
    hit.position.y = 1.1; hit.userData.agentId = agent.id; avatar.group.add(hit); hitTargets.push(hit);

    const screen = document.createElement('button'); screen.type = 'button'; screen.className = 'scene-agent-label';
    screen.hidden = true; screen.addEventListener('click', () => onSelect(agent.id));

    const thoughtBubble = document.createElement('div');
    thoughtBubble.className = 'scene-thought-bubble'; thoughtBubble.hidden = true;
    thoughtBubble.innerHTML = `<div class="thought-badge">💭 ${agent.label}</div><span class="thought-text">Đang suy nghĩ…</span>`;
    const thoughtContent = thoughtBubble.querySelector<HTMLSpanElement>('.thought-text')!;

    const leader = document.createElement('div');
    leader.hidden = true;
    leader.style.cssText = 'position:absolute;height:1px;background:' + agent.color + ';opacity:0.5;transform-origin:0 0;pointer-events:none;';
    labelsContainer.appendChild(leader); labelsContainer.appendChild(screen); labelsContainer.appendChild(thoughtBubble);

    const person: Person3D = {
      id: agent.id, role: agent.role, team: agent.team, group: avatar.group,
      baseRing: avatar.baseRing, outerRing: avatar.outerRing, ringMat: avatar.ringMat, outerRingMat: avatar.outerRingMat,
      body: avatar.body, head: avatar.head, visor: avatar.visor, legLeft: avatar.legLeft, legRight: avatar.legRight,
      armLeft: avatar.armLeft, armRight: avatar.armRight, screen, leader, thoughtBubble, thoughtContent,
      point: new THREE.Vector3(x, 2.5, z), basePos, targetPos, walkCycle: Math.random() * 6,
      status: agent.status, color: agent.color,
    };
    people.set(agent.id, person); return person;
  };

  return {
    people,
    update(agents: AgentView[], selectedId: string | null = null) {
      agents.forEach((agent, index) => {
        const p = people.get(agent.id) || addPerson(agent, index);
        p.status = agent.status; p.thought = agent.thought;
        const isRun = agent.status === 'running';
        const isSel = agent.id === selectedId;

        // Task & Role-specific Navigation: Tranh luận thì lên bàn trung tâm, Research thì ở bàn riêng gõ phím
        const isDebateTeam = ['bull', 'bear', 'research_manager'].includes(agent.id);
        if (isDebateTeam && (isRun || agent.status === 'completed')) {
          const seat = DEBATE_POSITIONS[agent.id];
          if (seat) p.targetPos.set(seat[0], 0, seat[1]);
        } else if (agent.id === 'portfolio_manager' && isRun) {
          const seat = DEBATE_POSITIONS.portfolio_manager;
          if (seat) p.targetPos.set(seat[0], 0, seat[1]);
        } else {
          p.targetPos.copy(p.basePos);
        }

        const warning = qualityLabel(agent);
        const icon = warning ? '⚠' : isRun ? '●' : agent.status === 'completed' ? '✓' : '';
        p.screen.textContent = `${icon ? icon + ' ' : ''}${agent.label}`;
        const color = agent.status === 'error' ? CYBER_THEME.neonCoral :
                      warning ? CYBER_THEME.neonAmber :
                      agent.status === 'completed' ? CYBER_THEME.neonEmerald : agent.color;

        p.screen.style.borderColor = isSel ? '#ffffff' : color;
        p.screen.style.boxShadow = isSel || isRun ? `0 0 14px ${color}80` : `0 2px 6px #0008`;
        p.ringMat.color.set(color); p.outerRingMat.color.set(color);
        (p.visor.material as THREE.MeshBasicMaterial).color.set(isRun ? '#ffffff' : color);

        const isAnalysis = ['market', 'social', 'news', 'fundamentals'].includes(agent.id) ||
                           (agent.team && agent.team.toLowerCase() === 'analysis');
        const hasThought = isRun || (isSel && p.thought);
        p.thoughtBubble.classList.toggle('visible', !!hasThought);
        if (hasThought) {
          const prefix = isDebateTeam ? '🔥 [Tranh biện]' : isAnalysis ? '💬 [Độc thoại nội tâm]' : '⚡ [Thực thi]';
          p.thoughtBubble.querySelector('.thought-badge')!.textContent = `${prefix} ${agent.label}`;
          p.thoughtContent.textContent = p.thought || (agent.tool ? `Gõ lệnh gọi ${agent.tool}…` : 'Đang nghiên cứu và đối chiếu số liệu…');
          p.thoughtBubble.style.borderColor = color;
        }
      });
    },
    animate(now: number, motion: boolean, selectedId: string | null) {
      for (const [id, p] of people) {
        const isRun = p.status === 'running';
        const isSel = id === selectedId;
        const distToTarget = p.group.position.distanceTo(p.targetPos);

        if (motion && distToTarget > 0.18) {
          // Walking to destination (di chuyển bước đi có chủ đích)
          p.walkCycle += 0.055;
          p.group.position.lerp(p.targetPos, 0.04);
          p.point.copy(p.group.position).setY(2.5);
          p.group.lookAt(p.targetPos.x, p.group.position.y, p.targetPos.z);
          p.legLeft.rotation.x = Math.sin(p.walkCycle * 2.6) * 0.48;
          p.legRight.rotation.x = -Math.sin(p.walkCycle * 2.6) * 0.48;
          p.armLeft.rotation.x = -Math.sin(p.walkCycle * 2.6) * 0.35;
          p.armRight.rotation.x = Math.sin(p.walkCycle * 2.6) * 0.35;
          p.body.position.y = 1.05 + Math.abs(Math.sin(p.walkCycle * 5.2)) * 0.04;
        } else if (motion) {
          p.legLeft.rotation.x = 0; p.legRight.rotation.x = 0;
          p.point.copy(p.group.position).setY(2.5);

          const isDebater = ['bull', 'bear', 'research_manager'].includes(id);
          const isAtDebateTable = isDebater && p.targetPos.distanceTo(p.basePos) > 0.5;
          const isAnalysis = ['market', 'social', 'news', 'fundamentals'].includes(id) ||
                             (p.team && p.team.toLowerCase() === 'analysis');

          if (isAtDebateTable) {
            // Ngồi/Đứng tại bàn tranh luận trung tâm: Đối mặt nhau tranh cãi sôi nổi
            p.group.lookAt(1.5, p.group.position.y, -0.5);
            if (isRun) {
              p.armRight.rotation.x = -1.1 + Math.sin(now * 0.012) * 0.36;
              p.armLeft.rotation.x = -0.5 + Math.cos(now * 0.008) * 0.22;
              p.head.rotation.y = Math.sin(now * 0.008) * 0.18;
              p.body.position.y = 1.05 + Math.sin(now * 0.006) * 0.03;
            } else {
              p.armRight.rotation.x = -0.5; p.armLeft.rotation.x = -0.5;
            }
          } else if (isAnalysis && (isRun || isSel)) {
            // Ngồi tại bàn riêng Research (Market, Sentiment, News, Fundamentals):
            // Quay mặt về phía bàn máy tính (-Z)
            p.group.rotation.set(0, Math.PI, 0);
            if (isRun) {
              // Gõ phím liên tục + đầu nhìn qua lại 3 màn hình
              p.armLeft.rotation.x = -1.25 + Math.sin(now * 0.026) * 0.14;
              p.armRight.rotation.x = -1.25 + Math.cos(now * 0.026) * 0.14;
              p.head.rotation.y = Math.sin(now * 0.005) * 0.26;
              p.head.rotation.x = 0.14;
              p.body.position.y = 1.05 + Math.sin(now * 0.003) * 0.01;
            } else {
              // Đang xem xét/chọn agent: ngồi hướng màn hình máy tính
              p.armLeft.rotation.x = -0.7; p.armRight.rotation.x = -0.7;
              p.head.rotation.set(0.1, 0, 0);
              p.body.position.y = 1.05;
            }
          } else {
            // Trạng thái nghỉ bình thường tại vị trí
            p.group.rotation.set(0, 0, 0);
            p.armLeft.rotation.x = 0; p.armRight.rotation.x = 0;
            p.head.rotation.set(0, 0, 0);
            p.body.position.y = 1.05 + Math.sin(now * 0.002) * 0.01;
          }

          p.outerRing.scale.setScalar(isRun ? 1 + Math.sin(now * 0.006) * 0.25 : 1);
          p.outerRingMat.opacity = isRun ? 0.35 + Math.sin(now * 0.006) * 0.25 : 0.15;
          p.ringMat.opacity = isSel ? 0.95 : isRun ? 0.8 : 0.3;
        }
      }
    },
    dispose() {
      materials.forEach(m => m.dispose());
      people.forEach(p => { p.screen.remove(); p.leader.remove(); p.thoughtBubble.remove(); });
      people.clear();
    },
  };
}
