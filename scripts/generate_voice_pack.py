"""Generate 100% native Mandarin neural voice clips for Master Song.

Uses `edge-tts` (`zh-CN-YunxiNeural`, energetic warm Mandarin male voice) across
ALL vocab words, numbers, student names, 17 phase coaching lines, and 50 lively
mostly-positive combat reactions (`resp_01`..`resp_50`) — 94 `.mp3` clips total!
"""

from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOICE_DIR = ROOT / "public" / "assets" / "voice"
MANIFEST_PATH = VOICE_DIR / "manifest.json"

ZH_VOICE = "zh-CN-YunxiNeural"

CLIPS: list[dict] = [
    # Core Level-1 Mandarin Vocabulary (12 words)
    {"id": "shifu", "text": "师父！", "voice": ZH_VOICE, "hanzi": "师父", "pinyin": "shīfu", "en": "Master / Coach"},
    {"id": "mingbai", "text": "明白！", "voice": ZH_VOICE, "hanzi": "明白", "pinyin": "míngbai", "en": "Understood!"},
    {"id": "mabu", "text": "马步！蹲低！", "voice": ZH_VOICE, "hanzi": "马步", "pinyin": "mǎbù", "en": "Horse Stance Squat!"},
    {"id": "quan", "text": "出拳！", "voice": ZH_VOICE, "hanzi": "拳", "pinyin": "quán", "en": "Punch!"},
    {"id": "ti", "text": "踢！", "voice": ZH_VOICE, "hanzi": "踢", "pinyin": "tī", "en": "Kick!"},
    {"id": "dang", "text": "挡！", "voice": ZH_VOICE, "hanzi": "挡", "pinyin": "dǎng", "en": "Block / Guard!"},
    {"id": "gun", "text": "棍！", "voice": ZH_VOICE, "hanzi": "棍", "pinyin": "gùn", "en": "Bo Staff!"},
    {"id": "shan", "text": "扇！", "voice": ZH_VOICE, "hanzi": "扇", "pinyin": "shàn", "en": "Battle Fan!"},
    {"id": "bishou", "text": "匕首！", "voice": ZH_VOICE, "hanzi": "匕首", "pinyin": "bǐshǒu", "en": "Twin Daggers!"},
    {"id": "dao", "text": "刀！", "voice": ZH_VOICE, "hanzi": "刀", "pinyin": "dāo", "en": "Broadsword!"},
    {"id": "jiayou", "text": "加油！加油！", "voice": ZH_VOICE, "hanzi": "加油", "pinyin": "jiāyóu", "en": "Go! Full Power!"},
    {"id": "xiexie", "text": "谢谢师父！", "voice": ZH_VOICE, "hanzi": "谢谢", "pinyin": "xièxie", "en": "Thank you!"},
    # Mirror station numbers 1..8
    {"id": "num_1", "text": "一", "voice": ZH_VOICE, "hanzi": "一", "pinyin": "yī", "en": "One"},
    {"id": "num_2", "text": "二", "voice": ZH_VOICE, "hanzi": "二", "pinyin": "èr", "en": "Two"},
    {"id": "num_3", "text": "三", "voice": ZH_VOICE, "hanzi": "三", "pinyin": "sān", "en": "Three"},
    {"id": "num_4", "text": "四", "voice": ZH_VOICE, "hanzi": "四", "pinyin": "sì", "en": "Four"},
    {"id": "num_5", "text": "五", "voice": ZH_VOICE, "hanzi": "五", "pinyin": "wǔ", "en": "Five"},
    {"id": "num_6", "text": "六", "voice": ZH_VOICE, "hanzi": "六", "pinyin": "liù", "en": "Six"},
    {"id": "num_7", "text": "七", "voice": ZH_VOICE, "hanzi": "七", "pinyin": "qī", "en": "Seven"},
    {"id": "num_8", "text": "八", "voice": ZH_VOICE, "hanzi": "八", "pinyin": "bā", "en": "Eight"},
    # Student names
    {"id": "name_hugo", "text": "雨果！准备好了吗？", "voice": ZH_VOICE, "hanzi": "雨果", "pinyin": "Yǔguǒ", "en": "Hugo! Ready?"},
    {"id": "name_alma", "text": "艾玛！准备好了吗？", "voice": ZH_VOICE, "hanzi": "艾玛", "pinyin": "Àimǎ", "en": "Alma! Ready?"},
    {"id": "name_valentine", "text": "瓦伦丁！准备好了吗？", "voice": ZH_VOICE, "hanzi": "瓦伦丁", "pinyin": "Wǎlúndīng", "en": "Valentine! Ready?"},
    # Master Song Level-1 Coaching Lines (100% Native Mandarin!)
    {"id": "coach_welcome", "text": "欢迎来到宋氏功夫！先敬礼，出拳踢腿打木板！", "voice": ZH_VOICE, "hanzi": "欢迎！先敬礼，打木板！", "pinyin": "Huānyíng! Shīfu!", "en": "Welcome! Break the practice boards!"},
    {"id": "coach_board_break", "text": "漂亮！明白！好功夫！", "voice": ZH_VOICE, "hanzi": "漂亮！明白！好功夫！", "pinyin": "Piàoliang! Míngbai!", "en": "Beautiful strike! Mingbai!"},
    {"id": "coach_breach", "text": "小心八号镜！镜门打开了，外星人来了！准备战斗！", "voice": ZH_VOICE, "hanzi": "小心八号镜！外星人来了！", "pinyin": "Xiǎoxīn bāhào jìng!", "en": "Watch Mirror 8 — aliens inbound!"},
    {"id": "coach_scout_intro", "text": "好样的！用拳和踢，打出气掌把飞怪打回去！", "voice": ZH_VOICE, "hanzi": "用拳和踢！打出气掌！", "pinyin": "Yòng quán hé tī!", "en": "Use punch (quán) and kick (tī)!"},
    {"id": "coach_staff_unlock", "text": "接住长棍！横扫外星人，把光球反弹回去！", "voice": ZH_VOICE, "hanzi": "接住棍！横扫反弹！", "pinyin": "Gùn! Bo Staff!", "en": "Bo Staff unlocked! Reflect orbs!"},
    {"id": "coach_fan_unlock", "text": "打开功夫扇！扇出风刃，击落飞怪！", "voice": ZH_VOICE, "hanzi": "打开功夫扇！风刃！", "pinyin": "Shàn! Battle Fan!", "en": "Battle Fan unlocked! Hit flying imps!"},
    {"id": "coach_dagger_unlock", "text": "重甲怪来了！先踢破护盾，再用匕首快攻！", "voice": ZH_VOICE, "hanzi": "踢破护盾！匕首快攻！", "pinyin": "Bǐshǒu! Twin Daggers!", "en": "Twin Daggers unlocked! Break shields with kick!"},
    {"id": "coach_mabu_dodge", "text": "注意高空激光！蹲马步！蹲低蓄气！", "voice": ZH_VOICE, "hanzi": "蹲马步！蹲低蓄气！", "pinyin": "Mǎbù! Squat low!", "en": "Horse Stance squat! Charge Qi!"},
    {"id": "coach_broadsword_unlock", "text": "接刀！大刀出鞘！劈开护盾，加油！", "voice": ZH_VOICE, "hanzi": "接刀！大刀出鞘！加油！", "pinyin": "Dāo! Jiāyóu!", "en": "Broadsword unlocked! Smash shields!"},
    {"id": "coach_qi_ready", "text": "气满了！快放神龙气波！", "voice": ZH_VOICE, "hanzi": "气满了！放神龙气波！", "pinyin": "Qì mǎn le!", "en": "Full Qi! Dragon Wave ready!"},
    {"id": "coach_victory", "text": "太棒了！镜门封印成功！谢谢你，小冠军！", "voice": ZH_VOICE, "hanzi": "太棒了！谢谢小冠军！", "pinyin": "Tài bàng le! Xièxie!", "en": "Mirror sealed! Great workout!"},
    {"id": "coach_praise_1", "text": "太棒了！动作真标准！", "voice": ZH_VOICE, "hanzi": "太棒了！动作真标准！", "pinyin": "Tài bàng le!", "en": "Awesome form!"},
    {"id": "coach_praise_2", "text": "加油！保持架势！", "voice": ZH_VOICE, "hanzi": "加油！保持架势！", "pinyin": "Jiāyóu!", "en": "Keep it up! Hold your guard!"},
    # Level 2 — Wind of the Mirror (Kung Fu Fan 扇 shàn!)
    {"id": "feng", "text": "风！", "voice": ZH_VOICE, "hanzi": "风", "pinyin": "fēng", "en": "Wind!"},
    {"id": "kai", "text": "开扇！", "voice": ZH_VOICE, "hanzi": "开", "pinyin": "kāi", "en": "Open!"},
    {"id": "kuai", "text": "快！", "voice": ZH_VOICE, "hanzi": "快", "pinyin": "kuài", "en": "Fast!"},
    {"id": "zhuan", "text": "转！", "voice": ZH_VOICE, "hanzi": "转", "pinyin": "zhuǎn", "en": "Spin / Turn!"},
    {"id": "coach_l2_welcome", "text": "欢迎来到第二关！接住功夫扇！开扇打出风刃！", "voice": ZH_VOICE, "hanzi": "第二关！接住功夫扇！", "pinyin": "Shàn! Kung Fu Fan!", "en": "Level 2! Catch your Kung Fu Fan (shàn)!"},
    {"id": "coach_l2_swarm", "text": "飞怪风暴来了！快开扇，横扫全场！", "voice": ZH_VOICE, "hanzi": "飞怪风暴！开扇横扫！", "pinyin": "Kāi shàn! Fēng!", "en": "Sky swarm! Snap your Fan wind waves!"},
    {"id": "coach_l2_boss", "text": "风魔首领来了！用扇子反弹光球，蹲马步，快反击！", "voice": ZH_VOICE, "hanzi": "风魔首领来了！快反击！", "pinyin": "Fēngmó! Kuài!", "en": "Boss Feng-Mo! Deflect orbs & strike fast!"},
    {"id": "coach_l2_victory", "text": "扇法太棒了！镜门风暴平息了，真了不起！", "voice": ZH_VOICE, "hanzi": "扇法太棒了！风暴平息！", "pinyin": "Tài bàng le! Shàn!", "en": "Incredible Fan mastery! Mirror calm!"},
    # 50 Dynamic Mostly-Positive Mandarin Master Song Responses (resp_01..resp_50)
    # praise_hit (12 positive)
    {"id": "resp_01", "text": "明白！", "voice": ZH_VOICE, "hanzi": "明白！", "pinyin": "Míngbai!", "en": "Got it! / Understood!"},
    {"id": "resp_02", "text": "太棒了！", "voice": ZH_VOICE, "hanzi": "太棒了！", "pinyin": "Tài bàng le!", "en": "Awesome!"},
    {"id": "resp_03", "text": "好功夫！", "voice": ZH_VOICE, "hanzi": "好功夫！", "pinyin": "Hǎo gōngfu!", "en": "Great Kung Fu!"},
    {"id": "resp_04", "text": "漂亮！", "voice": ZH_VOICE, "hanzi": "漂亮！", "pinyin": "Piàoliang!", "en": "Beautiful strike!"},
    {"id": "resp_05", "text": "厉害！", "voice": ZH_VOICE, "hanzi": "厉害！", "pinyin": "Lìhai!", "en": "Impressive!"},
    {"id": "resp_06", "text": "打得好！", "voice": ZH_VOICE, "hanzi": "打得好！", "pinyin": "Dǎ de hǎo!", "en": "Great hit!"},
    {"id": "resp_07", "text": "真厉害！", "voice": ZH_VOICE, "hanzi": "真厉害！", "pinyin": "Zhēn lìhai!", "en": "Really awesome!"},
    {"id": "resp_08", "text": "好样的！", "voice": ZH_VOICE, "hanzi": "好样的！", "pinyin": "Hǎoyàng de!", "en": "Way to go!"},
    {"id": "resp_09", "text": "干得好！", "voice": ZH_VOICE, "hanzi": "干得好！", "pinyin": "Gàn de hǎo!", "en": "Well done!"},
    {"id": "resp_10", "text": "太厉害了！", "voice": ZH_VOICE, "hanzi": "太厉害了！", "pinyin": "Tài lìhai le!", "en": "So strong!"},
    {"id": "resp_11", "text": "好极了！", "voice": ZH_VOICE, "hanzi": "好极了！", "pinyin": "Hǎo jíle!", "en": "Fantastic!"},
    {"id": "resp_12", "text": "完美！", "voice": ZH_VOICE, "hanzi": "完美！", "pinyin": "Wánměi!", "en": "Perfect!"},
    # combo_hype (10 positive)
    {"id": "resp_13", "text": "连击太帅了！", "voice": ZH_VOICE, "hanzi": "连击太帅了！", "pinyin": "Liánjī tài shuài le!", "en": "Sick combo!"},
    {"id": "resp_14", "text": "不可阻挡！", "voice": ZH_VOICE, "hanzi": "不可阻挡！", "pinyin": "Bùkě zǔdǎng!", "en": "Unstoppable!"},
    {"id": "resp_15", "text": "功夫大师！", "voice": ZH_VOICE, "hanzi": "功夫大师！", "pinyin": "Gōngfu dàshī!", "en": "Kung Fu Master!"},
    {"id": "resp_16", "text": "真帅！", "voice": ZH_VOICE, "hanzi": "真帅！", "pinyin": "Zhēn shuài!", "en": "So cool!"},
    {"id": "resp_17", "text": "太强了！", "voice": ZH_VOICE, "hanzi": "太强了！", "pinyin": "Tài qiáng le!", "en": "So powerful!"},
    {"id": "resp_18", "text": "势不可挡！", "voice": ZH_VOICE, "hanzi": "势不可挡！", "pinyin": "Shì bùkě dǎng!", "en": "Unstoppable momentum!"},
    {"id": "resp_19", "text": "神勇！", "voice": ZH_VOICE, "hanzi": "神勇！", "pinyin": "Shényǒng!", "en": "Heroic!"},
    {"id": "resp_20", "text": "绝招！", "voice": ZH_VOICE, "hanzi": "绝招！", "pinyin": "Juézhāo!", "en": "Signature move!"},
    {"id": "resp_21", "text": "出神入化！", "voice": ZH_VOICE, "hanzi": "出神入化！", "pinyin": "Chūshén rùhuà!", "en": "Masterful technique!"},
    {"id": "resp_22", "text": "全场最佳！", "voice": ZH_VOICE, "hanzi": "全场最佳！", "pinyin": "Quánchǎng zuìjiā!", "en": "Studio MVP!"},
    # encourage (10 positive)
    {"id": "resp_23", "text": "加油！", "voice": ZH_VOICE, "hanzi": "加油！", "pinyin": "Jiāyóu!", "en": "You got this!"},
    {"id": "resp_24", "text": "继续加油！", "voice": ZH_VOICE, "hanzi": "继续加油！", "pinyin": "Jìxù jiāyóu!", "en": "Keep it up!"},
    {"id": "resp_25", "text": "别停，继续！", "voice": ZH_VOICE, "hanzi": "别停，继续！", "pinyin": "Bié tíng, jìxù!", "en": "Don't stop, keep going!"},
    {"id": "resp_26", "text": "我相信你！", "voice": ZH_VOICE, "hanzi": "我相信你！", "pinyin": "Wǒ xiāngxìn nǐ!", "en": "I believe in you!"},
    {"id": "resp_27", "text": "越来越好了！", "voice": ZH_VOICE, "hanzi": "越来越好了！", "pinyin": "Yuèláiyuè hǎo le!", "en": "Getting better and better!"},
    {"id": "resp_28", "text": "气势如虹！", "voice": ZH_VOICE, "hanzi": "气势如虹！", "pinyin": "Qìshì rúhóng!", "en": "Radiant fighting spirit!"},
    {"id": "resp_29", "text": "保持节奏！", "voice": ZH_VOICE, "hanzi": "保持节奏！", "pinyin": "Bǎochí jiézòu!", "en": "Keep the rhythm!"},
    {"id": "resp_30", "text": "集中注意力！", "voice": ZH_VOICE, "hanzi": "集中注意力！", "pinyin": "Jízhōng zhùyìlì!", "en": "Stay focused!"},
    {"id": "resp_31", "text": "好精神！", "voice": ZH_VOICE, "hanzi": "好精神！", "pinyin": "Hǎo jīngshén!", "en": "Great spirit!"},
    {"id": "resp_32", "text": "你是最棒的！", "voice": ZH_VOICE, "hanzi": "你是最棒的！", "pinyin": "Nǐ shì zuì bàng de!", "en": "You're the best!"},
    # technique (10 positive)
    {"id": "resp_33", "text": "这一脚真稳！", "voice": ZH_VOICE, "hanzi": "这一脚真稳！", "pinyin": "Zhè yī jiǎo zhēn wěn!", "en": "Super solid kick!"},
    {"id": "resp_34", "text": "破盾漂亮！", "voice": ZH_VOICE, "hanzi": "破盾漂亮！", "pinyin": "Pòdùn piàoliang!", "en": "Awesome shield break!"},
    {"id": "resp_35", "text": "马步很稳！", "voice": ZH_VOICE, "hanzi": "马步很稳！", "pinyin": "Mǎbù hěn wěn!", "en": "Rock-solid horse stance!"},
    {"id": "resp_36", "text": "闪得漂亮！", "voice": ZH_VOICE, "hanzi": "闪得漂亮！", "pinyin": "Shǎn de piàoliang!", "en": "Slick dodge!"},
    {"id": "resp_37", "text": "反击得好！", "voice": ZH_VOICE, "hanzi": "反击得好！", "pinyin": "Fǎnjī de hǎo!", "en": "Great counter-reflect!"},
    {"id": "resp_38", "text": "防守真棒！", "voice": ZH_VOICE, "hanzi": "防守真棒！", "pinyin": "Fángshǒu zhēn bàng!", "en": "Great guard!"},
    {"id": "resp_39", "text": "刀法如风！", "voice": ZH_VOICE, "hanzi": "刀法如风！", "pinyin": "Dāofǎ rú fēng!", "en": "Broadsword like the wind!"},
    {"id": "resp_40", "text": "扇法优雅！", "voice": ZH_VOICE, "hanzi": "扇法优雅！", "pinyin": "Shànfǎ yōuyǎ!", "en": "Graceful fan technique!"},
    {"id": "resp_41", "text": "出拳有力！", "voice": ZH_VOICE, "hanzi": "出拳有力！", "pinyin": "Chūquán yǒulì!", "en": "Powerful punch!"},
    {"id": "resp_42", "text": "身手敏捷！", "voice": ZH_VOICE, "hanzi": "身手敏捷！", "pinyin": "Shēnshǒu mǐnjié!", "en": "Super agile!"},
    # coach_rally (8 warm coaching cues)
    {"id": "resp_43", "text": "没关系，再来！", "voice": ZH_VOICE, "hanzi": "没关系，再来！", "pinyin": "Méiguānxi, zài lái!", "en": "No worries, go again!"},
    {"id": "resp_44", "text": "小心左边！", "voice": ZH_VOICE, "hanzi": "小心左边！", "pinyin": "Xiǎoxīn zuǒbiān!", "en": "Watch the left!"},
    {"id": "resp_45", "text": "小心右边！", "voice": ZH_VOICE, "hanzi": "小心右边！", "pinyin": "Xiǎoxīn yòubiān!", "en": "Watch the right!"},
    {"id": "resp_46", "text": "双手举高！", "voice": ZH_VOICE, "hanzi": "双手举高！", "pinyin": "Shuāngshǒu jǔgāo!", "en": "Keep both hands up!"},
    {"id": "resp_47", "text": "注意护盾！", "voice": ZH_VOICE, "hanzi": "注意护盾！", "pinyin": "Zhùyì hùdùn!", "en": "Watch the shield — kick it!"},
    {"id": "resp_48", "text": "稳住呼吸！", "voice": ZH_VOICE, "hanzi": "稳住呼吸！", "pinyin": "Wěnzhù hūxī!", "en": "Steady your breathing!"},
    {"id": "resp_49", "text": "快蹲马步！", "voice": ZH_VOICE, "hanzi": "快蹲马步！", "pinyin": "Kuài dūn mǎbù!", "en": "Quick, horse stance squat!"},
    {"id": "resp_50", "text": "好样的，站稳了！", "voice": ZH_VOICE, "hanzi": "好样的，站稳了！", "pinyin": "Hǎoyàng de, zhànwěn le!", "en": "Nice recovery, stand strong!"},
]


