import { WEAPON_CATALOG, type WeaponId } from './WeaponCatalog';

export type LaneIndex = -1 | 0 | 1;
export type Posture = 'standing' | 'squat_mabu' | 'guard';
export type EnemyKind = 'scout' | 'imp' | 'bruiser' | 'boss';
export type EnemyAttackType = 'none' | 'lane_lunge' | 'high_beam' | 'plasma_orb';

export interface CombatEnemyState {
  id: number;
  kind: EnemyKind;
  lane: LaneIndex;
  z: number; // Starts near mirror (-5.0), moves toward player (+2.8)
  y: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  staggerSec: number;
  telegraphType: EnemyAttackType;
  telegraphTimer: number; // >0 counts down to attack impact
  telegraphDuration: number;
  dead: boolean;
  weaknessWordId?: string;
  weaknessTrigger?: 'punch' | 'kick' | 'weapon_broadsword' | 'weapon_fan';
}

export interface HitResult {
  hit: boolean;
  damage: number;
  shieldBroken: boolean;
  staggered: boolean;
  critical: boolean;
  killed: boolean;
  qiGain: number;
}

export const COACH_COLLISION_RADIUS = 1.3;
export const COACH_SIDELINE_X = -3.75;
export const COACH_SIDELINE_Z = -2.45;

export function laneToX(lane: LaneIndex): number {
  return lane * 2.05;
}

export function resolveEnemyCoachSeparation(
  enemyX: number,
  enemyZ: number,
  coachX: number,
  coachZ: number,
  minDist = COACH_COLLISION_RADIUS,
): { collided: boolean; x: number; z: number; pushZ: number } {
  const dx = enemyX - coachX;
  const dz = enemyZ - coachZ;
  const dist = Math.hypot(dx, dz);
  if (dist >= minDist) {
    return { collided: false, x: enemyX, z: enemyZ, pushZ: 0 };
  }
  let nx = 0;
  let nz = -1;
  if (dist < 0.0001) {
    const rawX = enemyX >= coachX ? 1 : -1;
    const rawZ = -0.35;
    const len = Math.hypot(rawX, rawZ);
    nx = rawX / len;
    nz = rawZ / len;
  } else {
    nx = dx / dist;
    nz = dz / dist;
  }
  const targetDist = minDist + 0.02;
  const outX = coachX + nx * targetDist;
  const outZ = Math.max(-5.1, Math.min(2.1, coachZ + nz * targetDist));
  return { collided: true, x: outX, z: outZ, pushZ: -5.2 };
}

export function clampLane(value: number): LaneIndex {
  if (value <= -1) return -1;
  if (value >= 1) return 1;
  return 0;
}

export function canHitEnemy(
  playerLane: LaneIndex,
  enemy: CombatEnemyState,
  weaponId: WeaponId,
  isKick: boolean,
): boolean {
  if (enemy.dead) return false;
  const spec = WEAPON_CATALOG[weaponId];
  const maxZ = isKick ? 4.3 : spec.rangeZ;
  // Player sits around z = +2.8; enemy approaching from z = -5.0
  const dist = Math.abs(2.8 - enemy.z);
  // Generous arcade reach so strikes feel crisp and never frustratingly whiff!
  if (dist > maxZ + 1.25) return false;
  const laneDist = Math.abs(playerLane - enemy.lane);
  const allowedLane = isKick ? 0 : spec.laneSplash;
  // Flying imps are easy to hit with Fan projectile, Kick, or jump-punch in the same lane
  return laneDist <= allowedLane;
}

