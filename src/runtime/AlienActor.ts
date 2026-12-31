import * as THREE from 'three';
import { laneToX, type CombatEnemyState, type EnemyKind, type LaneIndex } from '../logic/CombatRules';

export interface ActiveEnemy {
  state: CombatEnemyState;
  group: THREE.Group;
  body: THREE.Group;
  shieldMesh: THREE.Mesh | null;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  telegraphRing: THREE.Mesh;
  attackTimer: number;
  baseSpeed: number;
  phase: number;
  knockbackVel: THREE.Vector3;
}

export interface Projectile {
  mesh: THREE.Mesh;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  velZ: number;
  fromPlayer: boolean;
  isFanWave: boolean;
  damage: number;
  dead: boolean;
}

export interface PickupItem {
  id: number;
  kind: 'red_envelope' | 'jade_tea';
  mesh: THREE.Group;
  lane: LaneIndex;
  x: number;
  z: number;
  life: number;
  dead: boolean;
}

export function buildEnemyMesh(kind: EnemyKind): {
  group: THREE.Group;
  body: THREE.Group;
  shieldMesh: THREE.Mesh | null;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  telegraphRing: THREE.Mesh;
} {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  let shieldMesh: THREE.Mesh | null = null;

  if (kind === 'scout') {
    // Emerald-green martial arts alien hovering on glowing cyan saucer ring!
    const green = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.38, metalness: 0.12 });
    const cyan = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.9, roughness: 0.2 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.25 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });

    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.50, 0.14, 24), cyan);
    saucer.position.y = 0.26;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.32, 8, 12), green);
    torso.position.y = 0.72;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 14), gold);
    belt.position.y = 0.58;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 14), green);
    head.scale.set(1.12, 0.95, 0.92);
    head.position.y = 1.18;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), eyeMat);
    eyeL.scale.set(1, 1.25, 0.6);
    eyeL.position.set(-0.10, 1.20, 0.21);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.10;
    const antL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.24, 8), cyan);
    antL.position.set(-0.14, 1.46, 0);
    antL.rotation.z = 0.38;
    const antR = antL.clone();
    antR.position.x = 0.14;
    antR.rotation.z = -0.38;
    const fistL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), green);
    fistL.position.set(-0.34, 0.84, 0.18);
    const fistR = fistL.clone();
    fistR.position.x = 0.34;
    body.add(saucer, torso, belt, head, eyeL, eyeR, antL, antR, fistL, fistR);
  } else if (kind === 'imp') {
    // Airborne Nebula Hover-Imp — great target for Battle Fan wind crescents!
    const teal = new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.32 });
    const violet = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x6d28d9, emissiveIntensity: 0.4 });
    const amber = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), teal);
    orb.position.y = 1.65;
    const headband = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 8, 20), new THREE.MeshStandardMaterial({ color: 0xe63946 }));
    headband.rotation.x = Math.PI / 2;
    headband.position.y = 1.76;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), amber);
    eyeL.position.set(-0.12, 1.68, 0.27);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.12;
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.05), violet);
    wingL.position.set(-0.46, 1.70, -0.05);
    wingL.rotation.z = 0.28;
    const wingR = wingL.clone();
    wingR.position.x = 0.46;
    wingR.rotation.z = -0.28;
    body.add(orb, headband, eyeL, eyeR, wingL, wingR);
  } else if (kind === 'bruiser') {
    // Bulky violet dojo bruiser with breakable amber hexagonal energy shield!
    const purple = new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.42 });
    const vest = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xe7bd54, metalness: 0.85, roughness: 0.25 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.68, 0.18, 20), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 }));
    disc.position.y = 0.18;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.84, 0.46), vest);
    torso.position.y = 0.84;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), purple);
    head.position.y = 1.48;
    const bracerL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.24), brass);
    bracerL.position.set(-0.52, 0.92, 0.14);
    const bracerR = bracerL.clone();
    bracerR.position.x = 0.52;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    eye.position.set(0, 1.50, 0.24);
    body.add(disc, torso, head, bracerL, bracerR, eye);

    // Translucent amber energy shield (broken cleanly by Kick 踢 or Broadsword 刀!)
    shieldMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 0.04, 6),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.34, side: THREE.DoubleSide }),
    );
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.03, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    );
    rim.rotation.x = Math.PI / 2;
    shieldMesh.add(rim);
    shieldMesh.rotation.x = Math.PI / 2;
    shieldMesh.position.set(0, 0.98, 0.44);
    body.add(shieldMesh);
  } else {
    // Towering Golden-Armored Commander Xing-Ba Boss!
    const gold = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.85, roughness: 0.24 });
    const obsidian = new THREE.MeshStandardMaterial({ color: 0x1e1b2e, metalness: 0.55, roughness: 0.4 });
    const crimson = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.55, side: THREE.DoubleSide });
    const cyan = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.4 });

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.78, 12), obsidian);
    legL.position.set(-0.24, 0.40, 0);
    const legR = legL.clone();
    legR.position.x = 0.24;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.94, 0.56), gold);
    chest.position.y = 1.24;
    const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), gold);
    pauldronL.position.set(-0.62, 1.56, 0);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.62;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 14), obsidian);
    head.position.y = 1.98;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.34, 6), gold);
    crown.position.y = 2.34;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.10), cyan);
    visor.position.set(0, 1.98, 0.26);
    const cape = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.55), crimson);
    cape.position.set(0, 1.05, -0.36);
    cape.rotation.x = 0.14;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.045, 10, 32), cyan);
    halo.position.set(0, 1.90, -0.34);
    // Twin golden dragon horns, jade chest core crystal & glowing cyan energy halberd!
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 8), gold);
    hornL.position.set(-0.26, 2.26, 0.04);
    hornL.rotation.z = 0.55;
    const hornR = hornL.clone();
    hornR.position.x = 0.26;
    hornR.rotation.z = -0.55;
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 1.25 }),
    );
    core.position.set(0, 1.28, 0.30);
    const halberdShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.35, 10), gold);
    halberdShaft.position.set(0.88, 1.24, 0.28);
    halberdShaft.rotation.z = -0.18;
    const halberdBlade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.035), cyan);
    halberdBlade.position.set(1.06, 2.24, 0.28);
    halberdBlade.rotation.z = -0.18;
    body.add(legL, legR, chest, pauldronL, pauldronR, head, crown, hornL, hornR, visor, core, halberdShaft, halberdBlade, cape, halo);
  }

  // Crisp floating HP bar above enemy
  const barY = kind === 'boss' ? 2.75 : kind === 'imp' ? 2.32 : 1.92;
  const barW = kind === 'boss' ? 1.45 : 0.82;
  const hpBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(barW, 0.11),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
  );
  hpBarBg.position.set(0, barY, 0);
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(barW - 0.06, 0.07),
    new THREE.MeshBasicMaterial({ color: kind === 'boss' ? 0xf59e0b : 0x22c55e, side: THREE.DoubleSide }),
  );
  hpBarFill.position.set(0, barY, 0.015);
  group.add(hpBarBg, hpBarFill);

  // Attack telegraph ring (glows bright red/amber before strike!)
  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.78, 28),
    new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0, side: THREE.DoubleSide }),
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.04;
  group.add(telegraphRing);

  return { group, body, shieldMesh, hpBarBg, hpBarFill, telegraphRing };
}

