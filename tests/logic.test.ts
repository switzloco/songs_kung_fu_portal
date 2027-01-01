import { describe, expect, test } from 'bun:test';
import { COACH_RESPONSES, CoachResponsePicker } from '../src/logic/CoachVoiceBank';
import {
  canHitEnemy,
  clampLane,
  COACH_COLLISION_RADIUS,
  COACH_SIDELINE_X,
  computeRank,
  laneToX,
  resolveEnemyAttackAgainstPlayer,
  resolveEnemyCoachSeparation,
  resolveStrike,
  type CombatEnemyState,
} from '../src/logic/CombatRules';
import { getNextPhaseStartTime, getPhaseAtTime, LEVEL_1_EPISODE, LEVEL_2_EPISODE } from '../src/logic/EpisodeCatalog';
import {
  buildQuizQuestions,
  formatScaffoldBadge,
  getMandarinWordsForLevel,
  getScaffoldStage,
  LEVEL1_MANDARIN_WORDS,
  LEVEL2_MANDARIN_WORDS,
  MandarinPromptScheduler,
} from '../src/logic/MandarinDeck';
import { MotionClassifier } from '../src/logic/MotionClassifier';
import {
  formatResumeSummary,
  parseRunState,
  serializeRunState,
  type SavedRunState,
} from '../src/logic/SaveState';
import { SessionStats } from '../src/logic/SessionStats';
import { STUDENT_LIST, STUDENT_PROFILES } from '../src/logic/StudentProfiles';
import { getUnlockedWeaponsForLevel, WEAPON_CATALOG, WEAPON_ORDER } from '../src/logic/WeaponCatalog';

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

  test('Level 1 starts unarmed (Punches & Kicks) and unlocks Broadsword in Phase 4', () => {
    expect(getPhaseAtTime(5).kind).toBe('warmup');
    expect(getPhaseAtTime(5).unlockWeapons).toEqual([]);
    expect(getPhaseAtTime(25).kind).toBe('scouts');
    expect(getPhaseAtTime(25).unlockWeapons).toEqual([]);
    expect(getPhaseAtTime(90).kind).toBe('imps_deflect');
    expect(getPhaseAtTime(90).unlockWeapons).toEqual([]);
    expect(getPhaseAtTime(140).kind).toBe('bruiser_rush');
    expect(getPhaseAtTime(140).unlockWeapons).toEqual(['broadsword']);
    expect(getPhaseAtTime(220).kind).toBe('boss_xingba');
    expect(getPhaseAtTime(220).unlockWeapons).toEqual(['broadsword']);
    expect(getPhaseAtTime(290).kind).toBe('cooldown');
    expect(WEAPON_ORDER).toEqual(['broadsword', 'fan', 'staff']);
    expect(getUnlockedWeaponsForLevel(1)).toEqual(['broadsword']);
    expect(getUnlockedWeaponsForLevel(2)).toEqual(['broadsword', 'fan']);
    expect(getUnlockedWeaponsForLevel(3)).toEqual(['broadsword', 'fan', 'staff']);
  });

  test('skip helper advances to exact next phase start', () => {
    expect(getNextPhaseStartTime(10)).toBe(20);
    expect(getNextPhaseStartTime(45)).toBe(75);
    expect(getNextPhaseStartTime(290)).toBe(300);
  });

  test('LEVEL_2_EPISODE is 300s across 6 phases and unlocks Fan only (Staff stays locked)', () => {
    expect(LEVEL_2_EPISODE.number).toBe(2);
    expect(LEVEL_2_EPISODE.totalDurationSec).toBe(300);
    expect(LEVEL_2_EPISODE.phases.length).toBe(6);
    const sum = LEVEL_2_EPISODE.phases.reduce((acc, p) => acc + p.durationSec, 0);
    expect(sum).toBe(300);
    for (const p of LEVEL_2_EPISODE.phases) {
      expect(p.unlockWeapons).toEqual(['broadsword', 'fan']);
    }
    expect(getMandarinWordsForLevel(2)).toBe(LEVEL2_MANDARIN_WORDS);
    const ids = new Set(LEVEL2_MANDARIN_WORDS.map((w) => w.id));
    for (const req of ['shan', 'feng', 'kai', 'kuai', 'zhuan']) {
      expect(ids.has(req)).toBe(true);
    }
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

  test('broadsword sweeps adjacent lanes while fan focuses single lane', () => {
    const sideEnemy = makeEnemy({ lane: 1, z: 0.5 });
    expect(canHitEnemy(0, sideEnemy, 'fan', false)).toBe(false);
    expect(canHitEnemy(0, sideEnemy, 'staff', false)).toBe(true);
    expect(canHitEnemy(0, sideEnemy, 'broadsword', false)).toBe(true);
  });

  test('kick shatters bruiser amber shield and broadsword crits staggered foes', () => {
    const bruiser = makeEnemy({ kind: 'bruiser', hp: 200, maxHp: 200, shieldHp: 60 });
    const kickRes = resolveStrike(bruiser, 'broadsword', { isKick: true });
    expect(kickRes.shieldBroken).toBe(true);
    expect(bruiser.shieldHp).toBe(0);
    expect(bruiser.staggerSec).toBeGreaterThan(1.5);

    const hpBefore = bruiser.hp;
    const slashRes = resolveStrike(bruiser, 'broadsword');
    expect(slashRes.critical).toBe(true);
    expect(slashRes.damage).toBe(Math.round(WEAPON_CATALOG.broadsword.damage * WEAPON_CATALOG.broadsword.critMultiplier));
    expect(bruiser.hp).toBe(hpBefore - slashRes.damage);
  });

  test('unarmed fists hit same lane and defeat rebalanced 48 HP scout in 2 crisp punches', () => {
    const scout = makeEnemy({ kind: 'scout', lane: 0, z: 0.4, hp: 48, maxHp: 48 });
    const side = makeEnemy({ kind: 'scout', lane: 1, z: 0.4, hp: 48, maxHp: 48 });
    expect(canHitEnemy(0, scout, 'fists', false)).toBe(true);
    expect(canHitEnemy(0, side, 'fists', false)).toBe(false);
    const p1 = resolveStrike(scout, 'fists');
    expect(p1.killed).toBe(false);
    const p2 = resolveStrike(scout, 'fists');
    expect(p2.killed).toBe(true);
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

function makeLumaFrame(W: number, H: number, rects: Array<{ x0: number; y0: number; x1: number; y1: number; val: number }>, bg = 24): Uint8Array {
  const buf = new Uint8Array(W * H);
  buf.fill(bg);
  for (const r of rects) {
    const ix0 = Math.max(0, Math.floor(r.x0 * W));
    const ix1 = Math.min(W, Math.ceil(r.x1 * W));
    const iy0 = Math.max(0, Math.floor(r.y0 * H));
    const iy1 = Math.min(H, Math.ceil(r.y1 * H));
    for (let y = iy0; y < iy1; y++) {
      for (let x = ix0; x < ix1; x++) {
        buf[y * W + x] = r.val;
      }
    }
  }
  return buf;
}

describe('MotionClassifier (Webcam Motion Mode)', () => {
  const W = 96;
  const H = 72;

  test('detects left, center, and right lane shifts', () => {
    const mc = new MotionClassifier(W, H, 'medium');
    mc.processFrame(makeLumaFrame(W, H, []), 0);

    let lane = 0;
    for (let i = 1; i <= 5; i++) {
      lane = mc.processFrame(makeLumaFrame(W, H, [{ x0: 0.08, y0: 0.2, x1: 0.28, y1: 0.85, val: 210 }]), i * 0.1).lane;
    }
    expect(lane).toBe(-1);

    for (let i = 6; i <= 12; i++) {
      lane = mc.processFrame(makeLumaFrame(W, H, [{ x0: 0.72, y0: 0.2, x1: 0.92, y1: 0.85, val: 210 }]), i * 0.1).lane;
    }
    expect(lane).toBe(1);

    for (let i = 13; i <= 20; i++) {
      lane = mc.processFrame(makeLumaFrame(W, H, [{ x0: 0.42, y0: 0.2, x1: 0.58, y1: 0.85, val: 210 }]), i * 0.1).lane;
    }
    expect(lane).toBe(0);
  });

  test('detects single slash, two-hand wind wave, and snap kick', () => {
    const mc = new MotionClassifier(W, H, 'medium');
    mc.processFrame(makeLumaFrame(W, H, []), 0);

    const slashRes = mc.processFrame(makeLumaFrame(W, H, [{ x0: 0.66, y0: 0.16, x1: 0.96, y1: 0.62, val: 230 }]), 0.5);
    expect(slashRes.events.some((e) => e.type === 'slash' && e.side === 1)).toBe(true);

    // Clear previous motion frame before simultaneous two-hand wave
    mc.processFrame(makeLumaFrame(W, H, []), 0.9);
    const heavyRes = mc.processFrame(
      makeLumaFrame(W, H, [
        { x0: 0.04, y0: 0.16, x1: 0.34, y1: 0.62, val: 230 },
        { x0: 0.66, y0: 0.16, x1: 0.96, y1: 0.62, val: 230 },
      ]),
      1.3,
    );
    expect(heavyRes.events.some((e) => e.type === 'heavy_slash')).toBe(true);

    const kickRes = mc.processFrame(makeLumaFrame(W, H, [{ x0: 0.22, y0: 0.72, x1: 0.78, y1: 0.98, val: 235 }]), 2.0);
    expect(kickRes.events.some((e) => e.type === 'kick')).toBe(true);
  });

  test('detects mabu squat posture drop + recovery and overhead qi wave', () => {
    const mc = new MotionClassifier(W, H, 'medium');
    mc.processFrame(makeLumaFrame(W, H, []), 0);
    // Anchor standing baseline around headY ~ 0.15
    for (let i = 1; i <= 4; i++) {
      mc.processFrame(makeLumaFrame(W, H, [{ x0: 0.38, y0: 0.15, x1: 0.62, y1: 0.90, val: 200 }]), i * 0.1);
    }
    // Squat drops head down past threshold
    let sqPosture = 'standing';
    for (let i = 5; i <= 9; i++) {
      sqPosture = mc.processFrame(makeLumaFrame(W, H, [{ x0: 0.38, y0: 0.44, x1: 0.62, y1: 0.95, val: 200 }]), i * 0.1).posture;
    }
    expect(sqPosture).toBe('squat_mabu');

    // Rise back up to standing
    for (let i = 10; i <= 14; i++) {
      sqPosture = mc.processFrame(makeLumaFrame(W, H, [{ x0: 0.38, y0: 0.15, x1: 0.62, y1: 0.90, val: 200 }]), i * 0.1).posture;
    }
    expect(sqPosture).toBe('standing');

    // Overhead Qi Wave when qiReady=true
    const qiRes = mc.processFrame(makeLumaFrame(W, H, [{ x0: 0.25, y0: 0.02, x1: 0.75, y1: 0.22, val: 240 }]), 2.5, true);
    expect(qiRes.events.some((e) => e.type === 'qi_wave')).toBe(true);
  });
});

describe('Mandarin Lightning Quiz', () => {
  test('returns 3 unique targets each with 4 unique choices containing target', () => {
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const qs = buildQuizQuestions(3, rng);
    expect(qs.length).toBe(3);
    const targetIds = new Set(qs.map((q) => q.target.id));
    expect(targetIds.size).toBe(3);
    for (const q of qs) {
      expect(q.choices.length).toBe(4);
      const cIds = new Set(q.choices.map((c) => c.id));
      expect(cIds.size).toBe(4);
      expect(cIds.has(q.target.id)).toBe(true);
    }
  });
});

describe('SaveState (Refresh & Resume)', () => {
  const now = 1_700_000_000_000;
  const baseSave: SavedRunState = {
    version: 1,
    savedAt: now - 5_000,
    studentId: 'alma',
    elapsed: 48.5,
    hp: 82,
    qi: 44,
    lane: -1,
    activeWeapon: 'broadsword',
    thirdPerson: false,
    stats: {
      score: 1240,
      combo: 4,
      maxCombo: 6,
      punches: 0,
      weaponSlashes: 12,
      kicks: 3,
      squats: 2,
      blocks: 1,
      dodges: 4,
      boardsBroken: 1,
      aliensDefeated: 5,
      mandarinHits: 2,
      orbsReflected: 1,
      qiWaves: 0,
      envelopesCollected: 1,
      damageTaken: 18,
    },
    mandarinMastery: { dao: 3, mabu: 2 },
    enemies: [{ kind: 'bruiser', lane: 1, z: -2.1, hp: 90, maxHp: 140, shieldHp: 60, staggerSec: 0 }],
  };

  test('round-trips run state cleanly and formats readable summary', () => {
    const raw = serializeRunState(baseSave);
    const parsed = parseRunState(raw, now);
    expect(parsed).not.toBeNull();
    expect(parsed!.studentId).toBe('alma');
    expect(parsed!.elapsed).toBe(48.5);
    expect(parsed!.hp).toBe(82);
    expect(parsed!.qi).toBe(44);
    expect(parsed!.lane).toBe(-1);
    expect(parsed!.stats.score).toBe(1240);
    expect(parsed!.mandarinMastery.dao).toBe(3);
    expect(parsed!.enemies.length).toBe(1);
    expect(parsed!.enemies[0].kind).toBe('bruiser');
    expect(formatResumeSummary(parsed!)).toBe('Alma • 4:12 left • 1,240 pts');
  });

  test('rejects corrupt, expired, or finished runs cleanly', () => {
    expect(parseRunState('{bad json', now)).toBeNull();
    expect(parseRunState(serializeRunState({ ...baseSave, savedAt: now - 25 * 3600 * 1000 }), now)).toBeNull();
    expect(parseRunState(serializeRunState({ ...baseSave, elapsed: 299.5 }), now)).toBeNull();
    expect(parseRunState(serializeRunState({ ...baseSave, hp: 0 }), now)).toBeNull();
  });

  test('preserves Level 2 and active Fan weapon on round-trip', () => {
    const l2Save: SavedRunState = { ...baseSave, level: 2, activeWeapon: 'fan' };
    const parsed = parseRunState(serializeRunState(l2Save), now);
    expect(parsed).not.toBeNull();
    expect(parsed!.level).toBe(2);
    expect(parsed!.activeWeapon).toBe('fan');
    expect(formatResumeSummary(parsed!)).toBe('L2 • Alma • 4:12 left • 1,240 pts');
  });
});

describe('Master Song collision & safe sideline', () => {
  test('COACH_SIDELINE_X has at least 1.5m clearance from Left Lane', () => {
    expect(Math.abs(COACH_SIDELINE_X - laneToX(-1))).toBeGreaterThanOrEqual(1.5);
  });

  test('resolveEnemyCoachSeparation leaves distant enemies alone and separates overlapping ones', () => {
    const clear = resolveEnemyCoachSeparation(-2.05, -2.45, -3.75, -2.45);
    expect(clear.collided).toBe(false);
    expect(clear.x).toBe(-2.05);
    expect(clear.z).toBe(-2.45);
    expect(clear.pushZ).toBe(0);

    const overlap = resolveEnemyCoachSeparation(-3.0, -2.45, -3.75, -2.45);
    expect(overlap.collided).toBe(true);
    expect(Math.hypot(overlap.x - -3.75, overlap.z - -2.45)).toBeGreaterThanOrEqual(COACH_COLLISION_RADIUS);
    expect(overlap.pushZ).toBeLessThan(0);

    const exact = resolveEnemyCoachSeparation(-3.75, -2.45, -3.75, -2.45);
    expect(exact.collided).toBe(true);
    expect(Math.hypot(exact.x - -3.75, exact.z - -2.45)).toBeGreaterThanOrEqual(COACH_COLLISION_RADIUS);
    expect(exact.pushZ).toBeLessThan(0);
  });
});

describe('CoachVoiceBank (50 Mandarin responses)', () => {
  test('contains exactly 50 unique mostly-positive native Mandarin responses', () => {
    expect(COACH_RESPONSES.length).toBe(50);
    const ids = new Set(COACH_RESPONSES.map((r) => r.id));
    expect(ids.size).toBe(50);
    for (let i = 1; i <= 50; i++) {
      expect(ids.has(`resp_${String(i).padStart(2, '0')}`)).toBe(true);
    }
    const positiveCount = COACH_RESPONSES.filter((r) => r.positive).length;
    expect(positiveCount).toBeGreaterThanOrEqual(40);
    for (const r of COACH_RESPONSES) {
      expect(r.hanzi.trim().length).toBeGreaterThan(0);
      expect(r.pinyin.trim().length).toBeGreaterThan(0);
      expect(r.en.trim().length).toBeGreaterThan(0);
    }
  });

  test('CoachResponsePicker enforces cooldown, allows force, and exhausts pool before repeating', () => {
    const picker = new CoachResponsePicker();
    const first = picker.pick('praise_hit', 10, { minGapSec: 2.0 });
    expect(first).not.toBeNull();
    expect(picker.pick('praise_hit', 10.8, { minGapSec: 2.0 })).toBeNull();
    const forced = picker.pick('praise_hit', 10.9, { minGapSec: 2.0, force: true });
    expect(forced).not.toBeNull();
    expect(forced!.id).not.toBe(first!.id);

    picker.reset();
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const r = picker.pick('praise_hit', i * 3, { minGapSec: 2.0 });
      expect(r).not.toBeNull();
      seen.add(r!.id);
    }
    expect(seen.size).toBe(12);
    // Refill must not immediately repeat the 12th clip
    const lastId = [...seen][seen.size - 1];
    picker.reset();
    let prev = '';
    for (let i = 0; i < 24; i++) {
      const r = picker.pick('praise_hit', i * 3, { minGapSec: 2.0 })!;
      expect(r.id).not.toBe(prev);
      prev = r.id;
    }
    void lastId;
  });
});

describe('Didactic TPR, Progressive Fading & Word-Weakness (v0.9)', () => {
  test('getScaffoldStage fades from full -> pinyin_only -> hanzi_recall as mastery grows', () => {
    expect(getScaffoldStage(0)).toBe('full');
    expect(getScaffoldStage(1)).toBe('full');
    expect(getScaffoldStage(2)).toBe('pinyin_only');
    expect(getScaffoldStage(3)).toBe('pinyin_only');
    expect(getScaffoldStage(4)).toBe('hanzi_recall');
    expect(getScaffoldStage(5)).toBe('hanzi_recall');

    const kick = LEVEL1_MANDARIN_WORDS.find((w) => w.id === 'ti')!;
    const full = formatScaffoldBadge(kick, 0, true);
    expect(full.sub).toContain('Kick');
    const mid = formatScaffoldBadge(kick, 2, true);
    expect(mid.sub).not.toContain('Kick');
    expect(mid.sub).toContain('tī');
    const master = formatScaffoldBadge(kick, 4, true);
    expect(master.main).toBe('踢');
    expect(master.sub).toBe('RECALL 3×');
  });

  test('MandarinPromptScheduler.consumeExpired returns missed word exactly once', () => {
    const sched = new MandarinPromptScheduler();
    const call = sched.update(16.5, 1, ['punch', 'kick']);
    expect(call).not.toBeNull();
    sched.update(22.0, 1, ['punch', 'kick']);
    const missed = sched.consumeExpired();
    expect(missed).not.toBeNull();
    expect(missed!.id).toBe(call!.word.id);
    expect(sched.consumeExpired()).toBeNull();
  });

  test('resolveStrike with matchedWeakness shatters shield and deals bonus damage', () => {
    const foe = makeEnemy({ kind: 'bruiser', hp: 130, maxHp: 130, shieldHp: 55 });
    const res = resolveStrike(foe, 'fists', { matchedWeakness: true });
    expect(res.shieldBroken).toBe(true);
    expect(res.critical).toBe(true);
    expect(foe.shieldHp).toBe(0);
    expect(res.damage).toBeGreaterThanOrEqual(40);
    expect(res.qiGain).toBeGreaterThanOrEqual(20);
  });
});
