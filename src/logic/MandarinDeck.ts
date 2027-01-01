export type ActionTrigger =
  | 'punch'
  | 'kick'
  | 'squat'
  | 'guard'
  | 'dodge'
  | 'weapon_staff'
  | 'weapon_fan'
  | 'weapon_daggers'
  | 'weapon_broadsword'
  | 'qi_wave';

export interface MandarinWord {
  id: string;
  hanzi: string;
  pinyin: string;
  en: string;
  shortEn: string;
  icon: string;
  tone: 1 | 2 | 3 | 4 | 0;
  voiceKey: string;
  trigger?: ActionTrigger;
  cuePrompt: string;
}

export type ScaffoldStage = 'full' | 'pinyin_only' | 'hanzi_recall';

export function getScaffoldStage(mastery: number): ScaffoldStage {
  if (mastery < 2) return 'full';
  if (mastery < 4) return 'pinyin_only';
  return 'hanzi_recall';
}

export function formatScaffoldBadge(
  word: MandarinWord,
  mastery: number,
  allowEnglish = true,
): { main: string; sub: string; stage: ScaffoldStage } {
  const stage = getScaffoldStage(mastery);
  if (stage === 'full' && allowEnglish) {
    return { main: `${word.icon} ${word.hanzi}`, sub: `${word.pinyin} • ${word.shortEn}`, stage };
  }
  if (stage === 'hanzi_recall') {
    return { main: word.hanzi, sub: 'RECALL 3×', stage };
  }
  return { main: `${word.icon} ${word.hanzi}`, sub: word.pinyin, stage };
}

export const LEVEL1_MANDARIN_WORDS: MandarinWord[] = [
  { id: 'shifu', hanzi: '师父', pinyin: 'shīfu', en: 'Master / Coach', shortEn: 'Master', icon: '🥋', tone: 1, voiceKey: 'shifu', cuePrompt: 'Say 师父 (shīfu) — Bow & Punch!' },
  { id: 'mingbai', hanzi: '明白', pinyin: 'míngbai', en: 'Understood!', shortEn: 'Got it!', icon: '✅', tone: 2, voiceKey: 'mingbai', trigger: 'punch', cuePrompt: 'Master Song says: 明白! Strike now!' },
  { id: 'mabu', hanzi: '马步', pinyin: 'mǎbù', en: 'Horse Stance Squat', shortEn: 'Squat', icon: '⬇️', tone: 3, voiceKey: 'mabu', trigger: 'squat', cuePrompt: 'Hold S (or squat in VR) for 马步 mǎbù!' },
  { id: 'quan', hanzi: '拳', pinyin: 'quán', en: 'Punch', shortEn: 'Punch', icon: '👊', tone: 2, voiceKey: 'quan', trigger: 'punch', cuePrompt: 'Left-Click or J — 出拳! Punch!' },
  { id: 'ti', hanzi: '踢', pinyin: 'tī', en: 'Kick', shortEn: 'Kick', icon: '🦶', tone: 1, voiceKey: 'ti', trigger: 'kick', cuePrompt: 'Space or K — 踢! Snap Kick!' },
  { id: 'dang', hanzi: '挡', pinyin: 'dǎng', en: 'Block / Guard', shortEn: 'Guard', icon: '🛡️', tone: 3, voiceKey: 'dang', trigger: 'guard', cuePrompt: 'Hold W or Shift — 挡! Guard Up!' },
  { id: 'gun', hanzi: '棍', pinyin: 'gùn', en: 'Bo Staff', shortEn: 'Staff', icon: '🥢', tone: 4, voiceKey: 'gun', trigger: 'weapon_staff', cuePrompt: 'Level 3 Unlock — 棍 gùn! Bo Staff!' },
  { id: 'shan', hanzi: '扇', pinyin: 'shàn', en: 'Battle Fan', shortEn: 'Fan', icon: '🪭', tone: 4, voiceKey: 'shan', trigger: 'weapon_fan', cuePrompt: 'Level 2 Unlock — 扇 shàn! Kung Fu Fan!' },
  { id: 'bishou', hanzi: '匕首', pinyin: 'bǐshǒu', en: 'Twin Daggers', shortEn: 'Daggers', icon: '🗡️', tone: 3, voiceKey: 'bishou', trigger: 'weapon_daggers', cuePrompt: 'Bonus Weapon — 匕首 bǐshǒu! Twin Daggers!' },
  { id: 'dao', hanzi: '刀', pinyin: 'dāo', en: 'Broadsword', shortEn: 'Broadsword', icon: '⚔️', tone: 1, voiceKey: 'dao', trigger: 'weapon_broadsword', cuePrompt: 'Click / J — 刀 dāo! Broadsword Slash!' },
  { id: 'jiayou', hanzi: '加油', pinyin: 'jiāyóu', en: 'Go! Full Power!', shortEn: 'Qi Wave', icon: '⚡', tone: 1, voiceKey: 'jiayou', trigger: 'qi_wave', cuePrompt: 'Press Q or E — 加油! Dragon Qi Wave!' },
  { id: 'xiexie', hanzi: '谢谢', pinyin: 'xièxie', en: 'Thank You!', shortEn: 'Thanks', icon: '🙏', tone: 4, voiceKey: 'xiexie', cuePrompt: '谢谢师父! Salute Master Song!' },
];

