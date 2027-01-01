import * as THREE from 'three';
import { laneToX, type CombatEnemyState, type EnemyKind, type LaneIndex } from '../logic/CombatRules';

export interface ActiveEnemy {
  state: CombatEnemyState;
  group: THREE.Group;
  body: THREE.Group;
  spriteMat: THREE.MeshBasicMaterial;
  shieldMesh: THREE.Mesh | null;
  weaknessSprite: THREE.Sprite | null;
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

export interface EnemySpawnOptions {
  variant?: number;
  isLevel2?: boolean;
  weaknessWordId?: string;
  weaknessTrigger?: 'punch' | 'kick' | 'weapon_broadsword' | 'weapon_fan';
  weaknessBadge?: { main: string; sub: string; colorHex: string };
}

const spriteTexCache = new Map<string, THREE.Texture>();
const sharedLoader = new THREE.TextureLoader();

function getEnemyTexture(path: string): THREE.Texture {
  const existing = spriteTexCache.get(path);
  if (existing) return existing;
  const tex = sharedLoader.load(path);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  spriteTexCache.set(path, tex);
  return tex;
}

function makeWeaknessBadgeSprite(main: string, sub: string, colorHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 104;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(9, 16, 30, 0.90)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(10, 10, 300, 84, 24);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colorHex;
  ctx.font = '900 38px "Noto Sans SC", system-ui, sans-serif';
  ctx.fillText(main, 160, sub ? 38 : 54);
  if (sub) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(sub, 160, 74);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }),
  );
  sprite.renderOrder = 18;
  return sprite;
}

function pickSpriteSpec(
  kind: EnemyKind,
  variant: number,
  isLevel2: boolean,
): { file: string; w: number; h: number; centerY: number; hoverRingColor: number } {
  if (kind === 'scout') {
    const isRobot = variant % 2 === 1;
    return {
      file: isRobot
        ? 'assets/sprites/enemy_scout_robot_cutout.png'
        : 'assets/sprites/enemy_scout_alien_cutout.png',
      w: 1.56,
      h: 1.82,
      centerY: 0.92,
      hoverRingColor: isRobot ? 0x38bdf8 : 0x22d3ee,
    };
  }
  if (kind === 'imp') {
    const isOrb = variant % 2 === 1;
    return {
      file: isOrb
        ? 'assets/sprites/enemy_imp_orb_robot_cutout.png'
        : 'assets/sprites/enemy_imp_drone_cutout.png',
      w: 1.44,
      h: 1.44,
      centerY: 1.62,
      hoverRingColor: isOrb ? 0x38bdf8 : 0xa855f7,
    };
  }
  if (kind === 'bruiser') {
    return {
      file: 'assets/sprites/enemy_bruiser_mech_cutout.png',
      w: 1.98,
      h: 2.18,
      centerY: 1.10,
      hoverRingColor: 0xf59e0b,
    };
  }
  return {
    file: isLevel2
      ? 'assets/sprites/enemy_boss_fengmo_cutout.png'
      : 'assets/sprites/enemy_boss_xingba_cutout.png',
    w: 2.65,
    h: 2.98,
    centerY: 1.49,
    hoverRingColor: isLevel2 ? 0xf43f5e : 0xfacc15,
  };
}

