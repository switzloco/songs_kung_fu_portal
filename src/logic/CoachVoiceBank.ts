export type CoachResponsePool =
  | 'praise_hit'
  | 'combo_hype'
  | 'encourage'
  | 'technique'
  | 'coach_rally';

export interface CoachResponse {
  id: string;
  pool: CoachResponsePool;
  text: string;
  hanzi: string;
  pinyin: string;
  en: string;
  positive: boolean;
}

/**
 * 50 native Mandarin Master Song reactions (`resp_01`..`resp_50`) —
 * 42 upbeat, positive cheers & technique compliments (84%) plus 8 warm coaching cues.
 */
export const COACH_RESPONSES: readonly CoachResponse[] = [
  // praise_hit (12 positive — resp_01..resp_12)
  { id: 'resp_01', pool: 'praise_hit', text: '明白！', hanzi: '明白！', pinyin: 'Míngbai!', en: 'Got it! / Understood!', positive: true },
  { id: 'resp_02', pool: 'praise_hit', text: '太棒了！', hanzi: '太棒了！', pinyin: 'Tài bàng le!', en: 'Awesome!', positive: true },
  { id: 'resp_03', pool: 'praise_hit', text: '好功夫！', hanzi: '好功夫！', pinyin: 'Hǎo gōngfu!', en: 'Great Kung Fu!', positive: true },
  { id: 'resp_04', pool: 'praise_hit', text: '漂亮！', hanzi: '漂亮！', pinyin: 'Piàoliang!', en: 'Beautiful strike!', positive: true },
  { id: 'resp_05', pool: 'praise_hit', text: '厉害！', hanzi: '厉害！', pinyin: 'Lìhai!', en: 'Impressive!', positive: true },
  { id: 'resp_06', pool: 'praise_hit', text: '打得好！', hanzi: '打得好！', pinyin: 'Dǎ de hǎo!', en: 'Great hit!', positive: true },
  { id: 'resp_07', pool: 'praise_hit', text: '真厉害！', hanzi: '真厉害！', pinyin: 'Zhēn lìhai!', en: 'Really awesome!', positive: true },
  { id: 'resp_08', pool: 'praise_hit', text: '好样的！', hanzi: '好样的！', pinyin: 'Hǎoyàng de!', en: 'Way to go!', positive: true },
  { id: 'resp_09', pool: 'praise_hit', text: '干得好！', hanzi: '干得好！', pinyin: 'Gàn de hǎo!', en: 'Well done!', positive: true },
  { id: 'resp_10', pool: 'praise_hit', text: '太厉害了！', hanzi: '太厉害了！', pinyin: 'Tài lìhai le!', en: 'So strong!', positive: true },
  { id: 'resp_11', pool: 'praise_hit', text: '好极了！', hanzi: '好极了！', pinyin: 'Hǎo jíle!', en: 'Fantastic!', positive: true },
  { id: 'resp_12', pool: 'praise_hit', text: '完美！', hanzi: '完美！', pinyin: 'Wánměi!', en: 'Perfect!', positive: true },

  // combo_hype (10 positive — resp_13..resp_22)
  { id: 'resp_13', pool: 'combo_hype', text: '连击太帅了！', hanzi: '连击太帅了！', pinyin: 'Liánjī tài shuài le!', en: 'Sick combo!', positive: true },
  { id: 'resp_14', pool: 'combo_hype', text: '不可阻挡！', hanzi: '不可阻挡！', pinyin: 'Bùkě zǔdǎng!', en: 'Unstoppable!', positive: true },
  { id: 'resp_15', pool: 'combo_hype', text: '功夫大师！', hanzi: '功夫大师！', pinyin: 'Gōngfu dàshī!', en: 'Kung Fu Master!', positive: true },
  { id: 'resp_16', pool: 'combo_hype', text: '真帅！', hanzi: '真帅！', pinyin: 'Zhēn shuài!', en: 'So cool!', positive: true },
  { id: 'resp_17', pool: 'combo_hype', text: '太强了！', hanzi: '太强了！', pinyin: 'Tài qiáng le!', en: 'So powerful!', positive: true },
  { id: 'resp_18', pool: 'combo_hype', text: '势不可挡！', hanzi: '势不可挡！', pinyin: 'Shì bùkě dǎng!', en: 'Unstoppable momentum!', positive: true },
  { id: 'resp_19', pool: 'combo_hype', text: '神勇！', hanzi: '神勇！', pinyin: 'Shényǒng!', en: 'Heroic!', positive: true },
  { id: 'resp_20', pool: 'combo_hype', text: '绝招！', hanzi: '绝招！', pinyin: 'Juézhāo!', en: 'Signature move!', positive: true },
  { id: 'resp_21', pool: 'combo_hype', text: '出神入化！', hanzi: '出神入化！', pinyin: 'Chūshén rùhuà!', en: 'Masterful technique!', positive: true },
  { id: 'resp_22', pool: 'combo_hype', text: '全场最佳！', hanzi: '全场最佳！', pinyin: 'Quánchǎng zuìjiā!', en: 'Studio MVP!', positive: true },

  // encourage (10 positive — resp_23..resp_32)
  { id: 'resp_23', pool: 'encourage', text: '加油！', hanzi: '加油！', pinyin: 'Jiāyóu!', en: 'You got this!', positive: true },
  { id: 'resp_24', pool: 'encourage', text: '继续加油！', hanzi: '继续加油！', pinyin: 'Jìxù jiāyóu!', en: 'Keep it up!', positive: true },
  { id: 'resp_25', pool: 'encourage', text: '别停，继续！', hanzi: '别停，继续！', pinyin: 'Bié tíng, jìxù!', en: "Don't stop, keep going!", positive: true },
  { id: 'resp_26', pool: 'encourage', text: '我相信你！', hanzi: '我相信你！', pinyin: 'Wǒ xiāngxìn nǐ!', en: 'I believe in you!', positive: true },
  { id: 'resp_27', pool: 'encourage', text: '越来越好了！', hanzi: '越来越好了！', pinyin: 'Yuèláiyuè hǎo le!', en: 'Getting better and better!', positive: true },
  { id: 'resp_28', pool: 'encourage', text: '气势如虹！', hanzi: '气势如虹！', pinyin: 'Qìshì rúhóng!', en: 'Radiant fighting spirit!', positive: true },
  { id: 'resp_29', pool: 'encourage', text: '保持节奏！', hanzi: '保持节奏！', pinyin: 'Bǎochí jiézòu!', en: 'Keep the rhythm!', positive: true },
  { id: 'resp_30', pool: 'encourage', text: '集中注意力！', hanzi: '集中注意力！', pinyin: 'Jízhōng zhùyìlì!', en: 'Stay focused!', positive: true },
  { id: 'resp_31', pool: 'encourage', text: '好精神！', hanzi: '好精神！', pinyin: 'Hǎo jīngshén!', en: 'Great spirit!', positive: true },
  { id: 'resp_32', pool: 'encourage', text: '你是最棒的！', hanzi: '你是最棒的！', pinyin: 'Nǐ shì zuì bàng de!', en: "You're the best!", positive: true },

  // technique (10 positive — resp_33..resp_42)
  { id: 'resp_33', pool: 'technique', text: '这一脚真稳！', hanzi: '这一脚真稳！', pinyin: 'Zhè yī jiǎo zhēn wěn!', en: 'Super solid kick!', positive: true },
  { id: 'resp_34', pool: 'technique', text: '破盾漂亮！', hanzi: '破盾漂亮！', pinyin: 'Pòdùn piàoliang!', en: 'Awesome shield break!', positive: true },
  { id: 'resp_35', pool: 'technique', text: '马步很稳！', hanzi: '马步很稳！', pinyin: 'Mǎbù hěn wěn!', en: 'Rock-solid horse stance!', positive: true },
  { id: 'resp_36', pool: 'technique', text: '闪得漂亮！', hanzi: '闪得漂亮！', pinyin: 'Shǎn de piàoliang!', en: 'Slick dodge!', positive: true },
  { id: 'resp_37', pool: 'technique', text: '反击得好！', hanzi: '反击得好！', pinyin: 'Fǎnjī de hǎo!', en: 'Great counter-reflect!', positive: true },
  { id: 'resp_38', pool: 'technique', text: '防守真棒！', hanzi: '防守真棒！', pinyin: 'Fángshǒu zhēn bàng!', en: 'Great guard!', positive: true },
  { id: 'resp_39', pool: 'technique', text: '刀法如风！', hanzi: '刀法如风！', pinyin: 'Dāofǎ rú fēng!', en: 'Broadsword like the wind!', positive: true },
  { id: 'resp_40', pool: 'technique', text: '扇法优雅！', hanzi: '扇法优雅！', pinyin: 'Shànfǎ yōuyǎ!', en: 'Graceful fan technique!', positive: true },
  { id: 'resp_41', pool: 'technique', text: '出拳有力！', hanzi: '出拳有力！', pinyin: 'Chūquán yǒulì!', en: 'Powerful punch!', positive: true },
  { id: 'resp_42', pool: 'technique', text: '身手敏捷！', hanzi: '身手敏捷！', pinyin: 'Shēnshǒu mǐnjié!', en: 'Super agile!', positive: true },

  // coach_rally (8 warm coaching cues — resp_43..resp_50)
  { id: 'resp_43', pool: 'coach_rally', text: '没关系，再来！', hanzi: '没关系，再来！', pinyin: 'Méiguānxi, zài lái!', en: 'No worries, go again!', positive: false },
  { id: 'resp_44', pool: 'coach_rally', text: '小心左边！', hanzi: '小心左边！', pinyin: 'Xiǎoxīn zuǒbiān!', en: 'Watch the left!', positive: false },
  { id: 'resp_45', pool: 'coach_rally', text: '小心右边！', hanzi: '小心右边！', pinyin: 'Xiǎoxīn yòubiān!', en: 'Watch the right!', positive: false },
  { id: 'resp_46', pool: 'coach_rally', text: '双手举高！', hanzi: '双手举高！', pinyin: 'Shuāngshǒu jǔgāo!', en: 'Keep both hands up!', positive: false },
  { id: 'resp_47', pool: 'coach_rally', text: '注意护盾！', hanzi: '注意护盾！', pinyin: 'Zhùyì hùdùn!', en: 'Watch the shield — kick it!', positive: false },
  { id: 'resp_48', pool: 'coach_rally', text: '稳住呼吸！', hanzi: '稳住呼吸！', pinyin: 'Wěnzhù hūxī!', en: 'Steady your breathing!', positive: false },
  { id: 'resp_49', pool: 'coach_rally', text: '快蹲马步！', hanzi: '快蹲马步！', pinyin: 'Kuài dūn mǎbù!', en: 'Quick, horse stance squat!', positive: false },
  { id: 'resp_50', pool: 'coach_rally', text: '好样的，站稳了！', hanzi: '好样的，站稳了！', pinyin: 'Hǎoyàng de, zhànwěn le!', en: 'Nice recovery, stand strong!', positive: false },
];