async def synth_clip(sem: asyncio.Semaphore, clip: dict, force: bool) -> dict:
    import edge_tts  # type: ignore

    cid = clip["id"]
    out_path = VOICE_DIR / f"{cid}.mp3"
    should_gen = force or (not out_path.exists()) or out_path.stat().st_size < 1024
    if should_gen:
        async with sem:
            last_err: Exception | None = None
            for attempt in range(1, 4):
                try:
                    comm = edge_tts.Communicate(clip["text"], clip["voice"], rate="+6%")
                    await comm.save(str(out_path))
                    if out_path.exists() and out_path.stat().st_size >= 1024:
                        last_err = None
                        break
                    raise RuntimeError(f"Generated empty/tiny file ({out_path.stat().st_size if out_path.exists() else 0} B)")
                except Exception as exc:
                    last_err = exc
                    print(f"[RETRY {attempt}/3] {cid}: {exc}")
                    await asyncio.sleep(0.8 * attempt)
            if last_err is not None:
                raise RuntimeError(f"Failed to synthesize {cid} after 3 attempts: {last_err}")

    return {
        "id": cid,
        "file": f"assets/voice/{out_path.name}",
        "hanzi": clip["hanzi"],
        "pinyin": clip["pinyin"],
        "en": clip["en"],
    }


