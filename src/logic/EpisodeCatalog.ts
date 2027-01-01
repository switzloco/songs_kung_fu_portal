import type { WeaponId } from './WeaponCatalog';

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
      title: 'Quick Warmup & Board Break',
      hanzi: '热身劈木板',
      pinyin: 'rèshēn',
      subtitle: 'Slash (Click/J) or Kick (Space/K) to split pine boards with your Broadsword (刀)!',
      durationSec: 18, // Snappy start straight into portal action!
      portalOpen: false,
      unlockWeapons: ['broadsword'],
      coachVoiceKey: 'coach_welcome',
      spawnIntervalSec: 0,
      maxConcurrent: 0,
    },
    {
      kind: 'scouts',
      title: 'Saucer Scout Blitz!',
      hanzi: '镜门开启',
      pinyin: 'jìngmén',
      subtitle: 'Mirror 8 shattered! Slash fast with your Broadsword (刀 dāo)!',
      durationSec: 62,
      portalOpen: true,
      unlockWeapons: ['broadsword'],
      coachVoiceKey: 'coach_breach',
      spawnIntervalSec: 1.75,
      maxConcurrent: 5,
    },
    {
      kind: 'imps_deflect',
      title: 'Hover-Imps & Orb Deflection!',
      hanzi: '飞怪与反击',
      pinyin: 'fǎnjī',
      subtitle: 'Right-Click / Drag-Slash (or L) fires a Broadsword wind wave & bounces plasma orbs!',
      durationSec: 65,
      portalOpen: true,
      unlockWeapons: ['broadsword'],
      coachVoiceKey: 'coach_scout_intro',
      spawnIntervalSec: 1.55,
      maxConcurrent: 6,
    },
    {
      kind: 'bruiser_rush',
      title: 'Shield Bruiser Rush!',
      hanzi: '护盾霸突袭',
      pinyin: 'hùdùn',
      subtitle: 'Fast wave incoming! Kick (Space/K) or heavy Broadsword (刀) smashes shields!',
      durationSec: 70,
      portalOpen: true,
      unlockWeapons: ['broadsword'],
      coachVoiceKey: 'coach_mabu_dodge',
      spawnIntervalSec: 1.8,
      maxConcurrent: 6,
    },
    {
      kind: 'boss_xingba',
      title: 'Boss: Commander Xing-Ba (刀)',
      hanzi: '首领星霸战',
      pinyin: 'shǒulǐng Xīngbà',
      subtitle: 'Squat (S / 马步) under high beams & unleash Dragon Qi Wave (Q/E)!',
      durationSec: 65,
      portalOpen: true,
      unlockWeapons: ['broadsword'],
      coachVoiceKey: 'coach_broadsword_unlock',
      spawnIntervalSec: 2.35,
      maxConcurrent: 5,
    },
    {
      kind: 'cooldown',
      title: 'Seal Mirror & Salute',
      hanzi: '封镜敬礼',
      pinyin: 'xièxie shīfu',
      subtitle: 'Great speed! Salute Master Song — 谢谢师父! (Fan 扇 unlocks in Level 2!)',
      durationSec: 20,
      portalOpen: false,
      unlockWeapons: ['broadsword'],
      coachVoiceKey: 'coach_victory',
      spawnIntervalSec: 0,
      maxConcurrent: 0,
    },
  ]),
};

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
