import type { WeaponId } from './WeaponCatalog';

export type PhaseKind =
  | 'warmup'
  | 'scouts'
  | 'weapons_staff_fan'
  | 'bruisers_daggers'
  | 'boss_broadsword'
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
      title: 'Warmup & Board Break',
      hanzi: '热身打木板',
      pinyin: 'rèshēn',
      subtitle: 'Punch (Click/J), Kick (Space/K), & Horse Stance (S)!',
      durationSec: 40,
      portalOpen: false,
      unlockWeapons: ['fists'],
      coachVoiceKey: 'coach_welcome',
      spawnIntervalSec: 0,
      maxConcurrent: 0,
    },
    {
      kind: 'scouts',
      title: 'Portal Breach — Scouts!',
      hanzi: '镜门开启',
      pinyin: 'jìngmén',
      subtitle: 'Mirror 8 cracked! Knock saucer scouts back with fists & kicks!',
      durationSec: 55,
      portalOpen: true,
      unlockWeapons: ['fists'],
      coachVoiceKey: 'coach_breach',
      spawnIntervalSec: 2.9,
      maxConcurrent: 4,
    },
    {
      kind: 'weapons_staff_fan',
      title: 'Staff (棍) & Battle Fan (扇)',
      hanzi: '棍与铁扇',
      pinyin: 'gùn yǔ shàn',
      subtitle: 'Key 2 Bo Staff sweeps & reflects orbs! Key 3 Fan hits flying imps!',
      durationSec: 55,
      portalOpen: true,
      unlockWeapons: ['fists', 'staff', 'fan'],
      coachVoiceKey: 'coach_staff_unlock',
      spawnIntervalSec: 2.6,
      maxConcurrent: 5,
    },
    {
      kind: 'bruisers_daggers',
      title: 'Shield Bruisers & Daggers (匕首)',
      hanzi: '护盾霸与匕首',
      pinyin: 'bǐshǒu',
      subtitle: 'Kick (Space/K) cracks amber shields — shred with Key 4 Daggers!',
      durationSec: 65,
      portalOpen: true,
      unlockWeapons: ['fists', 'staff', 'fan', 'daggers'],
      coachVoiceKey: 'coach_dagger_unlock',
      spawnIntervalSec: 3.1,
      maxConcurrent: 5,
    },
    {
      kind: 'boss_broadsword',
      title: 'Boss: Commander Xing-Ba (刀)',
      hanzi: '首领星霸战',
      pinyin: 'shǒulǐng Xīngbà',
      subtitle: 'Catch Key 5 Broadsword! Squat (S) under halo beams & unleash Qi (Q/E)!',
      durationSec: 65,
      portalOpen: true,
      unlockWeapons: ['fists', 'staff', 'fan', 'daggers', 'broadsword'],
      coachVoiceKey: 'coach_broadsword_unlock',
      spawnIntervalSec: 4.2,
      maxConcurrent: 4,
    },
    {
      kind: 'cooldown',
      title: 'Seal Mirror & Salute',
      hanzi: '封镜敬礼',
      pinyin: 'xièxie shīfu',
      subtitle: 'Take a deep breath and salute Master Song — 谢谢师父!',
      durationSec: 20,
      portalOpen: false,
      unlockWeapons: ['fists', 'staff', 'fan', 'daggers', 'broadsword'],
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
