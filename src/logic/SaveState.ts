import type { EnemyKind, LaneIndex } from './CombatRules';
import { clampLane } from './CombatRules';
import { LEVEL_1_EPISODE } from './EpisodeCatalog';
import { STUDENT_PROFILES, type StudentId } from './StudentProfiles';
import { WEAPON_CATALOG, type WeaponId } from './WeaponCatalog';

export const SAVE_STORAGE_KEY = 'skf_portal_save_v1';
export const PREFS_STORAGE_KEY = 'skf_portal_prefs_v1';
export const MAX_SAVE_AGE_MS = 24 * 60 * 60 * 1000;

export interface SavedEnemySnapshot {
  kind: EnemyKind;
  lane: LaneIndex;
  z: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  staggerSec: number;
}

export interface SavedStatsSnapshot {
  score: number;
  combo: number;
  maxCombo: number;
  punches: number;
  weaponSlashes: number;
  kicks: number;
  squats: number;
  blocks: number;
  dodges: number;
  boardsBroken: number;
  aliensDefeated: number;
  mandarinHits: number;
  orbsReflected: number;
  qiWaves: number;
  envelopesCollected: number;
  damageTaken: number;
}

export interface SavedRunState {
  version: 1;
  savedAt: number;
  level?: 1 | 2;
  studentId: StudentId;
  elapsed: number;
  hp: number;
  qi: number;
  lane: LaneIndex;
  activeWeapon: WeaponId;
  thirdPerson: boolean;
  stats: SavedStatsSnapshot;
  mandarinMastery: Record<string, number>;
  enemies: SavedEnemySnapshot[];
}

export interface SavedUserPrefs {
  studentId: StudentId;
  subs: { hanzi: boolean; pinyin: boolean; en: boolean };
  workoutIntensity: 'desk' | 'active';
  muted: boolean;
}

const VALID_ENEMY_KINDS = new Set<EnemyKind>(['scout', 'imp', 'bruiser', 'boss']);

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function getDefaultStorage(): Storage | null {
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis
      ? globalThis.localStorage
      : null;
  } catch {
    return null;
  }
}

export function serializeRunState(state: SavedRunState): string {
  return JSON.stringify(state);
}

export function parseRunState(raw: string | null, nowMs = Date.now()): SavedRunState | null {
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw) as Partial<SavedRunState>;
    if (!obj || obj.version !== 1) return null;
    if (typeof obj.savedAt !== 'number' || !Number.isFinite(obj.savedAt)) return null;
    if (nowMs - obj.savedAt > MAX_SAVE_AGE_MS || obj.savedAt > nowMs + 60_000) return null;

    const elapsed = clampNum(obj.elapsed, 0, LEVEL_1_EPISODE.totalDurationSec, 0);
    const hp = clampNum(obj.hp, 0, 100, 0);
    if (elapsed <= 0.5 || elapsed >= 299 || hp <= 0) return null;

    const studentId: StudentId =
      obj.studentId && obj.studentId in STUDENT_PROFILES ? obj.studentId : 'hugo';
    const activeWeapon: WeaponId =
      obj.activeWeapon && obj.activeWeapon in WEAPON_CATALOG ? obj.activeWeapon : 'broadsword';
    const lane = clampLane(typeof obj.lane === 'number' ? obj.lane : 0);
    const qi = clampNum(obj.qi, 0, 100, 0);

    const s = (obj.stats ?? {}) as Partial<SavedStatsSnapshot>;
    const stats: SavedStatsSnapshot = {
      score: Math.max(0, Math.round(clampNum(s.score, 0, 10_000_000, 0))),
      combo: Math.max(0, Math.round(clampNum(s.combo, 0, 10_000, 0))),
      maxCombo: Math.max(0, Math.round(clampNum(s.maxCombo, 0, 10_000, 0))),
      punches: Math.max(0, Math.round(clampNum(s.punches, 0, 100_000, 0))),
      weaponSlashes: Math.max(0, Math.round(clampNum(s.weaponSlashes, 0, 100_000, 0))),
      kicks: Math.max(0, Math.round(clampNum(s.kicks, 0, 100_000, 0))),
      squats: Math.max(0, Math.round(clampNum(s.squats, 0, 100_000, 0))),
      blocks: Math.max(0, Math.round(clampNum(s.blocks, 0, 100_000, 0))),
      dodges: Math.max(0, Math.round(clampNum(s.dodges, 0, 100_000, 0))),
      boardsBroken: Math.max(0, Math.round(clampNum(s.boardsBroken, 0, 10_000, 0))),
      aliensDefeated: Math.max(0, Math.round(clampNum(s.aliensDefeated, 0, 10_000, 0))),
      mandarinHits: Math.max(0, Math.round(clampNum(s.mandarinHits, 0, 10_000, 0))),
      orbsReflected: Math.max(0, Math.round(clampNum(s.orbsReflected, 0, 10_000, 0))),
      qiWaves: Math.max(0, Math.round(clampNum(s.qiWaves, 0, 10_000, 0))),
      envelopesCollected: Math.max(0, Math.round(clampNum(s.envelopesCollected, 0, 10_000, 0))),
      damageTaken: Math.max(0, Math.round(clampNum(s.damageTaken, 0, 100_000, 0))),
    };

    const mandarinMastery: Record<string, number> = {};
    if (obj.mandarinMastery && typeof obj.mandarinMastery === 'object') {
      for (const [k, v] of Object.entries(obj.mandarinMastery)) {
        mandarinMastery[k] = Math.round(clampNum(v, 0, 5, 0));
      }
    }

    const enemies: SavedEnemySnapshot[] = [];
    if (Array.isArray(obj.enemies)) {
      for (const e of obj.enemies.slice(0, 12)) {
        if (!e || !VALID_ENEMY_KINDS.has(e.kind as EnemyKind)) continue;
        const maxHp = clampNum(e.maxHp, 1, 5000, 64);
        const eHp = clampNum(e.hp, 1, maxHp, maxHp);
        enemies.push({
          kind: e.kind as EnemyKind,
          lane: clampLane(typeof e.lane === 'number' ? e.lane : 0),
          z: clampNum(e.z, -5.2, 2.2, -3.0),
          hp: eHp,
          maxHp,
          shieldHp: clampNum(e.shieldHp, 0, 500, 0),
          staggerSec: clampNum(e.staggerSec, 0, 10, 0),
        });
      }
    }

    return {
      version: 1,
      savedAt: obj.savedAt,
      level: obj.level === 2 ? 2 : 1,
      studentId,
      elapsed,
      hp: Math.max(1, hp),
      qi,
      lane,
      activeWeapon,
      thirdPerson: Boolean(obj.thirdPerson),
      stats,
      mandarinMastery,
      enemies,
    };
  } catch {
    return null;
  }
}

