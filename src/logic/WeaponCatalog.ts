export type WeaponId = 'fists' | 'broadsword' | 'fan' | 'staff';

export interface WeaponSpec {
  id: WeaponId;
  slot: number;
  name: string;
  hanzi: string;
  pinyin: string;
  en: string;
  voiceKey: string;
  thumb: string;
  damage: number;
  heavyDamage: number;
  cooldownSec: number;
  rangeZ: number;
  laneSplash: number; // 0 = active lane only, 1 = sweeps adjacent lanes too
  breaksShield: boolean;
  reflectsOrb: boolean;
  firesProjectile: boolean;
  critMultiplier: number;
  colorHex: string;
  colorInt: number;
  shortHint: string;
  unlockLevel: number; // 1 = usable right now in Level 1; 2/3 = shown locked
  lockBadge: string;
}

// Exactly 3 weapons shown in the bottom bar: Broadsword (1, active), Fan (2, locked Lvl 2), Bo Staff (3, locked Lvl 3)
export const WEAPON_ORDER: WeaponId[] = ['broadsword', 'fan', 'staff'];

export const WEAPON_CATALOG: Record<WeaponId, WeaponSpec> = {
  fists: {
    id: 'fists',
    slot: 0,
    name: 'Fists & Kicks',
    hanzi: '拳',
    pinyin: 'quán',
    en: 'Kung Fu Fists',
    voiceKey: 'quan',
    thumb: 'assets/concepts/hero_hugo_sash.png',
    damage: 26,
    heavyDamage: 40,
    cooldownSec: 0.14,
    rangeZ: 4.5,
    laneSplash: 0,
    breaksShield: false,
    reflectsOrb: true,
    firesProjectile: false,
    critMultiplier: 1.55,
    colorHex: '#38bdf8',
    colorInt: 0x38bdf8,
    shortHint: 'Fast Jab/Cross (Click/J), Snap Kick (Space/K), Qi Palm Wave (Right-Click/L)!',
    unlockLevel: 1,
    lockBadge: '',
  },
  broadsword: {
    id: 'broadsword',
    slot: 1,
    name: 'Broadsword',
    hanzi: '刀',
    pinyin: 'dāo',
    en: 'Broadsword',
    voiceKey: 'dao',
    thumb: 'assets/concepts/weapon_broadsword_dao.png',
    damage: 42,
    heavyDamage: 68,
    cooldownSec: 0.13, // Ultra-snappy fast arcade slashes!
    rangeZ: 5.4,
    laneSplash: 1, // Generous wide steel cleave
    breaksShield: true,
    reflectsOrb: true,
    firesProjectile: false,
    critMultiplier: 1.75,
    colorHex: '#f97316',
    colorInt: 0xff922b,
    shortHint: 'Fast steel cleave! Right-Click/Drag for wind wave & orb reflect!',
    unlockLevel: 1,
    lockBadge: '🔒 PHASE 4',
  },
  fan: {
    id: 'fan',
    slot: 2,
    name: 'Kung Fu Fan',
    hanzi: '扇',
    pinyin: 'shàn',
    en: 'Battle Fan',
    voiceKey: 'shan',
    thumb: 'assets/concepts/weapon_kungfu_fan_open.png',
    damage: 34,
    heavyDamage: 54,
    cooldownSec: 0.19,
    rangeZ: 7.8,
    laneSplash: 0,
    breaksShield: false,
    reflectsOrb: true,
    firesProjectile: true,
    critMultiplier: 1.5,
    colorHex: '#e63946',
    colorInt: 0xff4d6d,
    shortHint: 'Snap crimson wind waves! Right-Click/Drag unleashes a 3-lane Hurricane Fan Gust!',
    unlockLevel: 2,
    lockBadge: '🔒 LVL 2',
  },
  staff: {
    id: 'staff',
    slot: 3,
    name: 'Bo Staff',
    hanzi: '棍',
    pinyin: 'gùn',
    en: 'Bo Staff',
    voiceKey: 'gun',
    thumb: 'assets/concepts/weapon_bostaff.png',
    damage: 34,
    heavyDamage: 52,
    cooldownSec: 0.22,
    rangeZ: 5.8,
    laneSplash: 1,
    breaksShield: false,
    reflectsOrb: true,
    firesProjectile: false,
    critMultiplier: 1.4,
    colorHex: '#d4a373',
    colorInt: 0xd99b52,
    shortHint: 'Unlocks in Level 3!',
    unlockLevel: 3,
    lockBadge: '🔒 LVL 3',
  },
};

export function getUnlockedWeaponsForLevel(levelNumber: number): WeaponId[] {
  return WEAPON_ORDER.filter((id) => WEAPON_CATALOG[id].unlockLevel <= levelNumber);
}
