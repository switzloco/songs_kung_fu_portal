"""Generate the 640-asset 3D modeling catalog for Song's Kung Fu Portal.

Produces `colab/songs_kungfu_catalog_1000.json` containing structured entries
compatible with Google Colab AI Ultra batch image generation (SDXL-Lightning /
Juggernaut-XL / Gemini Imagen), Microsoft TRELLIS (MIT), Tencent Hunyuan3D-2.1,
Three.js `.glb` runtime loading, and REDLINE-style Meta Quest Unity `.obj` export.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT_PATH = ROOT / "songs_kungfu_catalog_1000.json"


def _slug(s: str) -> str:
    return "".join(ch if ch.isalnum() or ch == "_" else "_" for ch in s.lower()).strip("_")


def build_catalog() -> dict:
    models: list[dict] = []
    seen: set[str] = set()

    def add(
        name: str,
        category: str,
        prompt: str,
        *,
        mode: str = "box",
        faces: int = 10000,
        tex: int = 1024,
        height_m: float = 1.6,
        mandarin_zh: str = "",
        mandarin_pinyin: str = "",
        mandarin_en: str = "",
        episode: int = 1,
        tier: str = "standard",
    ) -> None:
        key = _slug(name)
        if key in seen:
            return
        seen.add(key)
        models.append(
            {
                "name": key,
                "category": category,
                "mode": mode,
                "faces": faces,
                "tex": tex,
                "height_m": height_m,
                "yaw": 0,
                "episode": episode,
                "tier": tier,
                "mandarin": {
                    "hanzi": mandarin_zh,
                    "pinyin": mandarin_pinyin,
                    "en": mandarin_en,
                },
                "prompt": (
                    f"Photorealistic 8K studio photograph / Unreal Engine 5 PBR scan of {prompt}, "
                    "authentic real-world textures, natural metal/wood/fabric micro-detail, "
                    "3/4 front view, centered full object visible, pure solid flat white background, "
                    "no cast shadow, no floor, no cartoon, no anime, no Pixar, no illustration, no text, no watermark"
                ),
            }
        )

    # ------------------------------------------------------------------
    # 1. Studio Architecture & Training Equipment (80 assets)
    # ------------------------------------------------------------------
    studio_mats = [
        ("royal_blue", "royal-blue EVA foam"),
        ("crimson_red", "crimson-red EVA foam"),
        ("jade_green", "jade-green EVA foam"),
        ("obsidian_black", "charcoal-black EVA foam"),
        ("gold_trim", "gold-bordered tournament foam"),
        ("slate_grey", "slate-grey padded vinyl"),
        ("teal_portal", "cyan-trimmed portal-charged foam"),
        ("ivory_zen", "ivory-white meditation foam"),
    ]
    studio_props = [
        ("puzzle_mat_tile", "interlocking jigsaw square martial arts floor mat", 2000, 0.04, "地垫", "dìdiàn", "floor mat"),
        ("crash_mat_stack", "thick stitched vinyl landing crash mat stack with side handles", 4000, 0.9, "软垫", "ruǎndiàn", "crash mat"),
        ("wavemaster_bag", "freestanding cylindrical heavy punching bag on wide weighted round base", 6000, 1.8, "沙袋", "shādài", "punching bag"),
        ("wooden_dummy", "cylindrical solid walnut wood Wing Chun Muk Yan Jong training post with three projecting wooden peg arms and one bent wooden leg mounted on a wooden frame stand, inanimate wooden equipment, no human, no person, no statue", 10000, 1.7, "木人桩", "mùrénzhuāng", "wooden dummy"),
        ("weapons_rack", "empty 4-tier freestanding horizontal walnut wood martial arts sword and bo staff display stand with notched U-shaped brackets, no clothing, no robe, no mannequin, no person", 8000, 1.5, "兵器架", "bīngqìjià", "weapons rack"),
        ("breaking_board", "neat stack of plain rectangular blonde pine karate wood breaking planks showing clean wood grain, no bow, no gift ribbon", 3000, 0.3, "木板", "mùbǎn", "breaking board"),
        ("focus_mitt", "curved padded leather boxing and kung fu coaching punch mitt glove with stitched target bullseye", 3000, 0.32, "手靶", "shǒubǎ", "focus mitt"),
        ("kick_shield", "thick curved martial arts kicking pad shield with dual back straps", 4000, 0.65, "脚靶", "jiǎobǎ", "kick shield"),
        ("mirror_frame", "modular brushed-aluminum tall studio mirror wall frame with clean glass", 6000, 2.4, "镜子", "jìngzi", "mirror"),
        ("trophy_cup", "ornate Wushu championship trophy cup on stepped mahogany base", 7000, 0.55, "奖杯", "jiǎngbēi", "trophy"),
    ]
    for p_slug, p_desc, p_faces, p_h, zh, py, en in studio_props:
        for m_slug, m_desc in studio_mats:
            add(
                f"studio_{p_slug}_{m_slug}",
                "studio_prop",
                f"Standalone {m_desc} {p_desc}",
                faces=p_faces,
                height_m=p_h,
                mandarin_zh=zh,
                mandarin_pinyin=py,
                mandarin_en=en,
                episode=1,
            )

    # ------------------------------------------------------------------
    # 2. Kung Fu Weapons & Elemental Variants (120 assets)
    # ------------------------------------------------------------------
    weapon_types = [
        ("broadsword_dao", "strut", "curved Chinese oxtail broadsword (dao) with dragon guard and tassel", 7000, 0.95, "刀", "dāo", "broadsword"),
        ("battle_fan_open", "box", "opened Chinese Kung Fu combat folding fan (shan) with painted silk ribs", 6000, 0.45, "扇", "shàn", "battle fan"),
        ("twin_daggers", "box", "matched pair of short Chinese Kung Fu twin daggers (bishou) separated side by side", 6500, 0.38, "匕首", "bǐshǒu", "twin daggers"),
        ("bo_staff", "strut", "long single vertical Chinese Kung Fu bo staff (gun) with wrapped center grip", 5000, 1.85, "棍", "gùn", "bo staff"),
        ("straight_jian", "strut", "unsheathed double-edged Chinese straight sword (jian) with ornate crossguard", 6500, 0.98, "剑", "jiàn", "straight sword"),
        ("wushu_spear", "strut", "traditional Chinese Wushu spear (qiang) with sculpted spearhead and short crimson tuft", 6500, 2.0, "枪", "qiāng", "spear"),
    ]
    weapon_elements = [
        ("walnut_classic", "classic handcrafted walnut wood and polished steel", "basic", 1),
        ("jade_wind", "enchanted translucent emerald-jade with glowing cyan wind runes", "rare", 2),
        ("crimson_flame", "forged dark obsidian steel with glowing amber dragon fire seams", "epic", 3),
        ("starlight_portal", "chrome-and-indigo cosmic alloy with shimmering cyan portal crystal edge", "epic", 4),
        ("imperial_gold", "ceremonial royal gold filigree with bright ruby cabochon inlays", "legendary", 5),
        ("thunder_bronze", "antique Wuxia bronze etched with bright electric-blue lightning arcs", "rare", 4),
        ("frost_lotus", "crystalline glacier-blue ice alloy with delicate silver lotus guard", "rare", 6),
        ("ink_wash", "glossy sumi-e black lacquer accented with crisp ivory brushwork", "rare", 7),
        ("bamboo_master", "natural golden cured bamboo with teal silk cord binding", "basic", 2),
        ("cyber_neon", "sleek brushed titanium with vivid magenta-and-cyan light strips", "epic", 8),
        ("plum_blossom", "burgundy rosewood with sculpted pink-gold plum blossom accents", "rare", 3),
        ("solar_phoenix", "burnished copper and feathered golden-orange solar motifs", "legendary", 9),
        ("lunar_silver", "moonlit mirror-silver blade with pale pearl-blue crescent motifs", "epic", 7),
        ("earth_terracotta", "carved ancient terracotta armor motif with bronze rivet bands", "standard", 5),
        ("storm_iron", "hammered gunmetal iron with glowing teal energy coils", "rare", 6),
        ("celestial_prism", "iridescent faceted crystal prism catching soft rainbow light", "legendary", 10),
        ("festival_lantern", "lacquered bright vermilion red with tiny festive brass bell trim", "standard", 2),
        ("training_foam", "safe bright-blue padded beginner dojo foam with yellow safety guard", "basic", 1),
        ("shadow_jade", "deep forest-green jadeite with glowing lime runes", "epic", 8),
        ("dragon_pearl", "polished bone-ivory and royal-blue porcelain dragon scale trim", "legendary", 10),
    ]
    for w_slug, w_mode, w_desc, w_faces, w_h, zh, py, en in weapon_types:
        for e_slug, e_desc, tier, ep in weapon_elements:
            add(
                f"wpn_{w_slug}_{e_slug}",
                "weapon",
                f"Single isolated {w_desc}, material style: {e_desc}",
                mode=w_mode,
                faces=w_faces,
                height_m=w_h,
                mandarin_zh=zh,
                mandarin_pinyin=py,
                mandarin_en=en,
                episode=ep,
                tier=tier,
            )

    # ------------------------------------------------------------------
    # 3. Alien Portal Invaders & Wuxia Spirit Foes (200 assets)
    # ------------------------------------------------------------------
    alien_archetypes = [
        ("saucer_scout", "cute agile martial arts alien hovering on a glowing mini saucer ring", 11000, 1.35, "外星人", "wàixīngrén", "alien scout"),
        ("hover_imp", "mischievous compact floating winged alien imp with bright round eyes", 9000, 0.9, "小飞怪", "xiǎofēiguài", "hover imp"),
        ("shield_bruiser", "bulky armored martial arts alien brawler holding an energy forearm shield", 14000, 1.9, "护盾怪", "hùdùnguài", "shield bruiser"),
        ("plasma_drone", "spherical mechanical portal drone with gyroscope cloud rings and central eye", 8000, 0.75, "无人机", "wúrénjī", "portal drone"),
        ("mantis_striker", "tall sleek praying-mantis alien martial artist with curved forearm blades", 13000, 1.85, "螳螂怪", "tánglángguài", "mantis striker"),
        ("mirror_mimic", "crystalline shattered-mirror humanoid martial artist fighter", 12000, 1.75, "镜魔", "jìngmó", "mirror mimic"),
        ("drummer_heavy", "stocky cheerful alien warrior carrying twin glowing cosmic percussion drums", 13000, 1.6, "鼓手怪", "gǔshǒuguài", "gravity drummer"),
        ("serpent_coiler", "floating coiled eastern-style dragon-serpent portal creature with glowing whiskers", 15000, 1.8, "星龙", "xīnglóng", "vortex serpent"),
        ("spirit_guardian", "animated Wuxia dojo guardian automaton with brass gears and jade visor", 15000, 1.95, "铜人", "tóngrén", "dojo automaton"),
        ("commander_boss", "towering armored alien martial arts boss with dragon pauldrons, cape, and floating halo", 20000, 2.5, "首领", "shǒulǐng", "alien boss"),
    ]
    alien_biomes = [
        ("emerald_mirror", "emerald-green and cyan portal glass", 1, "basic"),
        ("violet_nebula", "deep violet and gold cosmos", 1, "standard"),
        ("amber_solar", "warm amber-orange and obsidian", 2, "standard"),
        ("jade_dynasty", "celadon jade and antique bronze", 2, "rare"),
        ("crimson_lantern", "crimson lacquer and gold festival silk", 3, "rare"),
        ("frost_comet", "glacier blue and mirror silver", 3, "rare"),
        ("ink_scroll", "glossy sumi-e ink black and ivory brush trim", 4, "epic"),
        ("storm_coil", "cobalt blue and crackling electric teal", 4, "epic"),
        ("terracotta_rift", "cracked terracotta clay with glowing gold seams", 5, "standard"),
        ("cherry_nova", "magenta-pink starlight and pearl white", 5, "rare"),
        ("bamboo_glitch", "bright lime bamboo green and brass", 6, "standard"),
        ("royal_gold", "royal golden armor and cyan visor", 6, "legendary"),
        ("bronze_clockwork", "oxidized patina bronze and warm copper gears", 7, "rare"),
        ("shadow_eclipse", "charcoal-slate stealth plates with cyan rim eyes", 7, "epic"),
        ("coral_reef", "vivid coral-orange and turquoise crystal plates", 8, "standard"),
        ("plum_lotus", "deep plum velvet and shimmering rose-gold", 8, "rare"),
        ("opal_prism", "iridescent opal crystal and silver rings", 9, "epic"),
        ("magma_forge", "volcanic dark stone with bright golden veins", 9, "epic"),
        ("celestial_cloud", "pearl-white porcelain and sky-blue cloud swirls", 10, "legendary"),
        ("imperial_void", "obsidian-indigo armor with blazing crimson-gold aura", 10, "legendary"),
    ]
    for a_slug, a_desc, a_faces, a_h, zh, py, en in alien_archetypes:
        for b_slug, b_desc, ep, tier in alien_biomes:
            add(
                f"foe_{a_slug}_{b_slug}",
                "alien_foe",
                f"Full body family-friendly {a_desc}, palette: {b_desc}, slight A-pose arms separated",
                faces=a_faces,
                tex=2048 if a_slug == "commander_boss" else 1024,
                height_m=a_h,
                mandarin_zh=zh,
                mandarin_pinyin=py,
                mandarin_en=en,
                episode=ep,
                tier=tier,
            )

    # ------------------------------------------------------------------
    # 4. Heroes, Belts, Gear & Dojo Companions / Pets (120 assets)
    # ------------------------------------------------------------------
    hero_bases = [
        ("master_song", "athletic friendly East Asian martial arts coach with short high-fade hair in black dojo tee and pants", 1.78, "师父", "shīfu", "master"),
        ("hugo", "energetic young martial arts boy student in black dojo tee and pants with bright blue sash", 1.38, "雨果", "Yǔguǒ", "Hugo"),
        ("alma", "focused teen martial arts girl student with high ponytail in black dojo tee and crimson sash", 1.62, "艾玛", "Àimǎ", "Alma"),
        ("valentine", "athletic young teen martial artist in black dojo tee and emerald-gold sash", 1.54, "瓦伦丁", "Wǎlúndīng", "Valentine"),
    ]
    hero_outfits = [
        ("dojo_classic", "classic Song's Kung Fu studio black tee with gold chest crest"),
        ("lion_armor", "festive red-and-gold Chinese lion-dance shoulder armor upgrade"),
        ("jade_vest", "modern jade-green Wuxia sleeveless training vest with cloud trim"),
        ("portal_guard", "sleek brushed-steel and glowing cyan dimensional defender bracers"),
        ("phoenix_silk", "crimson-and-amber embroidered festival martial arts jacket"),
        ("cloud_robe", "pearl-white and royal-blue flowing tai chi style tunic"),
        ("golden_champ", "tournament gold-trimmed black satin Wushu uniform"),
        ("thunder_gear", "dark navy armored sleeves with bright electric-blue sash trim"),
        ("bamboo_scout", "earthy sage-green training vest with woven rattan wrist wraps"),
        ("starlight_master", "midnight indigo tunic speckled with subtle cyan starlight motifs"),
    ]
    for h_slug, h_desc, h_h, zh, py, en in hero_bases:
        for o_slug, o_desc in hero_outfits:
            add(
                f"hero_{h_slug}_{o_slug}",
                "hero_skin",
                f"Full body head to toe {h_desc}, outfit variant: {o_desc}, slight A-pose arms separated",
                faces=16000,
                tex=2048,
                height_m=h_h,
                mandarin_zh=zh,
                mandarin_pinyin=py,
                mandarin_en=en,
                episode=1,
                tier="rare",
            )

    # Dojo Companions / Pets (like REDLINE's Pet Bay!) — 80 assets
    pet_species = [
        ("baby_panda", "adorable stylized baby panda cub wearing a tiny martial arts headband", "熊猫", "xióngmāo", "panda"),
        ("mini_lion", "bouncy miniature Chinese lion-dance plush-spirit mascot", "小狮子", "xiǎoshīzi", "mini lion"),
        ("jade_dragon", "tiny friendly coiled eastern jade baby dragon hovering playfully", "小龙", "xiǎolóng", "baby dragon"),
        ("dojo_shiba", "cheerful Shiba Inu puppy wearing a miniature black Kung Fu bandana", "小狗", "xiǎogǒu", "dojo pup"),
        ("clockwork_owl", "sleek floating miniature brass-and-teal owl drone companion", "猫头鹰", "māotóuyīng", "owl drone"),
        ("cloud_koi", "swimming translucent floating koi fish spirit with trailing silk fins", "锦鲤", "jǐnlǐ", "koi spirit"),
        ("monkey_sage", "cute playful tiny golden monkey martial artist on a cloud puff", "小猴", "xiǎohóu", "monkey sage"),
        ("crane_origami", "hovering geometric folded-paper golden crane spirit with cyan glow", "仙鹤", "xiānhè", "paper crane"),
    ]
    pet_sashes = [
        ("blue_belt", "royal-blue belt sash"),
        ("crimson_belt", "crimson-red belt sash"),
        ("gold_belt", "imperial-gold belt sash"),
        ("emerald_belt", "emerald-jade belt sash"),
        ("cyan_portal", "glowing cyan portal ring collar"),
        ("white_beginner", "crisp white beginner sash"),
        ("purple_star", "starlight violet ribbon"),
        ("amber_flame", "warm amber silk scarf"),
        ("silver_moon", "silver crescent collar"),
        ("obsidian_black", "black-belt gold-tip sash"),
    ]
    for p_slug, p_desc, zh, py, en in pet_species:
        for s_slug, s_desc in pet_sashes:
            add(
                f"pet_{p_slug}_{s_slug}",
                "companion_pet",
                f"Full cute stylized dojo companion pet: {p_desc}, wearing {s_desc}",
                faces=8000,
                height_m=0.45,
                mandarin_zh=zh,
                mandarin_pinyin=py,
                mandarin_en=en,
                episode=2,
                tier="rare",
            )

    # ------------------------------------------------------------------
    # 5. Mandarin Totems, Pickups & Portal Realm Set-Pieces (120 assets)
    # ------------------------------------------------------------------
    pickup_types = [
        ("red_envelope", "thick embossed crimson satin Chinese hongbao envelope with gold filigree medallion", "红包", "hóngbāo", "red envelope"),
        ("jade_teacup", "glowing celadon-jade Chinese handleless teacup with rising golden tea steam", "茶", "chá", "tea"),
        ("bao_steamer", "miniature round bamboo steamer holding three cute fluffy white bao buns", "包子", "bāozi", "steamed bun"),
        ("qi_scroll", "rolled parchment martial arts Qi scroll with silk ribbon and jade end caps", "卷轴", "juànzhóu", "qi scroll"),
        ("lantern_orb", "ornate glowing festival paper-lantern powerup orb with brass tassel", "灯笼", "dēnglong", "lantern"),
        ("gong_medallion", "hammered antique golden-brass mini gong amulet on crimson cord", "锣", "luó", "gong"),
    ]
    pickup_styles = [
        ("classic_gold", "classic warm gold glow"),
        ("cyan_portal", "glowing cyan portal energy"),
        ("jade_heal", "soothing emerald-jade healing aura"),
        ("crimson_combo", "blazing crimson combo aura"),
        ("violet_speed", "electric violet speed shimmer"),
        ("amber_shield", "protective golden-amber shield halo"),
        ("silver_frost", "cool silver-blue frost sparkle"),
        ("rose_festival", "festive rose-pink blossom shimmer"),
        ("bronze_ancient", "antique museum bronze patina"),
        ("prism_mythic", "mythic rainbow crystalline glow"),
    ]
    for pk_slug, pk_desc, zh, py, en in pickup_types:
        for st_slug, st_desc in pickup_styles:
            add(
                f"pickup_{pk_slug}_{st_slug}",
                "pickup_mandarin",
                f"Standalone game pickup item: {pk_desc}, effect style: {st_desc}",
                faces=4000,
                height_m=0.35,
                mandarin_zh=zh,
                mandarin_pinyin=py,
                mandarin_en=en,
                episode=1,
            )

    realm_pieces = [
        ("portal_arch", "carved Chinese cloud-bracket dimensional gateway arch with open center", "门", "mén", "portal gate"),
        ("stone_lantern", "traditional carved courtyard stone lantern pedestal with warm inner glow", "石灯", "shídēng", "stone lantern"),
        ("drum_stand", "crimson lacquered Chinese festival barrel drum on carved X-stand", "鼓", "gǔ", "drum"),
        ("bamboo_cluster", "stylized small cluster of tall emerald bamboo stalks on mossy rock base", "竹子", "zhúzi", "bamboo"),
        ("cloud_pillar", "ornate carved marble column wrapped in swirling gold dragon cloud relief", "龙柱", "lóngzhù", "dragon pillar"),
        ("tea_cart", "compact wooden night-market tea and dumpling cart on small wheels", "茶车", "cháchē", "tea cart"),
    ]
    for rp_slug, rp_desc, zh, py, en in realm_pieces:
        for st_slug, st_desc in pickup_styles:
            add(
                f"realm_{rp_slug}_{st_slug}",
                "portal_realm",
                f"Full standalone 3D environment set-piece: {rp_desc}, theme: {st_desc}",
                faces=12000,
                height_m=2.4,
                mandarin_zh=zh,
                mandarin_pinyin=py,
                mandarin_en=en,
                episode=3,
            )

    # ------------------------------------------------------------------
    # 6. Authentic Song's Kung Fu Studio Landmarks (from real studio photos!)
    # ------------------------------------------------------------------
    real_landmarks = [
        ("landmark_mirror_virtue_headers", "studio_prop", "Four modular bold crimson-red vinyl decal banners reading Discipline, Self-Confidence, Respect, Honesty for a studio mirror wall top edge", 1000, 0.28, "武德", "wǔdé", "martial virtues"),
        ("landmark_songs_kungfu_mural", "studio_prop", "Minimalist black-ink wall mural silhouette of a crouching Kung Fu master raising a straight sword overhead beside cursive brush lettering", 2000, 2.2, "宋氏功夫", "Sòngshì gōngfu", "dojo mural"),
        ("landmark_gongfu_scroll", "studio_prop", "Traditional horizontal cream paper and brocade Chinese calligraphy wall scroll mounted in thin dark wood trim", 2000, 0.65, "功夫之夜", "gōngfu zhī yè", "calligraphy scroll"),
        ("landmark_wushu_giant_check", "studio_prop", "Oversized white ceremonial championship award presentation check with blue border and gold seal", 2000, 0.72, "奖牌", "jiǎngpái", "championship award"),
        ("landmark_lion_dance_plaque", "studio_prop", "Ornate crimson-red and gold miniature Chinese lion-dance mask mounted on a circular lacquered wall plaque", 8000, 0.55, "狮头", "shītóu", "lion dance plaque"),
        ("landmark_studio_wall_clock", "studio_prop", "Clean round white-faced modern analog dojo wall clock with slim dark rim and red second hand", 3000, 0.42, "时钟", "shízhōng", "wall clock"),
        ("landmark_open_neon_sign", "studio_prop", "Glowing retro storefront neon sign with bright cyan oval border and vibrant crimson-red neon letters", 4000, 0.38, "营业", "yíngyè", "open sign"),
        ("landmark_ceiling_fan_5blade", "studio_prop", "Modern dark-walnut 5-blade martial arts studio ceiling fan with gunmetal motor housing and downrod", 6000, 0.36, "吊扇", "diàoshàn", "ceiling fan"),
        ("landmark_wavemaster_wide", "studio_prop", "Wide freestanding matte-black Century Wavemaster style heavy punching bag on rounded weighted black base", 6000, 1.78, "沙袋", "shādài", "heavy bag"),
        ("landmark_wushu_spear_red", "weapon", "Traditional red-shafted Chinese Wushu spear with gleaming leaf-shaped steel tip and fluffy crimson tassel collar", 6500, 2.05, "枪", "qiāng", "wushu spear"),
    ]
    landmark_names: list[str] = []
    for lm_name, lm_cat, lm_prompt, lm_faces, lm_h, zh, py, en in real_landmarks:
        add(lm_name, lm_cat, lm_prompt, mode="strut" if lm_cat == "weapon" else "box", faces=lm_faces, height_m=lm_h, mandarin_zh=zh, mandarin_pinyin=py, mandarin_en=en, episode=1, tier="hero")
        landmark_names.append(lm_name)

    # Preset slices
    by_cat: dict[str, list[str]] = {}
    for m in models:
        by_cat.setdefault(m["category"], []).append(m["name"])

    payload = {
        "project": "Song's Kung Fu Portal — AI Ultra 3D & Concept Asset Factory",
        "version": "2.1",
        "total_models": len(models),
        "categories": {k: len(v) for k, v in by_cat.items()},
        "presets": {
            "real_studio_landmarks": landmark_names,
            "core_level1_30": [
                m["name"] for m in models if m["episode"] == 1
            ][:30],
            "studio_and_weapons_200": (
                by_cat.get("studio_prop", []) + by_cat.get("weapon", [])
            ),
            "aliens_200": by_cat.get("alien_foe", []),
            "heroes_and_pets_120": (
                by_cat.get("hero_skin", []) + by_cat.get("companion_pet", [])
            ),
            "pickups_and_realms_120": (
                by_cat.get("pickup_mandarin", []) + by_cat.get("portal_realm", [])
            ),
            "all_650": [m["name"] for m in models],
            "all_640": [m["name"] for m in models],
        },
        "models": models,
    }
    return payload


def main() -> None:
    payload = build_catalog()
    OUT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote {payload['total_models']} models to {OUT_PATH}")
    print("Categories:", json.dumps(payload["categories"], indent=2))


if __name__ == "__main__":
    main()