export function resolveStrike(
  enemy: CombatEnemyState,
  weaponId: WeaponId,
  opts: {
    isKick?: boolean;
    isHeavy?: boolean;
    kickMultiplier?: number;
    qiGainMultiplier?: number;
    combo?: number;
    matchedWeakness?: boolean;
  } = {},
): HitResult {
  if (enemy.dead) {
    return { hit: false, damage: 0, shieldBroken: false, staggered: false, critical: false, killed: false, qiGain: 0 };
  }
  const spec = WEAPON_CATALOG[weaponId];
  const isKick = Boolean(opts.isKick);
  const isHeavy = Boolean(opts.isHeavy);
  const matchedWeakness = Boolean(opts.matchedWeakness);
  const kickMult = opts.kickMultiplier ?? 1;
  const qiMult = opts.qiGainMultiplier ?? 1;
  const combo = opts.combo ?? 0;

  let baseDmg = isKick
    ? 36 * kickMult
    : isHeavy
      ? spec.heavyDamage
      : spec.damage;

  let shieldBroken = false;
  let staggered = false;
  let critical = false;

  // Mandarin Word-Weakness bonus: instant shield shatter + 1.85x Mandarin Crit!
  if (matchedWeakness) {
    if (enemy.shieldHp > 0) {
      enemy.shieldHp = 0;
      shieldBroken = true;
    }
    enemy.staggerSec = Math.max(enemy.staggerSec, 2.2);
    staggered = true;
    critical = true;
    baseDmg = Math.round(baseDmg * 1.85);
  } else if (enemy.shieldHp > 0) {
    if (isKick || spec.breaksShield) {
      enemy.shieldHp = 0;
      enemy.staggerSec = Math.max(enemy.staggerSec, 2.4);
      shieldBroken = true;
      staggered = true;
      baseDmg = Math.round(baseDmg * 1.35);
    } else {
      // Glancing hit still chips shield slightly so player never feels stuck
      enemy.shieldHp = Math.max(0, enemy.shieldHp - Math.round(baseDmg * 0.45));
      baseDmg = Math.max(6, Math.round(baseDmg * 0.35));
      if (enemy.shieldHp === 0) {
        shieldBroken = true;
        staggered = true;
        enemy.staggerSec = Math.max(enemy.staggerSec, 2.0);
      }
    }
  } else if (enemy.staggerSec > 0) {
    critical = true;
    baseDmg = Math.round(baseDmg * spec.critMultiplier);
  }

  // Interrupt enemy lunge telegraph when hit hard
  if (enemy.telegraphType === 'lane_lunge' && (isKick || isHeavy || spec.breaksShield || baseDmg >= 28)) {
    enemy.telegraphType = 'none';
    enemy.telegraphTimer = 0;
    staggered = true;
    enemy.staggerSec = Math.max(enemy.staggerSec, 0.9);
  }

  // Gentle combo bonus (caps at +40%)
  const comboScale = 1 + Math.min(0.4, combo * 0.025);
  const damage = Math.round(baseDmg * comboScale);
  enemy.hp = Math.max(0, enemy.hp - damage);
  const killed = enemy.hp === 0;
  if (killed) enemy.dead = true;

  const rawQi =
    ((killed ? 14 : shieldBroken ? 16 : critical ? 10 : 6) + (matchedWeakness ? 8 : 0)) * qiMult;
  return {
    hit: true,
    damage,
    shieldBroken,
    staggered,
    critical,
    killed,
    qiGain: Math.round(rawQi),
  };
}

export function resolveEnemyAttackAgainstPlayer(
  attack: EnemyAttackType,
  playerLane: LaneIndex,
  enemyLane: LaneIndex,
  posture: Posture,
): { outcome: 'hit' | 'dodged_squat' | 'dodged_lane' | 'blocked'; damage: number; qiGain: number } {
  if (attack === 'high_beam') {
    if (posture === 'squat_mabu') {
      return { outcome: 'dodged_squat', damage: 0, qiGain: 18 };
    }
    if (posture === 'guard') {
      return { outcome: 'blocked', damage: 4, qiGain: 8 };
    }
    return { outcome: 'hit', damage: 14, qiGain: 0 };
  }

  if (attack === 'lane_lunge') {
    if (playerLane !== enemyLane) {
      return { outcome: 'dodged_lane', damage: 0, qiGain: 10 };
    }
    if (posture === 'guard') {
      return { outcome: 'blocked', damage: 2, qiGain: 12 };
    }
    return { outcome: 'hit', damage: 11, qiGain: 0 };
  }

  if (attack === 'plasma_orb') {
    if (playerLane !== enemyLane) {
      return { outcome: 'dodged_lane', damage: 0, qiGain: 6 };
    }
    if (posture === 'guard') {
      return { outcome: 'blocked', damage: 2, qiGain: 10 };
    }
    return { outcome: 'hit', damage: 10, qiGain: 0 };
  }

  return { outcome: 'dodged_lane', damage: 0, qiGain: 0 };
}

export function computeRank(score: number, maxCombo: number, hpRemaining: number): 'S' | 'A' | 'B' | 'C' {
  const perf = score + maxCombo * 60 + hpRemaining * 15;
  if (perf >= 8500) return 'S';
  if (perf >= 5200) return 'A';
  if (perf >= 2600) return 'B';
  return 'C';
}