export function saveRunToStorage(
  state: SavedRunState,
  storage: Pick<Storage, 'setItem'> | null = getDefaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_STORAGE_KEY, serializeRunState(state));
    return true;
  } catch {
    return false;
  }
}

export function loadRunFromStorage(
  storage: Pick<Storage, 'getItem'> | null = getDefaultStorage(),
  nowMs = Date.now(),
): SavedRunState | null {
  if (!storage) return null;
  try {
    return parseRunState(storage.getItem(SAVE_STORAGE_KEY), nowMs);
  } catch {
    return null;
  }
}

export function clearRunFromStorage(
  storage: Pick<Storage, 'removeItem'> | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    /* noop */
  }
}

export function savePrefsToStorage(
  prefs: SavedUserPrefs,
  storage: Pick<Storage, 'setItem'> | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* noop */
  }
}

export function loadPrefsFromStorage(
  storage: Pick<Storage, 'getItem'> | null = getDefaultStorage(),
): SavedUserPrefs | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw) as Partial<SavedUserPrefs>;
    if (!obj || typeof obj !== 'object') return null;
    const studentId: StudentId =
      obj.studentId && obj.studentId in STUDENT_PROFILES ? obj.studentId : 'hugo';
    return {
      studentId,
      subs: {
        hanzi: obj.subs?.hanzi ?? true,
        pinyin: obj.subs?.pinyin ?? true,
        en: obj.subs?.en ?? true,
      },
      workoutIntensity: obj.workoutIntensity === 'desk' ? 'desk' : 'active',
      muted: Boolean(obj.muted),
    };
  } catch {
    return null;
  }
}

export function formatResumeSummary(state: SavedRunState): string {
  const remain = Math.max(0, Math.round(LEVEL_1_EPISODE.totalDurationSec - state.elapsed));
  const mm = Math.floor(remain / 60);
  const ss = String(remain % 60).padStart(2, '0');
  const name = STUDENT_PROFILES[state.studentId]?.name ?? 'Student';
  const lvlPrefix = state.level === 2 ? 'L2 • ' : '';
  return `${lvlPrefix}${name} • ${mm}:${ss} left • ${state.stats.score.toLocaleString()} pts`;
}
