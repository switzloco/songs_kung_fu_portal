"""Build `public/assets/concepts/manifest.json` + contact sheet from generated PNGs."""

from __future__ import annotations

import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
CONCEPTS_DIR = ROOT / "public" / "assets" / "concepts"
MANIFEST_PATH = CONCEPTS_DIR / "manifest.json"
SHEET_PATH = CONCEPTS_DIR / "CONCEPT_GALLERY_SHEET.jpg"

LABELS: dict[str, tuple[str, str, str, str]] = {
    "master_song_coach": ("heroes", "Master Song", "师父", "shīfu"),
    "hero_hugo_sash": ("heroes", "Hugo (Blue Sash)", "雨果", "Yǔguǒ"),
    "hero_alma_fan_stance": ("heroes", "Alma (Crimson Sash)", "艾玛", "Àimǎ"),
    "hero_valentine_staff_stance": ("heroes", "Valentine (Emerald Sash)", "瓦伦丁", "Wǎlúndīng"),
    "companion_hugo_student": ("heroes", "Hugo Companion Rig", "弟子", "dìzǐ"),
    "hero_lion_armor_hugo": ("heroes", "Hugo — Lion Armor", "狮甲", "shījiǎ"),
    "hero_jade_robe_alma": ("heroes", "Alma — Jade Robe", "玉袍", "yùpáo"),
    "hero_crimson_armor_valentine": ("heroes", "Valentine — Crimson Armor", "赤甲", "chìjiǎ"),
    "key_art_portal_dojo": ("studio", "Key Art — Portal Dojo", "镜门", "jìngmén"),
    "weapon_bostaff": ("weapons", "Bo Staff", "棍", "gùn"),
    "weapon_dragon_bostaff": ("weapons", "Dragon Bo Staff", "龙棍", "lónggùn"),
    "weapon_jian": ("weapons", "Straight Sword (Jian)", "剑", "jiàn"),
    "weapon_broadsword_dao": ("weapons", "Oxtail Broadsword", "刀", "dāo"),
    "weapon_flame_dao": ("weapons", "Flame Dragon Dao", "烈焰刀", "lièyàndāo"),
    "weapon_kungfu_fan_open": ("weapons", "Battle Fan (Open)", "扇", "shàn"),
    "weapon_kungfu_fan_folded": ("weapons", "Battle Fan (Folded)", "折扇", "zhéshàn"),
    "weapon_jade_wind_fan": ("weapons", "Jade Wind Fan", "风玉扇", "fēngyùshàn"),
    "weapon_twin_daggers": ("weapons", "Twin Daggers", "匕首", "bǐshǒu"),
    "weapon_starlight_daggers": ("weapons", "Starlight Daggers", "星匕首", "xīngbǐshǒu"),
    "weapon_training_foam_sword": ("weapons", "Foam Training Sword", "练功剑", "liàngōngjiàn"),
    "weapon_golden_nunchaku": ("weapons", "Golden Nunchaku", "双节棍", "shuāngjiégùn"),
    "alien_foe": ("aliens", "Emerald Saucer Scout", "外星人", "wàixīngrén"),
    "alien_saucer_scout_cyan": ("aliens", "Cyan Saucer Scout", "碟兵", "diébīng"),
    "alien_bruiser": ("aliens", "Violet Dojo Bruiser", "紫拳霸", "zǐquánbà"),
    "alien_boss": ("aliens", "Commander Xing-Ba", "星霸首领", "Xīngbà shǒulǐng"),
    "alien_emperor_overlord": ("aliens", "Emperor Overlord", "星帝", "xīngdì"),
    "alien_hover_imp": ("aliens", "Nebula Hover-Imp", "小飞怪", "xiǎofēiguài"),
    "alien_plasma_orb_drone": ("aliens", "Plasma Orb Drone", "光球机", "guāngqiújī"),
    "alien_shield_crab": ("aliens", "Hex-Shield Crab", "盾蟹怪", "dùnxièguài"),
    "alien_mirror_mimic": ("aliens", "Mirror Mimic", "镜魔", "jìngmó"),
    "alien_cyber_mantis": ("aliens", "Cyber Mantis", "螳螂怪", "tánglángguài"),
    "alien_gravity_drummer": ("aliens", "Gravity Drummer", "鼓手怪", "gǔshǒuguài"),
    "alien_nebula_ninja": ("aliens", "Nebula Ninja", "星忍", "xīngrěn"),
    "alien_jade_golem": ("aliens", "Jade Golem", "玉石人", "yùshírén"),
    "alien_laser_archer": ("aliens", "Laser Archer", "光箭手", "guāngjiànshǒu"),
    "alien_vortex_serpent": ("aliens", "Vortex Serpent", "旋涡龙", "xuánwōlóng"),
    "foe_terracotta_warrior": ("aliens", "Terracotta Warrior", "兵马俑", "bīngmǎyǒng"),
    "foe_possessed_bag": ("aliens", "Possessed Heavy Bag", "魔沙袋", "móshādài"),
    "foe_ink_shadow_monk": ("aliens", "Ink Shadow Monk", "墨僧", "mòsēng"),
    "foe_bronze_automaton": ("aliens", "Bronze Automaton", "铜人", "tóngrén"),
    "foe_lion_dance_spirit": ("aliens", "Lion Dance Spirit", "舞狮灵", "wǔshīlíng"),
    "wooden_dummy": ("studio", "Wing Chun Dummy", "木人桩", "mùrénzhuāng"),
    "prop_wavemaster": ("studio", "Wavemaster Bag", "沙袋", "shādài"),
    "prop_wushu_trophy": ("studio", "Wushu Trophy", "奖杯", "jiǎngbēi"),
    "prop_mirror_portal_frame": ("studio", "Mirror Portal Frame", "镜门框", "jìngménkuàng"),
    "prop_tea_dumpling_cart": ("studio", "Tea & Bao Cart", "茶点车", "chádiǎnchē"),
    "prop_weapons_rack_4tier": ("studio", "4-Tier Weapons Rack", "兵器架", "bīngqìjià"),
    "prop_blue_crash_mats_stack": ("studio", "Blue Crash Mats", "护垫", "hùdiàn"),
    "prop_pine_breaking_boards": ("studio", "Pine Breaking Boards", "木板", "mùbǎn"),
    "prop_numbered_mirror_wall": ("studio", "Mirror Wall #8", "八号镜", "bāhàojìng"),
    "prop_puzzle_mats_blue_red": ("studio", "Blue/Red Puzzle Mats", "地垫", "dìdiàn"),
    "prop_framed_wushu_certificates": ("studio", "Wushu Certificates", "证书", "zhèngshū"),
    "prop_studio_brass_gong": ("studio", "Studio Brass Gong", "铜锣", "tóngluó"),
    "prop_crimson_lion_drum": ("studio", "Crimson Lion Drum", "战鼓", "zhàngǔ"),
    "pickup_red_envelope": ("studio", "Red Envelope Pickup", "红包", "hóngbāo"),
    "pickup_jade_tea_cup": ("studio", "Jade Tea Pickup", "茶", "chá"),
    "pickup_mandarin_qi_scroll": ("studio", "Mandarin Qi Scroll", "气卷轴", "qìjuànzhóu"),
}


