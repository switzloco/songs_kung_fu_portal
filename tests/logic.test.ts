import { describe, expect, test } from 'bun:test';
import {
  canHitEnemy,
  clampLane,
  computeRank,
  resolveEnemyAttackAgainstPlayer,
  resolveStrike,
  type CombatEnemyState,
} from '../src/logic/CombatRules';
import { getNextPhaseStartTime, getPhaseAtTime, LEVEL_1_EPISODE } from '../src/logic/EpisodeCatalog';
import { LEVEL1_MANDARIN_WORDS, MandarinPromptScheduler } from '../src/logic/MandarinDeck';
import { SessionStats } from '../src/logic/SessionStats';
import { STUDENT_LIST, STUDENT_PROFILES } from '../src/logic/StudentProfiles';
import { getUnlockedWeaponsForPhase, WEAPON_CATALOG } from '../src/logic/WeaponCatalog';

function makeEnemy(overrides: Partial<CombatEnemyState> = {}): CombatEnemyState {
  return {
    id: 1,
    kind: 'scout',
    lane: 0,
    z: 0.2,
    y: 0,
    hp: 60,
    maxHp: 60,
    shieldHp: 0,
    staggerSec: 0,
    telegraphType: 'none',
    telegraphTimer: 0,
    telegraphDuration: 1.2,
    dead: false,
    ...overrides,
  };
}

describe('StudentProfiles', () => {
  test('includes Hugo, Alma, and Valentine with stylized portraits', () => {
    expect(STUDENT_LIST.map((s) => s.id)).toEqual(['hugo', 'alma', 'valentine']);
    expect(STUDENT_PROFILES.hugo.hanzi).toBe('雨果');
    expect(STUDENT_PROFILES.alma.hanzi).toBe('艾玛');
    expect(STUDENT_PROFILES.valentine.hanzi).toBe('瓦伦丁');
  });
});

describe('EpisodeCatalog Level 1', () => {
  test('total duration is exactly 5 minutes (300s) across 6 phases', () => {
    expect(LEVEL_1_EPISODE.totalDurationSec).toBe(300);
    expect(LEVEL_1_EPISODE.phases.length).toBe(6);
    const sum = LEVEL_1_EPISODE.phases.reduce((acc, p) => acc + p.durationSec, 0);
    expect(sum).toBe(300);
  });

  test('phase progression unlocks all 5 combat styles', () => {
    expect(getPhaseAtTime(5).kind).toBe('warmup');
    expect(getPhaseAtTime(50).kind).toBe('scouts');
    expect(getPhaseAtTime(110).kind).toBe('weapons_staff_fan');
    expect(getPhaseAtTime(160).kind).toBe('bruisers_daggers');
    expect(getPhaseAtTime(240).kind).toBe('boss_broadsword');
    expect(getPhaseAtTime(290).kind).toBe('cooldown');
    expect(getUnlockedWeaponsForPhase(0)).toEqual(['fists']);
    expect(getUnlockedWeaponsForPhase(2)).toEqual(['fists', 'staff', 'fan']);
    expect(getUnlockedWeaponsForPhase(3)).toEqual(['fists', 'staff', 'fan', 'daggers']);
    expect(getUnlockedWeaponsForPhase(4)).toEqual(['fists', 'staff', 'fan', 'daggers', 'broadsword']);
  });

  test('skip helper advances to exact next phase start', () => {
    expect(getNextPhaseStartTime(10)).toBe(40);
    expect(getNextPhaseStartTime(45)).toBe(95);
    expect(getNextPhaseStartTime(290)).toBe(300);
  });
});

describe('MandarinDeck & Call-and-Response', () => {
  test('has 12 core words including all 4 weapons and horse stance', () => {
    expect(LEVEL1_MANDARIN_WORDS.length).toBe(12);
    const ids = new Set(LEVEL1_MANDARIN_WORDS.map((w) => w.id));
    for (const req of ['shifu', 'mingbai', 'mabu', 'quan', 'ti', 'dang', 'gun', 'shan', 'bishou', 'dao', 'jiayou', 'xiexie']) {
      expect(ids.has(req)).toBe(true);
    }
  });

  test('scheduler triggers callouts and awards mastery on matching action', () => {
    const sched = new MandarinPromptScheduler();
    const call = sched.update(18, 1, ['punch', 'kick', 'squat', 'guard']);
    expect(call).not.toBeNull();
    const trig = call!.word.trigger!;
    const completed = sched.checkAction(trig);
    expect(completed?.id).toBe(call!.word.id);
    expect(sched.getMastery(call!.word.id)).toBeGreaterThan(0);
  });
});

describe('CombatRules & Weapons', () => {
  test('lane clamping bounds player to -1, 0, +1', () => {
    expect(clampLane(-4)).toBe(-1);
    expect(clampLane(0)).toBe(0);
    expect(clampLane(5)).toBe(1);
  });

  test('staff sweeps adjacent lanes while bare fists focus active lane', () => {
    const sideEnemy = makeEnemy({ lane: 1, z: 0.5 });
    expect(canHitEnemy(0, sideEnemy, 'fists', false)).toBe(false);
    expect(canHitEnemy(0, sideEnemy, 'staff', false)).toBe(true);
    expect(canHitEnemy(0, sideEnemy, 'broadsword', false)).toBe(true);
  });

  test('kick shatters bruiser amber shield and twin daggers deal 2x crit on stagger', () => {
    const bruiser = makeEnemy({ kind: 'bruiser', hp: 140, maxHp: 140, shieldHp: 60 });
    const kickRes = resolveStrike(bruiser, 'fists', { isKick: true });
    expect(kickRes.shieldBroken).toBe(true);
    expect(bruiser.shieldHp).toBe(0);
    expect(bruiser.staggerSec).toBeGreaterThan(1.5);

    const hpBefore = bruiser.hp;
    const dagRes = resolveStrike(bruiser, 'daggers');
    expect(dagRes.critical).toBe(true);
    expect(dagRes.damage).toBe(WEAPON_CATALOG.daggers.damage * 2);
    expect(bruiser.hp).toBe(hpBefore - dagRes.damage);
  });

  test('squat (mabu) dodges high beam and charges Qi', () => {
    expect(resolveEnemyAttackAgainstPlayer('high_beam', 0, 0, 'squat_mabu')).toEqual({
      outcome: 'dodged_squat',
      damage: 0,
      qiGain: 18,
    });
    expect(resolveEnemyAttackAgainstPlayer('high_beam', 0, 0, 'standing').outcome).toBe('hit');
    expect(resolveEnemyAttackAgainstPlayer('lane_lunge', 1, 0, 'standing').outcome).toBe('dodged_lane');
  });

  test('SessionStats computes combo multipliers, calories, and rank', () => {
    const stats = new SessionStats();
    stats.addHit(100);
    stats.addHit(100);
    stats.squats = 10;
    stats.kicks = 12;
    stats.punches = 20;
    expect(stats.maxCombo).toBe(2);
    expect(stats.getEstimatedCalories()).toBeGreaterThan(10);
    expect(computeRank(9000, 15, 100)).toBe('S');
    expect(computeRank(500, 1, 40)).toBe('C');
  });
});
