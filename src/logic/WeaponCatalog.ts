export type WeaponId = 'fists' | 'staff' | 'fan' | 'daggers' | 'broadsword';

export interface WeaponSpec {
  id: WeaponId;
  slot: number;
  name: string;
  hanzi: string;
  pinyin: string;
  en: string;
  voiceKey: string;
  damage: number;
  heavyDamage: number;
  cooldownSec: number;
  rangeZ: number;
  laneSplash: number; // 0 = active lane only, 1 = sweeps adjacent lanes too
  breaksShield: boolean;
  reflectsOrb: boolean;
  firesProjectile: boolean;
  critMultiplier: number; // against staggered/unshielded enemies
  colorHex: string;
  colorInt: number;
  shortHint: string;
  unlockPhase: number;
}

export const WEAPON_ORDER: WeaponId[] = ['fists', 'staff', 'fan', 'daggers', 'broadsword'];

export const WEAPON_CATALOG: Record<WeaponId, WeaponSpec> = {
  fists: {
    id: 'fists',
    slot: 1,
    name: 'Fists & Kicks',
    hanzi: '拳脚',
    pinyin: 'quánjiǎo',
    en: 'Fists & Kicks',
    voiceKey: 'quan',
    damage: 24,
    heavyDamage: 38,
    cooldownSec: 0.22,
    rangeZ: 3.8,
    laneSplash: 0,
    breaksShield: false, // Kick (Space/K) always breaks shields!
    reflectsOrb: false,
    firesProjectile: false,
    critMultiplier: 1.25,
    colorHex: '#f4f7fb',
    colorInt: 0xf4f7fb,
    shortHint: 'Fast 1-2 punches + Shield-breaking Kick!',
    unlockPhase: 0,
  },
  staff: {
    id: 'staff',
    slot: 2,
    name: 'Bo Staff',
    hanzi: '棍',
    pinyin: 'gùn',
    en: 'Bo Staff',
    voiceKey: 'gun',
    damage: 28,
    heavyDamage: 42,
    cooldownSec: 0.30,
    rangeZ: 4.5,
    laneSplash: 1, // Sweeps 2-3 lanes wide!
    breaksShield: false,
    reflectsOrb: true,
    firesProjectile: false,
    critMultiplier: 1.35,
    colorHex: '#e0a96d',
    colorInt: 0xd99b52,
    shortHint: 'Wide sweep + reflects alien plasma orbs!',
    unlockPhase: 2,
  },
  fan: {
    id: 'fan',
    slot: 3,
    name: 'Battle Fan',
    hanzi: '扇',
    pinyin: 'shàn',
    en: 'Battle Fan',
    voiceKey: 'shan',
    damage: 24,
    heavyDamage: 36,
    cooldownSec: 0.34,
    rangeZ: 7.5,
    laneSplash: 0,
    breaksShield: false,
    reflectsOrb: true,
    firesProjectile: true, // Launches jade wind crescent across the mirror!
    critMultiplier: 1.4,
    colorHex: '#ff4d6d',
    colorInt: 0xff4d6d,
    shortHint: 'Fires jade wind crescent — downs flying imps!',
    unlockPhase: 2,
  },
  daggers: {
    id: 'daggers',
    slot: 4,
    name: 'Twin Daggers',
    hanzi: '匕首',
    pinyin: 'bǐshǒu',
    en: 'Twin Daggers',
    voiceKey: 'bishou',
    damage: 22,
    heavyDamage: 40,
    cooldownSec: 0.14,
    rangeZ: 3.9,
    laneSplash: 0,
    breaksShield: false,
    reflectsOrb: false,
    firesProjectile: false,
    critMultiplier: 2.0, // Huge crits once shield is kicked open!
    colorHex: '#38e8ff',
    colorInt: 0x38e8ff,
    shortHint: 'Blazing dual-slash + 2× crit on broken guards!',
    unlockPhase: 3,
  },
  broadsword: {
    id: 'broadsword',
    slot: 5,
    name: 'Broadsword',
    hanzi: '刀',
    pinyin: 'dāo',
    en: 'Broadsword',
    voiceKey: 'dao',
    damage: 48,
    heavyDamage: 72,
    cooldownSec: 0.36,
    rangeZ: 4.9,
    laneSplash: 1,
    breaksShield: true,
    reflectsOrb: true,
    firesProjectile: false,
    critMultiplier: 1.65,
    colorHex: '#ff922b',
    colorInt: 0xff922b,
    shortHint: 'Dragon-flame cleave! Smashes shields & Boss armor!',
    unlockPhase: 4,
  },
};

export function getUnlockedWeaponsForPhase(phaseIndex: number): WeaponId[] {
  return WEAPON_ORDER.filter((id) => WEAPON_CATALOG[id].unlockPhase <= phaseIndex);
}
