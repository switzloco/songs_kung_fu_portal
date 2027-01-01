export type StudentId = 'hugo' | 'alma' | 'valentine';

export interface StudentProfile {
  id: StudentId;
  name: string;
  hanzi: string;
  pinyin: string;
  sashName: string;
  sashColor: number;
  sashHex: string;
  accentHex: string;
  heightM: number;
  portrait: string;
  voiceKey: string;
  signatureWeapon: WeaponId;
  bonusLabel: string;
  speedBonus: number;
  qiGainBonus: number;
  kickPowerBonus: number;
}

import type { WeaponId } from './WeaponCatalog';

export const STUDENT_PROFILES: Record<StudentId, StudentProfile> = {
  hugo: {
    id: 'hugo',
    name: 'Hugo',
    hanzi: '雨果',
    pinyin: 'Yǔguǒ',
    sashName: 'Blue Sash · 蓝带',
    sashColor: 0x1e6dff,
    sashHex: '#2e7bff',
    accentHex: '#66b2ff',
    heightM: 1.48,
    portrait: 'assets/concepts/hero_hugo_sash.png',
    voiceKey: 'name_hugo',
    signatureWeapon: 'broadsword',
    bonusLabel: '+20% Qi Focus',
    speedBonus: 1.08,
    qiGainBonus: 1.2,
    kickPowerBonus: 1.0,
  },
  alma: {
    id: 'alma',
    name: 'Alma',
    hanzi: '艾玛',
    pinyin: 'Àimǎ',
    sashName: 'Crimson Sash · 红带',
    sashColor: 0xd92638,
    sashHex: '#e63946',
    accentHex: '#ff7b88',
    heightM: 1.62,
    portrait: 'assets/concepts/hero_alma_fan_stance.png',
    voiceKey: 'name_alma',
    signatureWeapon: 'fan',
    bonusLabel: '+20% Wind Fan Speed',
    speedBonus: 1.15,
    qiGainBonus: 1.08,
    kickPowerBonus: 1.05,
  },
  valentine: {
    id: 'valentine',
    name: 'Valentine',
    hanzi: '瓦伦丁',
    pinyin: 'Wǎlúndīng',
    sashName: 'Emerald Sash · 翠带',
    sashColor: 0x1cb57a,
    sashHex: '#1cb57a',
    accentHex: '#ffd166',
    heightM: 1.56,
    portrait: 'assets/concepts/hero_valentine_staff_stance.png',
    voiceKey: 'name_valentine',
    signatureWeapon: 'staff',
    bonusLabel: '+20% Kick Power',
    speedBonus: 1.05,
    qiGainBonus: 1.05,
    kickPowerBonus: 1.2,
  },
};

export const STUDENT_LIST: StudentProfile[] = [
  STUDENT_PROFILES.hugo,
  STUDENT_PROFILES.alma,
  STUDENT_PROFILES.valentine,
];