export const LEVEL2_MANDARIN_WORDS: MandarinWord[] = [
  { id: 'shan', hanzi: '扇', pinyin: 'shàn', en: 'Kung Fu Fan', shortEn: 'Fan', icon: '🪭', tone: 4, voiceKey: 'shan', trigger: 'weapon_fan', cuePrompt: 'Key 2 — 扇 shàn! Snap Your Kung Fu Fan!' },
  { id: 'feng', hanzi: '风', pinyin: 'fēng', en: 'Wind / Gust', shortEn: 'Wind', icon: '🌪️', tone: 1, voiceKey: 'feng', trigger: 'weapon_fan', cuePrompt: 'Right-Click / L — 风 fēng! Hurricane Gust!' },
  { id: 'kai', hanzi: '开', pinyin: 'kāi', en: 'Open!', shortEn: 'Open', icon: '✨', tone: 1, voiceKey: 'kai', trigger: 'weapon_fan', cuePrompt: '开扇 kāi shàn — Snap Open the Fan!' },
  { id: 'kuai', hanzi: '快', pinyin: 'kuài', en: 'Fast!', shortEn: 'Fast', icon: '⚡', tone: 4, voiceKey: 'kuai', trigger: 'punch', cuePrompt: '快 kuài — Fast Wind Combo!' },
  { id: 'zhuan', hanzi: '转', pinyin: 'zhuǎn', en: 'Spin / Turn!', shortEn: 'Dodge', icon: '💨', tone: 3, voiceKey: 'zhuan', trigger: 'dodge', cuePrompt: 'A / D — 转 zhuǎn! Spin & Dodge!' },
  { id: 'dao', hanzi: '刀', pinyin: 'dāo', en: 'Broadsword', shortEn: 'Broadsword', icon: '⚔️', tone: 1, voiceKey: 'dao', trigger: 'weapon_broadsword', cuePrompt: 'Key 1 — 刀 dāo! Swap to Broadsword!' },
  { id: 'mabu', hanzi: '马步', pinyin: 'mǎbù', en: 'Horse Stance Squat', shortEn: 'Squat', icon: '⬇️', tone: 3, voiceKey: 'mabu', trigger: 'squat', cuePrompt: 'Hold S — 马步 mǎbù! Squat & Charge Qi!' },
  { id: 'ti', hanzi: '踢', pinyin: 'tī', en: 'Kick', shortEn: 'Kick', icon: '🦶', tone: 1, voiceKey: 'ti', trigger: 'kick', cuePrompt: 'Space / K — 踢 tī! Crack Amber Shields!' },
  { id: 'dang', hanzi: '挡', pinyin: 'dǎng', en: 'Block / Guard', shortEn: 'Guard', icon: '🛡️', tone: 3, voiceKey: 'dang', trigger: 'guard', cuePrompt: 'Hold W / Shift — 挡 dǎng! Guard Up!' },
  { id: 'jiayou', hanzi: '加油', pinyin: 'jiāyóu', en: 'Go! Full Power!', shortEn: 'Qi Wave', icon: '⚡', tone: 1, voiceKey: 'jiayou', trigger: 'qi_wave', cuePrompt: 'Press Q / E — 加油! Dragon Qi Wave!' },
  { id: 'mingbai', hanzi: '明白', pinyin: 'míngbai', en: 'Understood!', shortEn: 'Got it!', icon: '✅', tone: 2, voiceKey: 'mingbai', trigger: 'punch', cuePrompt: '明白 míngbai! Strike Now!' },
  { id: 'xiexie', hanzi: '谢谢', pinyin: 'xièxie', en: 'Thank You!', shortEn: 'Thanks', icon: '🙏', tone: 4, voiceKey: 'xiexie', cuePrompt: '谢谢师父! Salute Master Song!' },
];

