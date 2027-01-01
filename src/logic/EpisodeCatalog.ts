import type { WeaponId } from './WeaponCatalog';

export type LevelNumber = 1 | 2;

export type PhaseKind =
  | 'warmup'
  | 'scouts'
  | 'imps_deflect'
  | 'bruiser_rush'
  | 'boss_xingba'
  | 'cooldown';

export interface LevelPhase {
  index: number;
  kind: PhaseKind;
  title: string;
  hanzi: string;
  pinyin: string;
  subtitle: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  portalOpen: boolean;
  unlockWeapons: WeaponId[];
  coachVoiceKey: string;
  spawnIntervalSec: number;
  maxConcurrent: number;
}

export interface EpisodeDef {
  number: number;
  title: string;
  hanzi: string;
  totalDurationSec: number;
  phases: LevelPhase[];
}

function buildPhases(
  defs: Omit<LevelPhase, 'index' | 'startSec' | 'endSec'>[],
): LevelPhase[] {
  let t = 0;
  return defs.map((d, i) => {
    const startSec = t;
    const endSec = t + d.durationSec;
    t = endSec;
    return { ...d, index: i, startSec, endSec };
  });
}

export const LEVEL_1_EPISODE: EpisodeDef = {
  number: 1,
  title: 'Crack in Mirror Eight',
  hanzi: '八号镜裂痕',
  totalDurationSec: 300,
  phases: buildPhases([
    {
      kind: 'warmup',
      title: 'Punch & Kick Warmup',
      hanzi: '热身打木板',
      pinyin: 'quán & tī',
      subtitle: 'Punch (Click/J) or Kick (Space/K) to split Master Song’s pine boards!',
      durationSec: 20,
      portalOpen: false,
      unlockWeapons: [],
      coachVoiceKey: 'coach_welcome',
      spawnIntervalSec: 0,
      maxConcurrent: 0,
    },
    {
      kind: 'scouts',
      title: 'Saucer Scout Brawl!',
      hanzi: '拳脚迎敌',
      pinyin: 'quán & tī',
      subtitle: 'Mirror 8 shattered! Fight off Saucer Scouts with Punches (拳) & Kicks (踢)!',
      durationSec: 55,
      portalOpen: true,
      unlockWeapons: [],
      coachVoiceKey: 'coach_breach',
      spawnIntervalSec: 2.05,
      maxConcurrent: 4,
    },
    {
      kind: 'imps_deflect',
      title: 'Hover-Imps & Qi Palm!',
      hanzi: '飞怪与气掌',
      pinyin: 'fǎnjī',
      subtitle: 'Right-Click / Drag (or L) fires a Golden Qi Palm Wave to knock down Imps & bounce orbs!',
      durationSec: 50,
      portalOpen: true,
      unlockWeapons: [],
      coachVoiceKey: 'coach_scout_intro',
      spawnIntervalSec: 1.85,
      maxConcurrent: 5,
    },
    {
      kind: 'bruiser_rush',
      title: 'Broadsword Unlocked! (刀)',
      hanzi: '接刀破盾!',
      pinyin: 'dāo',
      subtitle: 'Master Song tossed the Broadsword (刀)! Cleave wide & Kick (踢) to shatter amber shields!',
      durationSec: 70,
      portalOpen: true,
      unlockWeapons: ['broadsword'],
      coachVoiceKey: 'coach_broadsword_unlock',
      spawnIntervalSec: 1.85,
      maxConcurrent: 5,
    },
    {
      kind: 'boss_xingba',
      title: 'Boss: Commander Xing-Ba (刀)',
      hanzi: '首领星霸战',
      pinyin: 'shǒulǐng Xīngbà',
      subtitle: 'Squat (S / 马步) under high beams, cleave with 刀, & unleash Dragon Qi Wave (Q/E)!',
      durationSec: 85,
      portalOpen: true,
      unlockWeapons: ['broadsword'],
      coachVoiceKey: 'coach_mabu_dodge',
      spawnIntervalSec: 2.4,
      maxConcurrent: 5,
    },
    {
      kind: 'cooldown',
      title: 'Seal Mirror & Salute',
      hanzi: '封镜敬礼',
      pinyin: 'xièxie shīfu',
      subtitle: 'Great Kung Fu! Salute Master Song — 谢谢师父! (Fan 扇 unlocks in Level 2!)',
      durationSec: 20,
      portalOpen: false,
      unlockWeapons: ['broadsword'],
      coachVoiceKey: 'coach_victory',
      spawnIntervalSec: 0,
      maxConcurrent: 0,
    },
  ]),
};

