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
  hitFlashTimer: number;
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
    // Sleek dark-bronze & jade armored extraterrestrial Wuxia warrior on brushed-titanium hover disc
    const armor = new THREE.MeshStandardMaterial({ color: 0x1e4d45, roughness: 0.30, metalness: 0.72 });
    const bronze = new THREE.MeshStandardMaterial({ color: 0x8c6d3f, roughness: 0.34, metalness: 0.82 });
    const titanium = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.88 });
    const cyan = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.35, roughness: 0.15 });

    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.12, 24), titanium);
    saucer.position.y = 0.24;
    const saucerGlow = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.025, 8, 28), cyan);
    saucerGlow.rotation.x = Math.PI / 2;
    saucerGlow.position.y = 0.24;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.28), armor);
    torso.position.y = 0.74;
    const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bronze);
    pauldronL.position.set(-0.29, 0.94, 0);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.29;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.30), bronze);
    belt.position.y = 0.52;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), titanium);
    head.scale.set(0.95, 1.08, 1.05);
    head.position.y = 1.24;
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 6), bronze);
    crest.position.set(0, 1.48, -0.02);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.065, 0.09), cyan);
    visor.position.set(0, 1.25, 0.18);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.11), armor);
    armL.position.set(-0.32, 0.76, 0.10);
    armL.rotation.x = -0.5;
    const armR = armL.clone();
    armR.position.x = 0.32;
    body.add(saucer, saucerGlow, torso, pauldronL, pauldronR, belt, head, crest, visor, armL, armR);
  } else if (kind === 'imp') {
    // Sleek dark-titanium & obsidian aerial recon drone with glowing amber optics
    const slate = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.85 });
    const violet = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.32, metalness: 0.72 });
    const amber = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.4 });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.30, 1), slate);
    core.position.y = 1.65;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.028, 8, 24), violet);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.65;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), amber);
    eye.position.set(0, 1.66, 0.26);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.16), slate);
    wingL.position.set(-0.52, 1.72, -0.04);
    wingL.rotation.z = 0.22;
    const wingR = wingL.clone();
    wingR.position.x = 0.52;
    wingR.rotation.z = -0.22;
    body.add(core, ring, eye, wingL, wingR);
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
    attackTimer: 1.05 + Math.random() * 0.9,
    baseSpeed: kind === 'boss' ? 1.45 : kind === 'imp' ? 3.40 : kind === 'bruiser' ? 2.15 : 2.85,
    phase: Math.random() * Math.PI * 2,
    knockbackVel: new THREE.Vector3(),
    hitFlashTimer: 0,
  };
}

export function triggerEnemyHitFlash(enemy: ActiveEnemy, duration = 0.11): void {
  enemy.hitFlashTimer = Math.max(enemy.hitFlashTimer, duration);
  enemy.body.scale.set(1.12, 0.90, 1.12);
  enemy.body.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const mat = mesh.material;
    if (mat instanceof THREE.MeshStandardMaterial) {
      if (mat.userData.baseEmissive === undefined) {
        mat.userData.baseEmissive = mat.emissive.getHex();
        mat.userData.baseEmissiveIntensity = mat.emissiveIntensity;
      }
      mat.emissive.setHex(0xfff4d2);
      mat.emissiveIntensity = 1.25;
    }
  });
}

export function updateEnemyHitFlash(enemy: ActiveEnemy, dt: number): void {
  enemy.body.scale.x = THREE.MathUtils.damp(enemy.body.scale.x, 1, 18, dt);
  enemy.body.scale.y = THREE.MathUtils.damp(enemy.body.scale.y, 1, 18, dt);
  enemy.body.scale.z = THREE.MathUtils.damp(enemy.body.scale.z, 1, 18, dt);
  if (enemy.hitFlashTimer <= 0) return;
  enemy.hitFlashTimer -= dt;
  if (enemy.hitFlashTimer <= 0) {
    enemy.hitFlashTimer = 0;
    enemy.body.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material;
      if (mat instanceof THREE.MeshStandardMaterial && mat.userData.baseEmissive !== undefined) {
        mat.emissive.setHex(mat.userData.baseEmissive as number);
        mat.emissiveIntensity = mat.userData.baseEmissiveIntensity as number;
      }
    });
  }
}