export function buildEnemyMesh(
  kind: EnemyKind,
  opts: EnemySpawnOptions = {},
): {
  group: THREE.Group;
  body: THREE.Group;
  spriteMat: THREE.MeshBasicMaterial;
  shieldMesh: THREE.Mesh | null;
  weaknessSprite: THREE.Sprite | null;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  telegraphRing: THREE.Mesh;
} {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const variant = opts.variant ?? 0;
  const isLevel2 = Boolean(opts.isLevel2);
  const spec = pickSpriteSpec(kind, variant, isLevel2);

  // Grounded elliptical contact shadow disc
  const shadowR = kind === 'boss' ? 0.92 : kind === 'bruiser' ? 0.72 : 0.56;
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(shadowR, 28),
    new THREE.MeshBasicMaterial({
      color: 0x050912,
      transparent: true,
      opacity: kind === 'imp' ? 0.28 : 0.45,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.05, 0.54, 1.0);
  shadow.position.y = 0.015;
  group.add(shadow);

  // Subtle glowing floor hover ring tinted by enemy type
  const hoverRing = new THREE.Mesh(
    new THREE.RingGeometry(shadowR * 0.86, shadowR * 1.04, 32),
    new THREE.MeshBasicMaterial({
      color: spec.hoverRingColor,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  hoverRing.rotation.x = -Math.PI / 2;
  hoverRing.position.y = 0.022;
  group.add(hoverRing);

  // Crisp photorealistic transparent cutout standee
  const tex = getEnemyTexture(spec.file);
  const spriteMat = new THREE.MeshBasicMaterial({
    map: tex,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
  });
  const standee = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), spriteMat);
  standee.position.y = spec.centerY;
  body.add(standee);

  // Translucent 3D amber hex energy shield overlay (broken by Kick 踢, Broadsword 刀, or Weakness!)
  let shieldMesh: THREE.Mesh | null = null;
  if (kind === 'bruiser' || kind === 'boss') {
    const sr = kind === 'boss' ? 0.82 : 0.62;
    shieldMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(sr, sr, 0.04, 6),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(sr, 0.036, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    );
    rim.rotation.x = Math.PI / 2;
    shieldMesh.add(rim);
    shieldMesh.rotation.x = Math.PI / 2;
    shieldMesh.position.set(0, kind === 'boss' ? 1.48 : 1.12, 0.22);
    body.add(shieldMesh);
  }

  // Crisp floating HP bar above enemy
  const barY = kind === 'boss' ? 3.12 : kind === 'imp' ? 2.48 : kind === 'bruiser' ? 2.34 : 1.98;
  const barW = kind === 'boss' ? 1.55 : 0.86;
  const hpBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(barW, 0.11),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
  );
  hpBarBg.position.set(0, barY, 0.05);
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(barW - 0.06, 0.07),
    new THREE.MeshBasicMaterial({ color: kind === 'boss' ? 0xf59e0b : 0x22c55e, side: THREE.DoubleSide }),
  );
  hpBarFill.position.set(0, barY, 0.065);
  group.add(hpBarBg, hpBarFill);

  // Optional Mandarin Word-Weakness Badge floating right above the HP bar!
  let weaknessSprite: THREE.Sprite | null = null;
  if (opts.weaknessBadge) {
    weaknessSprite = makeWeaknessBadgeSprite(
      opts.weaknessBadge.main,
      opts.weaknessBadge.sub,
      opts.weaknessBadge.colorHex,
    );
    weaknessSprite.position.set(0, barY + 0.42, 0.12);
    weaknessSprite.scale.set(1.38, 0.45, 1);
    group.add(weaknessSprite);
  }

  // Attack telegraph ring (glows bright red/amber before strike!)
  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(shadowR * 1.02, shadowR * 1.38, 28),
    new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0, side: THREE.DoubleSide }),
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.04;
  group.add(telegraphRing);

  return { group, body, spriteMat, shieldMesh, weaknessSprite, hpBarBg, hpBarFill, telegraphRing };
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

export function spawnEnemy(
  id: number,
  kind: EnemyKind,
  lane: LaneIndex,
  opts: EnemySpawnOptions = {},
): ActiveEnemy {
  const maxHp = kind === 'boss' ? 380 : kind === 'bruiser' ? 130 : kind === 'imp' ? 36 : 48;
  const shieldHp = kind === 'bruiser' ? 55 : kind === 'boss' ? 80 : 0;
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
    weaknessWordId: opts.weaknessWordId,
    weaknessTrigger: opts.weaknessTrigger,
  };
  const built = buildEnemyMesh(kind, { ...opts, variant: opts.variant ?? id });
  built.group.position.set(laneToX(lane), 0, state.z);
  return {
    state,
    ...built,
    attackTimer: 1.05 + Math.random() * 0.9,
    baseSpeed: kind === 'boss' ? 1.40 : kind === 'imp' ? 2.95 : kind === 'bruiser' ? 2.05 : 2.35,
    phase: Math.random() * Math.PI * 2,
    knockbackVel: new THREE.Vector3(),
    hitFlashTimer: 0,
  };
}

export function triggerEnemyHitFlash(enemy: ActiveEnemy, duration = 0.12): void {
  enemy.hitFlashTimer = Math.max(enemy.hitFlashTimer, duration);
  enemy.body.scale.set(1.16, 0.85, 1);
  enemy.body.rotation.z = (Math.random() < 0.5 ? 1 : -1) * 0.08;
  enemy.spriteMat.color.setHex(0xfff6c2);
}

export function updateEnemyHitFlash(enemy: ActiveEnemy, dt: number): void {
  enemy.body.scale.x = THREE.MathUtils.damp(enemy.body.scale.x, 1, 18, dt);
  enemy.body.scale.y = THREE.MathUtils.damp(enemy.body.scale.y, 1, 18, dt);
  enemy.body.scale.z = THREE.MathUtils.damp(enemy.body.scale.z, 1, 18, dt);
  if (enemy.hitFlashTimer <= 0) return;
  enemy.hitFlashTimer -= dt;
  if (enemy.hitFlashTimer <= 0) {
    enemy.hitFlashTimer = 0;
    enemy.spriteMat.color.setHex(0xffffff);
  }
}
