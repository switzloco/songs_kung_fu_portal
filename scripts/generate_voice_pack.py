"""Generate native Mandarin neural voice clips + Master Song coaching lines.

Uses `edge-tts` (`zh-CN-YunxiNeural` for energetic Mandarin coach voice, and
`en-US-AndrewMultilingualNeural` for crisp bilingual lines) so audio works on
Linux Chrome, desktop browsers, and Meta Quest Browser without depending on
OS speechSynthesis voices!
"""

from __future__ import annotations

import asyncio
import json
import math
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOICE_DIR = ROOT / "public" / "assets" / "voice"
MANIFEST_PATH = VOICE_DIR / "manifest.json"

ZH_VOICE = "zh-CN-YunxiNeural"
EN_VOICE = "en-US-AndrewMultilingualNeural"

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
    # Master Song Level-1 Coaching Lines
    {"id": "coach_welcome", "text": "Welcome to Song's Kung Fu Studio! Say shifu, bow, and break the practice boards!", "voice": EN_VOICE, "hanzi": "欢迎！先敬礼，打木板！", "pinyin": "Huānyíng! Shīfu!", "en": "Welcome! Break the practice boards!"},
    {"id": "coach_board_break", "text": "Awesome strike! Ming bai! Great Kung Fu power!", "voice": EN_VOICE, "hanzi": "明白！太棒了！", "pinyin": "Míngbai! Tài bàng le!", "en": "Nice strike! Mingbai!"},
    {"id": "coach_breach", "text": "Whoa! Watch Mirror Eight! A portal is opening and aliens are coming through!", "voice": EN_VOICE, "hanzi": "小心八号镜！外星人来了！", "pinyin": "Xiǎoxīn bāhào jìng!", "en": "Watch Mirror 8 — aliens inbound!"},
    {"id": "coach_scout_intro", "text": "Use your fists, quan, and kick, ti, to send those saucer scouts straight back!", "voice": EN_VOICE, "hanzi": "用拳和踢！", "pinyin": "Yòng quán hé tī!", "en": "Use punch (quán) and kick (tī)!"},
    {"id": "coach_staff_unlock", "text": "Catch the bo staff! Gun! Sweep across lanes and bounce plasma orbs back!", "voice": EN_VOICE, "hanzi": "接住棍！横扫！", "pinyin": "Gùn! Bo Staff!", "en": "Bo Staff unlocked! Reflect orbs!"},
    {"id": "coach_fan_unlock", "text": "Snap open the battle fan! Shan! Send wind waves after those flying imps!", "voice": EN_VOICE, "hanzi": "打开扇子！风刃！", "pinyin": "Shàn! Battle Fan!", "en": "Battle Fan unlocked! Hit flying imps!"},
    {"id": "coach_dagger_unlock", "text": "Bruisers incoming! Kick to crack their shields, then use twin daggers, bi shou!", "voice": EN_VOICE, "hanzi": "破盾用踢！匕首快攻！", "pinyin": "Bǐshǒu! Twin Daggers!", "en": "Twin Daggers unlocked! Break shields with kick!"},
    {"id": "coach_mabu_dodge", "text": "High beam! Drop into horse stance! Ma bu! Squat low and charge your Qi!", "voice": EN_VOICE, "hanzi": "蹲马步！蓄气！", "pinyin": "Mǎbù! Squat low!", "en": "Horse Stance squat! Charge Qi!"},
    {"id": "coach_broadsword_unlock", "text": "Commander Xing-Ba is here! Catch the oxtail broadsword! Dao! Jia you!", "voice": EN_VOICE, "hanzi": "接刀！加油！打败首领！", "pinyin": "Dāo! Jiāyóu!", "en": "Broadsword unlocked! Beat Xing-Ba!"},
    {"id": "coach_qi_ready", "text": "Your Qi is full! Press Q or E for the Golden Dragon Wave!", "voice": EN_VOICE, "hanzi": "气满了！放神龙波！", "pinyin": "Qì mǎn le!", "en": "Full Qi! Dragon Wave ready!"},
    {"id": "coach_victory", "text": "We sealed the mirror! Great workout and awesome Mandarin! Xie xie, champion!", "voice": EN_VOICE, "hanzi": "太棒了！谢谢冠军！", "pinyin": "Tài bàng le! Xièxie!", "en": "Mirror sealed! Great workout!"},
    {"id": "coach_praise_1", "text": "Tai bang le! Awesome form!", "voice": EN_VOICE, "hanzi": "太棒了！", "pinyin": "Tài bàng le!", "en": "Awesome!"},
    {"id": "coach_praise_2", "text": "Jia you! Keep those hands up!", "voice": EN_VOICE, "hanzi": "加油！", "pinyin": "Jiāyóu!", "en": "Keep going!"},
    # Level 2 — Wind of the Mirror (Kung Fu Fan 扇 shàn!)
    {"id": "feng", "text": "风！", "voice": ZH_VOICE, "hanzi": "风", "pinyin": "fēng", "en": "Wind!"},
    {"id": "kai", "text": "开扇！", "voice": ZH_VOICE, "hanzi": "开", "pinyin": "kāi", "en": "Open!"},
    {"id": "kuai", "text": "快！", "voice": ZH_VOICE, "hanzi": "快", "pinyin": "kuài", "en": "Fast!"},
    {"id": "zhuan", "text": "转！", "voice": ZH_VOICE, "hanzi": "转", "pinyin": "zhuǎn", "en": "Spin / Turn!"},
    {"id": "coach_l2_welcome", "text": "Welcome to Level Two! Catch your Kung Fu Fan, shan! Press two and snap open wind waves!", "voice": EN_VOICE, "hanzi": "第二关！接住功夫扇！", "pinyin": "Shàn! Kung Fu Fan!", "en": "Level 2! Catch your Kung Fu Fan (shàn)!"},
    {"id": "coach_l2_swarm", "text": "Sky swarm incoming! Open your fan, kai shan, and blast wind waves across the studio!", "voice": EN_VOICE, "hanzi": "飞怪风暴！开扇吹风！", "pinyin": "Kāi shàn! Fēng!", "en": "Sky swarm! Snap your Fan wind waves!"},
    {"id": "coach_l2_boss", "text": "Gale Commander Feng-Mo is here! Deflect orbs with your fan, squat ma bu, and strike fast, kuai!", "voice": EN_VOICE, "hanzi": "风魔首领来了！快反击！", "pinyin": "Fēngmó! Kuài!", "en": "Boss Feng-Mo! Deflect orbs & strike fast!"},
    {"id": "coach_l2_victory", "text": "Incredible Fan mastery! Feng, shan, tai bang le! You calmed the mirror storm!", "voice": EN_VOICE, "hanzi": "扇法太棒了！风暴平息！", "pinyin": "Tài bàng le! Shàn!", "en": "Incredible Fan mastery! Mirror calm!"},
]