async def generate_all(force_all: bool, force_prefixes: tuple[str, ...]) -> None:
    VOICE_DIR.mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(4)
    tasks = []
    for clip in CLIPS:
        cid = clip["id"]
        force = force_all or (bool(force_prefixes) and cid.startswith(force_prefixes))
        tasks.append(synth_clip(sem, clip, force))

    results = await asyncio.gather(*tasks)
    entries = {r["id"]: r for r in results}
    for idx, r in enumerate(results):
        p = ROOT / "public" / r["file"]
        print(f"  [{idx + 1:2d}/{len(results)}] {r['id']} -> {p.name} ({p.stat().st_size} B)")

    # Remove any stale .wav files if present
    for wav in VOICE_DIR.glob("*.wav"):
        wav.unlink()
        print(f"  [CLEAN] removed stale {wav.name}")

    MANIFEST_PATH.write_text(
        json.dumps({"engine": "edge-tts", "voice": ZH_VOICE, "clips": entries}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"Wrote voice manifest ({len(entries)} clips, voice={ZH_VOICE}) -> {MANIFEST_PATH}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Regenerate all clips")
    parser.add_argument(
        "--force-prefixes",
        default="",
        help="Comma-separated ID prefixes to regenerate (e.g. coach_,resp_)",
    )
    args = parser.parse_args()
    prefixes = tuple(p.strip() for p in args.force_prefixes.split(",") if p.strip())
    asyncio.run(generate_all(args.force, prefixes))


if __name__ == "__main__":
    main()