export function getMandarinWordsForLevel(level: 1 | 2): MandarinWord[] {
  return level === 2 ? LEVEL2_MANDARIN_WORDS : LEVEL1_MANDARIN_WORDS;
}

export interface ActiveCallout {
  word: MandarinWord;
  expiresAt: number;
  durationSec: number;
  completed: boolean;
}

export class MandarinPromptScheduler {
  private wordPool: MandarinWord[] = LEVEL1_MANDARIN_WORDS;
  private mastery = new Map<string, number>();
  private active: ActiveCallout | null = null;
  private lastExpired: MandarinWord | null = null;
  private nextCalloutAt = 16;
  private cursor = 0;

  constructor(words: MandarinWord[] = LEVEL1_MANDARIN_WORDS) {
    this.setWordPool(words);
  }

  public setWordPool(words: MandarinWord[]): void {
    this.wordPool = words;
    for (const w of words) {
      if (!this.mastery.has(w.id)) this.mastery.set(w.id, 0);
    }
  }

  public reset(): void {
    this.active = null;
    this.lastExpired = null;
    this.nextCalloutAt = 16;
    this.cursor = 0;
    this.mastery.clear();
    for (const w of this.wordPool) {
      this.mastery.set(w.id, 0);
    }
  }

  public markPracticed(wordId: string, bonus = 1): void {
    const prev = this.mastery.get(wordId) ?? 0;
    this.mastery.set(wordId, Math.min(5, prev + bonus));
  }

  public getMastery(wordId: string): number {
    return this.mastery.get(wordId) ?? 0;
  }

  public getAllMastery(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [k, v] of this.mastery.entries()) {
      out[k] = v;
    }
    return out;
  }

  public restoreMastery(map: Record<string, number>): void {
    for (const w of this.wordPool) {
      const v = map[w.id];
      this.mastery.set(w.id, typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(5, Math.round(v))) : 0);
    }
  }

  public getActiveCallout(): ActiveCallout | null {
    return this.active;
  }

  public consumeExpired(): MandarinWord | null {
    const missed = this.lastExpired;
    this.lastExpired = null;
    return missed;
  }

  public update(elapsedSec: number, phaseIndex: number, unlockedTriggers: ActionTrigger[]): ActiveCallout | null {
    if (this.active && elapsedSec >= this.active.expiresAt) {
      if (!this.active.completed) {
        this.lastExpired = this.active.word;
      }
      this.active = null;
    }
    if (!this.active && phaseIndex >= 1 && phaseIndex <= 4 && elapsedSec >= this.nextCalloutAt) {
      const candidates = this.wordPool.filter(
        (w) => w.trigger && unlockedTriggers.includes(w.trigger),
      );
      if (candidates.length > 0) {
        const word = candidates[this.cursor % candidates.length];
        this.cursor += 1;
        const durationSec = 4.2; // Generous fun window for reading/hearing Mandarin + acting!
        this.active = {
          word,
          expiresAt: elapsedSec + durationSec,
          durationSec,
          completed: false,
        };
        this.nextCalloutAt = elapsedSec + 18;
        return this.active;
      }
    }
    return null;
  }

  public checkAction(action: ActionTrigger): MandarinWord | null {
    if (!this.active || this.active.completed) return null;
    if (this.active.word.trigger === action) {
      this.active.completed = true;
      const w = this.active.word;
      this.markPracticed(w.id, 1);
      this.active = null;
      return w;
    }
    return null;
  }
}

export function getToneColor(tone: MandarinWord['tone']): string {
  switch (tone) {
    case 1: return '#4cc9f0'; // High flat — sky cyan
    case 2: return '#52d17c'; // Rising — jade green
    case 3: return '#ffd166'; // Dipping — warm gold
    case 4: return '#ff595e'; // Falling — crimson red
    default: return '#cbd5e1';
  }
}

export interface QuizQuestion {
  target: MandarinWord;
  choices: MandarinWord[];
}

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildQuizQuestions(
  count = 3,
  rng: () => number = Math.random,
  words: MandarinWord[] = LEVEL1_MANDARIN_WORDS,
): QuizQuestion[] {
  const pool = shuffleInPlace([...words], rng);
  const targets = pool.slice(0, Math.min(count, pool.length));
  return targets.map((target) => {
    const distractors = shuffleInPlace(
      words.filter((w) => w.id !== target.id),
      rng,
    ).slice(0, 3);
    const choices = shuffleInPlace([target, ...distractors], rng);
    return { target, choices };
  });
}