export function createPickupMesh(kind: 'red_envelope' | 'jade_tea'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'red_envelope') {
    const env = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.42, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xd92638, emissive: 0x7f1d1d, emissiveIntensity: 0.4 }),
    );
    const seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.06, 16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }),
    );
    seal.rotation.x = Math.PI / 2;
    g.add(env, seal);
  } else {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.10, 0.18, 16),
      new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.45 }),
    );
    g.add(cup);
  }
  return g;
}

export function spawnEnemy(id: number, kind: EnemyKind, lane: LaneIndex): ActiveEnemy {
  const maxHp = kind === 'boss' ? 420 : kind === 'bruiser' ? 140 : kind === 'imp' ? 45 : 64;
  const shieldHp = kind === 'bruiser' ? 60 : kind === 'boss' ? 80 : 0;
  const state: CombatEnemyState = {
    id,
    kind,
    lane,
    z: -4.9,
    y: 0,
    hp: maxHp,
    maxHp,
    shieldHp,
    staggerSec: 0,
    telegraphType: 'none',
    telegraphTimer: 0,
    telegraphDuration: kind === 'boss' ? 1.35 : 1.15,
    dead: false,
  };
  const built = buildEnemyMesh(kind);
  built.group.position.set(laneToX(lane), 0, state.z);
  return {
    state,
    ...built,
    attackTimer: 1.9 + Math.random() * 1.4,
    baseSpeed: kind === 'boss' ? 0.65 : kind === 'imp' ? 1.55 : kind === 'bruiser' ? 1.05 : 1.35,
    phase: Math.random() * Math.PI * 2,
    knockbackVel: new THREE.Vector3(),
  };
}
