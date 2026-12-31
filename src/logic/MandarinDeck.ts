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
  tone: 1 | 2 | 3 | 4 | 0;
  voiceKey: string;
  trigger?: ActionTrigger;
  cuePrompt: string;
}

export const LEVEL1_MANDARIN_WORDS: MandarinWord[] = [
  { id: 'shifu', hanzi: '师父', pinyin: 'shīfu', en: 'Master / Coach', tone: 1, voiceKey: 'shifu', cuePrompt: 'Say 师父 (shīfu) — Bow & Punch!' },
  { id: 'mingbai', hanzi: '明白', pinyin: 'míngbai', en: 'Understood!', tone: 2, voiceKey: 'mingbai', trigger: 'punch', cuePrompt: 'Master Song says: 明白! Strike now!' },
  { id: 'mabu', hanzi: '马步', pinyin: 'mǎbù', en: 'Horse Stance Squat', tone: 3, voiceKey: 'mabu', trigger: 'squat', cuePrompt: 'Hold S (or squat in VR) for 马步 mǎbù!' },
  { id: 'quan', hanzi: '拳', pinyin: 'quán', en: 'Punch', tone: 2, voiceKey: 'quan', trigger: 'punch', cuePrompt: 'Left-Click or J — 出拳! Punch!' },
  { id: 'ti', hanzi: '踢', pinyin: 'tī', en: 'Kick', tone: 1, voiceKey: 'ti', trigger: 'kick', cuePrompt: 'Space or K — 踢! Snap Kick!' },
  { id: 'dang', hanzi: '挡', pinyin: 'dǎng', en: 'Block / Guard', tone: 3, voiceKey: 'dang', trigger: 'guard', cuePrompt: 'Hold W or Shift — 挡! Guard Up!' },
  { id: 'gun', hanzi: '棍', pinyin: 'gùn', en: 'Bo Staff', tone: 4, voiceKey: 'gun', trigger: 'weapon_staff', cuePrompt: 'Key 2 — 棍 gùn! Sweep with Bo Staff!' },
  { id: 'shan', hanzi: '扇', pinyin: 'shàn', en: 'Battle Fan', tone: 4, voiceKey: 'shan', trigger: 'weapon_fan', cuePrompt: 'Key 3 — 扇 shàn! Fire Fan Wind Wave!' },
  { id: 'bishou', hanzi: '匕首', pinyin: 'bǐshǒu', en: 'Twin Daggers', tone: 3, voiceKey: 'bishou', trigger: 'weapon_daggers', cuePrompt: 'Key 4 — 匕首 bǐshǒu! Rapid Slash!' },
  { id: 'dao', hanzi: '刀', pinyin: 'dāo', en: 'Broadsword', tone: 1, voiceKey: 'dao', trigger: 'weapon_broadsword', cuePrompt: 'Key 5 — 刀 dāo! Dragon Cleave!' },
  { id: 'jiayou', hanzi: '加油', pinyin: 'jiāyóu', en: 'Go! Full Power!', tone: 1, voiceKey: 'jiayou', trigger: 'qi_wave', cuePrompt: 'Press Q or E — 加油! Dragon Qi Wave!' },
  { id: 'xiexie', hanzi: '谢谢', pinyin: 'xièxie', en: 'Thank You!', tone: 4, voiceKey: 'xiexie', cuePrompt: '谢谢师父! Salute Master Song!' },
];

export interface ActiveCallout {
  word: MandarinWord;
  expiresAt: number;
  durationSec: number;
  completed: boolean;
}

export class MandarinPromptScheduler {
  private mastery = new Map<string, number>();
  private active: ActiveCallout | null = null;
  private nextCalloutAt = 16;
  private cursor = 0;

  constructor() {
    for (const w of LEVEL1_MANDARIN_WORDS) {
      this.mastery.set(w.id, 0);
    }
  }

  public reset(): void {
    this.active = null;
    this.nextCalloutAt = 16;
    this.cursor = 0;
    for (const w of LEVEL1_MANDARIN_WORDS) {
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

  public getActiveCallout(): ActiveCallout | null {
    return this.active;
  }

  public update(elapsedSec: number, phaseIndex: number, unlockedTriggers: ActionTrigger[]): ActiveCallout | null {
    if (this.active && elapsedSec >= this.active.expiresAt) {
      this.active = null;
    }
    if (!this.active && phaseIndex >= 1 && phaseIndex <= 4 && elapsedSec >= this.nextCalloutAt) {
      const candidates = LEVEL1_MANDARIN_WORDS.filter(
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