export const LEVEL_2_EPISODE: EpisodeDef = {
  number: 2,
  title: 'Wind of the Mirror',
  hanzi: '镜风初起',
  totalDurationSec: 300,
  phases: buildPhases([
    {
      kind: 'warmup',
      title: 'Fan Snap Warmup',
      hanzi: '开扇热身',
      pinyin: 'kāi shàn',
      subtitle: 'Kung Fu Fan (扇 shàn) unlocked! Click/J snaps wind waves — Right-Click/L unleashes a 3-lane gust!',
      durationSec: 16,
      portalOpen: false,
      unlockWeapons: ['broadsword', 'fan'],
      coachVoiceKey: 'coach_l2_welcome',
      spawnIntervalSec: 0,
      maxConcurrent: 0,
    },
    {
      kind: 'scouts',
      title: 'Wind Gust Volley!',
      hanzi: '狂风来袭',
      pinyin: 'fēng',
      subtitle: 'Press 2 for Fan (扇) or 1 for Broadsword (刀)! Blast crimson wind crescents!',
      durationSec: 58,
      portalOpen: true,
      unlockWeapons: ['broadsword', 'fan'],
      coachVoiceKey: 'coach_l2_swarm',
      spawnIntervalSec: 1.45,
      maxConcurrent: 6,
    },
    {
      kind: 'imps_deflect',
      title: 'Sky Swarm Storm!',
      hanzi: '飞怪风暴',
      pinyin: 'kuài fǎnjī',
      subtitle: 'Flying Hover-Imps everywhere! Snap your Fan (扇) to slice waves & bounce plasma orbs!',
      durationSec: 65,
      portalOpen: true,
      unlockWeapons: ['broadsword', 'fan'],
      coachVoiceKey: 'coach_fan_unlock',
      spawnIntervalSec: 1.35,
      maxConcurrent: 7,
    },
    {
      kind: 'bruiser_rush',
      title: 'Twin Shield Gauntlet!',
      hanzi: '双盾猛攻',
      pinyin: 'hùdùn',
      subtitle: 'Swap 1 (刀 Broadsword) or Kick (Space) to crack amber shields, then 2 (扇 Fan) to sweep!',
      durationSec: 70,
      portalOpen: true,
      unlockWeapons: ['broadsword', 'fan'],
      coachVoiceKey: 'coach_mabu_dodge',
      spawnIntervalSec: 1.55,
      maxConcurrent: 6,
    },
    {
      kind: 'boss_xingba',
      title: 'Boss: Gale Commander Feng-Mo (扇)',
      hanzi: '风魔首领战',
      pinyin: 'Fēngmó shǒulǐng',
      subtitle: 'Deflect orbs with your Fan (扇), squat 马步 (S), and unleash Dragon Qi Wave (Q/E)!',
      durationSec: 71,
      portalOpen: true,
      unlockWeapons: ['broadsword', 'fan'],
      coachVoiceKey: 'coach_l2_boss',
      spawnIntervalSec: 1.95,
      maxConcurrent: 6,
    },
    {
      kind: 'cooldown',
      title: 'Calm the Wind & Salute',
      hanzi: '收扇敬礼',
      pinyin: 'xièxie shīfu',
      subtitle: 'Incredible Fan mastery! Salute Master Song — 谢谢师父! (Bo Staff 棍 unlocks Lvl 3!)',
      durationSec: 20,
      portalOpen: false,
      unlockWeapons: ['broadsword', 'fan'],
      coachVoiceKey: 'coach_l2_victory',
      spawnIntervalSec: 0,
      maxConcurrent: 0,
    },
  ]),
};

export const EPISODES: Record<LevelNumber, EpisodeDef> = {
  1: LEVEL_1_EPISODE,
  2: LEVEL_2_EPISODE,
};

export function getEpisode(level: LevelNumber): EpisodeDef {
  return EPISODES[level] ?? LEVEL_1_EPISODE;
}

export function getPhaseAtTime(elapsedSec: number, ep: EpisodeDef = LEVEL_1_EPISODE): LevelPhase {
  const clamped = Math.max(0, Math.min(elapsedSec, ep.totalDurationSec - 0.001));
  for (const p of ep.phases) {
    if (clamped >= p.startSec && clamped < p.endSec) return p;
  }
  return ep.phases[ep.phases.length - 1];
}

export function getNextPhaseStartTime(elapsedSec: number, ep: EpisodeDef = LEVEL_1_EPISODE): number {
  const current = getPhaseAtTime(elapsedSec, ep);
  const nextIdx = current.index + 1;
  if (nextIdx >= ep.phases.length) return ep.totalDurationSec;
  return ep.phases[nextIdx].startSec;
}