def write_fallback_wav(path: Path, freq: float = 520.0, duration: float = 0.35) -> None:
    sample_rate = 22050
    n = int(sample_rate * duration)
    with wave.open(str(path), "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(n):
            t = i / sample_rate
            env = min(1.0, i / 400.0) * math.exp(-t * 4.5)
            s = int(12000 * env * math.sin(2 * math.pi * freq * t))
            frames += struct.pack("<h", s)
        wf.writeframes(bytes(frames))


async def generate_all() -> None:
    VOICE_DIR.mkdir(parents=True, exist_ok=True)
    use_edge = False
    try:
        import edge_tts  # type: ignore
        use_edge = True
    except ImportError:
        edge_tts = None  # type: ignore

    entries: dict[str, dict] = {}
    for idx, clip in enumerate(CLIPS):
        cid = clip["id"]
        ext = "mp3" if use_edge else "wav"
        out_path = VOICE_DIR / f"{cid}.{ext}"
        if not out_path.exists() or out_path.stat().st_size == 0:
            if use_edge:
                try:
                    comm = edge_tts.Communicate(clip["text"], clip["voice"], rate="+6%")
                    await comm.save(str(out_path))
                except Exception as exc:
                    print(f"[WARN] edge-tts failed for {cid}: {exc}; using wav fallback")
                    ext = "wav"
                    out_path = VOICE_DIR / f"{cid}.wav"
                    write_fallback_wav(out_path, freq=420 + (idx % 6) * 55)
            else:
                write_fallback_wav(out_path, freq=420 + (idx % 6) * 55)
        entries[cid] = {
            "id": cid,
            "file": f"assets/voice/{out_path.name}",
            "hanzi": clip["hanzi"],
            "pinyin": clip["pinyin"],
            "en": clip["en"],
        }
        print(f"  [{idx + 1:2d}/{len(CLIPS)}] {cid} -> {out_path.name} ({out_path.stat().st_size} B)")

    MANIFEST_PATH.write_text(
        json.dumps({"engine": "edge-tts" if use_edge else "fallback-wav", "clips": entries}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"Wrote voice manifest ({len(entries)} clips) -> {MANIFEST_PATH}")


if __name__ == "__main__":
    asyncio.run(generate_all())