const BY_POOL: Record<CoachResponsePool, CoachResponse[]> = {
  praise_hit: [],
  combo_hype: [],
  encourage: [],
  technique: [],
  coach_rally: [],
};
for (const r of COACH_RESPONSES) {
  BY_POOL[r.pool].push(r);
}

/**
 * Shuffled anti-repeat picker so every Mandarin line in a pool plays before
 * any clip repeats, with a configurable cooldown between spoken lines.
 */
export class CoachResponsePicker {
  private bags = new Map<CoachResponsePool, CoachResponse[]>();
  private lastIdByPool = new Map<CoachResponsePool, string>();
  private lastSpokenSec = -999;

  public reset(): void {
    this.bags.clear();
    this.lastIdByPool.clear();
    this.lastSpokenSec = -999;
  }

  public pick(
    pool: CoachResponsePool,
    nowSec: number,
    opts: { minGapSec?: number; force?: boolean; rng?: () => number } = {},
  ): CoachResponse | null {
    const minGap = opts.minGapSec ?? 2.1;
    if (!opts.force && nowSec - this.lastSpokenSec < minGap) {
      return null;
    }
    const items = BY_POOL[pool];
    if (!items || items.length === 0) return null;

    let bag = this.bags.get(pool);
    if (!bag || bag.length === 0) {
      const rng = opts.rng ?? Math.random;
      bag = [...items];
      // Fisher-Yates shuffle
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      // Avoid immediate duplicate across bag refill
      const prevId = this.lastIdByPool.get(pool);
      if (bag.length > 1 && prevId && bag[bag.length - 1].id === prevId) {
        const swapIdx = 0;
        [bag[swapIdx], bag[bag.length - 1]] = [bag[bag.length - 1], bag[swapIdx]];
      }
      this.bags.set(pool, bag);
    }

    const chosen = bag.pop()!;
    this.lastIdByPool.set(pool, chosen.id);
    this.lastSpokenSec = nowSec;
    return chosen;
  }
}