def infer_meta(stem: str) -> tuple[str, str, str, str]:
    if stem in LABELS:
        return LABELS[stem]
    title = stem.replace("_", " ").title()
    if stem.startswith(("weapon_", "wpn_")):
        return ("weapons", title, "兵器", "bīngqì")
    if stem.startswith(("alien_", "foe_")):
        return ("aliens", title, "对手", "duìshǒu")
    if stem.startswith(("hero_", "master_", "companion_")):
        return ("heroes", title, "弟子", "dìzǐ")
    return ("studio", title, "武馆", "wǔguǎn")


PROCEDURAL_3D_IDS = {
    "weapon_kungfu_fan_open",
    "weapon_kungfu_fan_folded",
    "weapon_jade_wind_fan",
    "weapon_twin_daggers",
    "weapon_starlight_daggers",
    "weapon_dragon_bostaff",
    "weapon_training_foam_sword",
    "weapon_golden_nunchaku",
    "prop_numbered_mirror_wall",
    "prop_puzzle_mats_blue_red",
    "prop_framed_wushu_certificates",
    "prop_studio_brass_gong",
    "prop_crimson_lion_drum",
    "pickup_jade_tea_cup",
    "pickup_mandarin_qi_scroll",
    "prop_wooden_breaking_board_split",
    "alien_shield_crab",
    "alien_mirror_mimic",
    "alien_cyber_mantis",
    "alien_gravity_drummer",
    "alien_nebula_ninja",
    "alien_jade_golem",
    "alien_laser_archer",
    "alien_vortex_serpent",
    "alien_emperor_overlord",
    "hero_jade_robe_alma",
    "hero_crimson_armor_valentine",
}


def main() -> None:
    pngs = sorted(p for p in CONCEPTS_DIR.glob("*.png") if p.is_file())
    # Skip any accidental raw photo cutouts named master_song.png
    pngs = [p for p in pngs if p.stem != "master_song"]

    items = []
    source_counts: dict[str, int] = {}
    for p in pngs:
        cat, title, zh, py = infer_meta(p.stem)
        size_kb = round(p.stat().st_size / 1024, 1)
        source = "procedural_3d_render" if p.stem in PROCEDURAL_3D_IDS else "ai_concept"
        source_counts[source] = source_counts.get(source, 0) + 1
        items.append(
            {
                "id": p.stem,
                "title": title,
                "category": cat,
                "source": source,
                "hanzi": zh,
                "pinyin": py,
                "file": f"assets/concepts/{p.name}",
                "size_kb": size_kb,
            }
        )

    counts: dict[str, int] = {}
    for it in items:
        counts[it["category"]] = counts.get(it["category"], 0) + 1

    manifest = {
        "project": "Song's Kung Fu Portal",
        "total": len(items),
        "categories": counts,
        "sources": source_counts,
        "items": items,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")

    if pngs:
        cols = 8
        rows = math.ceil(len(pngs) / cols)
        tile = 160
        sheet = Image.new("RGB", (cols * tile, rows * (tile + 20)), (20, 26, 38))
        draw = ImageDraw.Draw(sheet)
        for idx, p in enumerate(pngs):
            r, c = divmod(idx, cols)
            try:
                im = Image.open(p).convert("RGBA")
                im.thumbnail((tile - 8, tile - 8), Image.LANCZOS)
                bg = Image.new("RGBA", (tile - 8, tile - 8), (242, 245, 250, 255))
                ox = (tile - 8 - im.width) // 2
                oy = (tile - 8 - im.height) // 2
                bg.alpha_composite(im, (ox, oy))
                sheet.paste(bg.convert("RGB"), (c * tile + 4, r * (tile + 20) + 18))
            except Exception as exc:
                draw.rectangle([c * tile + 4, r * (tile + 20) + 18, c * tile + tile - 4, r * (tile + 20) + tile + 10], fill=(90, 30, 30))
                print(f"WARN {p.name}: {exc}")
            draw.text((c * tile + 6, r * (tile + 20) + 3), p.stem[:20], fill=(255, 224, 96))
        sheet.save(SHEET_PATH, quality=88)

    print(f"Indexed {len(items)} concepts in {MANIFEST_PATH}")
    print("Category breakdown:", counts)


if __name__ == "__main__":
    main()
