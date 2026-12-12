#!/usr/bin/env python3
"""
Builds master timeline.json directly from src/audio/timing.json so picture,
SFX, score, captions, and QA share a single voice-locked clock.
"""
import json
from pathlib import Path

TIMING = json.loads(Path("src/audio/timing.json").read_text())
LINES = {l["id"]: l for l in TIMING["lines"]}
DUR = TIMING["duration"]

# Scene boundaries placed cleanly in the pauses between narration sentences
SCENE_SPECS = [
    ("S01", 0.000, 5.420, "high crane swoop over emerald Munnar tea slopes", "scale_through", 0.45, "zoom through tea bush onto buried rail", "tea_rail"),
    ("S02", 5.420, 10.320, "low macro push along mossy buried iron rail", "time_cut", 0.40, "earth brushes away into 1902 construction", "tea_rail"),
    ("S03", 10.320, 20.450, "wide pan across 1902 Kannan Devan hill builders & map", "match_on_position", 0.45, "match on iron rail into monorail reveal", "tea_rail"),
    ("S04", 20.450, 23.090, "low tilt down onto single iron monorail", "next_step", 0.35, "rail leads directly forward to yoke & bullocks", "monorail_rail"),
    ("S05", 23.090, 28.580, "parallel dolly tracking bullocks pulling monorail", "scale_through", 0.40, "drop down to asymmetric Ewing wheels", "ewing_car"),
    ("S06", 28.580, 36.300, "ECU wheel split: small rail wheel vs huge mud wheel", "whip_pan", 0.28, "whip pan to laughing bystanders watching cart", "ewing_wheel"),
    ("S07", 36.300, 38.450, "medium 2-shot of laughing villagers pointing", "push_flash", 0.35, "steam blast wipes 1902 into 1908 steam locomotive", "tea_rail"),
    ("S08", 38.450, 47.510, "hero low 3/4 tracking beside 1908 narrow-gauge steam train", "next_step", 0.45, "crane up Top Station mast onto cliff ropeway", "steam_loco"),
    ("S09", 47.510, 53.700, "dramatic cliff-edge tilt down 5km Kottakudi ropeway", "time_cut", 0.40, "storm darkness slams in on 1924 flood turn", "tea_chest"),
    ("S10", 53.700, 62.850, "vertigo dolly-zoom + shake as 1924 flood breaks bridge", "dissolve_mist", 0.50, "monsoon mist clears onto silent broken chasm", "trestle_bridge"),
    ("S11", 62.850, 65.840, "slow mournful pull-back over twisted rail at chasm", "time_cut", 0.45, "present-day sun warms old Munnar station walls", "tea_rail"),
    ("S12", 65.840, DUR, "aerial glide linking Tata Tea office, Aluminium Bridge & Top Station ruins", "end_hold", 0.00, "hold final poster frame", "tea_rail"),
]


def chunk_line_to_captions(line):
    words = line["words"]
    if not words:
        return []
    # Split long sentences at natural ~4-6 word groups while keeping >= 1.4s per group
    chunks = []
    cur = []
    for w in words:
        cur.append(w)
        span = cur[-1]["end"] - cur[0]["t"]
        if len(cur) >= 5 and span >= 1.8:
            chunks.append(cur)
            cur = []
    if cur:
        if chunks and (cur[-1]["end"] - cur[0]["t"] < 1.2 or len(cur) <= 2):
            chunks[-1].extend(cur)
        else:
            chunks.append(cur)
    out = []
    for idx, ch in enumerate(chunks):
        c_from = ch[0]["t"]
        c_to = chunks[idx + 1][0]["t"] if idx + 1 < len(chunks) else line["end"] + 0.18
        c_to = min(DUR, max(c_from + 0.85, c_to))
        out.append({
            "from": round(c_from, 3),
            "to": round(c_to, 3),
            "text": " ".join(x["w"] for x in ch),
            "src": f"vo:{line['id']}",
            "words": ch,
        })
    return out


def find_word_time(line_id, substr, default):
    for w in LINES[line_id]["words"]:
        if substr in w["w"]:
            return w["t"]
    return default


def main():
    scenes = []
    cuts = []
    captions = []
    for idx, (sid, s_a, s_b, cam, tr_type, tr_dur, tr_why, bridge) in enumerate(SCENE_SPECS):
        line = LINES[sid]
        scene_id = line["scene"]
        beats = {
            "enter": round(s_a, 3),
            "speak": round(line["start"], 3),
            "mid": round((line["start"] + line["end"]) * 0.5, 3),
            "end": round(line["end"], 3),
        }
        if sid == "S03":
            beats["year1902"] = find_word_time("S03", "1902", line["start"])
            beats["kundala"] = find_word_time("S03", "കുണ്ടള", line["start"] + 6.0)
        elif sid == "S06":
            beats["ewing"] = find_word_time("S06", "യൂവിങ്", line["start"] + 4.0)
        elif sid == "S08":
            beats["year1908"] = find_word_time("S08", "1908", line["start"] + 0.5)
            beats["whistle"] = find_word_time("S08", "ചൂളം", line["start"] + 6.0)
        elif sid == "S09":
            beats["ropeway"] = find_word_time("S09", "റോപ്‌വേ", line["start"] + 3.0)
        elif sid == "S10":
            beats["flood1924"] = find_word_time("S10", "1924", line["start"] + 0.5)
            beats["collapse"] = find_word_time("S10", "ഒലിച്ചുപോയി", line["end"] - 0.8)
        elif sid == "S12":
            beats["tatatea"] = find_word_time("S12", "ടാറ്റാ", line["start"] + 0.4)
            beats["alum"] = find_word_time("S12", "അലുമിനിയം", line["start"] + 4.0)
            beats["topruins"] = find_word_time("S12", "അവശിഷ്ടങ്ങളും", line["start"] + 6.0)

        sc = {
            "id": scene_id,
            "lineId": sid,
            "start": round(s_a, 3),
            "end": round(s_b, 3),
            "beats": beats,
            "cueRef": {"speak": f"{sid}.start", "end": f"{sid}.end"},
            "cameraNote": cam,
            "reads": [
                {
                    "what": f"{sid} visual & narration read",
                    "from": round(s_a + 0.15, 3),
                    "to": round(max(s_a + 1.2, line["end"]), 3),
                }
            ],
        }
        if idx < len(SCENE_SPECS) - 1:
            sc["transitionOut"] = {
                "type": tr_type,
                "dur": tr_dur,
                "why": tr_why,
                "bridge": bridge,
            }
            cuts.append(round(s_b, 3))
        scenes.append(sc)
        captions.extend(chunk_line_to_captions(line))

    hero_t = find_word_time("S10", "1924", 54.452)
    silences = [
        {"from": round(LINES["S03"]["end"], 3), "to": round(LINES["S04"]["start"], 3)},
        {"from": round(LINES["S09"]["end"], 3), "to": round(LINES["S10"]["start"], 3)},
        {"from": round(LINES["S10"]["end"], 3), "to": round(LINES["S11"]["start"], 3)},
    ]

    texts = [
        {
            "id": "hook_title",
            "text": "മൂന്നാറിലെ മറഞ്ഞുപോയ തീവണ്ടി?",
            "from": 0.0,
            "to": 5.15,
            "role": "hook",
            "px": 88,
            "box": [84, 270, 880, 190],
        },
        {
            "id": "term_kundala",
            "text": "കുണ്ടള വാലി റെയിൽവേ | 1902",
            "from": round(find_word_time("S03", "കുണ്ടള", 18.7), 3),
            "to": round(min(22.9, find_word_time("S03", "കുണ്ടള", 18.7) + 4.1), 3),
            "role": "term",
            "px": 52,
            "box": [84, 280, 860, 110],
        },
        {
            "id": "term_ewing",
            "text": "യൂവിങ് സിസ്റ്റം | 1902",
            "from": round(find_word_time("S06", "യൂവിങ്", 34.7), 3),
            "to": round(min(38.3, find_word_time("S06", "യൂവിങ്", 34.7) + 3.5), 3),
            "role": "term",
            "px": 52,
            "box": [84, 280, 860, 110],
        },
        {
            "id": "term_narrow_gauge",
            "text": "1908 | നാരോ ഗേജ് തീവണ്ടി",
            "from": round(find_word_time("S08", "നാരോ", 41.8), 3),
            "to": round(min(47.3, find_word_time("S08", "നാരോ", 41.8) + 4.8), 3),
            "role": "term",
            "px": 52,
            "box": [84, 280, 860, 110],
        },
        {
            "id": "term_flood",
            "text": "1924 | തൊണ്ണൂറ്റൊൻപതിലെ വെള്ളപ്പൊക്കം",
            "from": round(find_word_time("S10", "വെള്ളപ്പൊക്കത്തിൽ", 57.9), 3),
            "to": round(min(62.7, find_word_time("S10", "വെള്ളപ്പൊക്കത്തിൽ", 57.9) + 4.5), 3),
            "role": "term",
            "px": 50,
            "box": [84, 280, 880, 120],
        },
    ]

    sfx = [
        {"at": "hook_tea_valley.enter", "offset": 0.1, "src": "wind_tea_valley", "gain": 0.18, "why": "establish misty valley"},
        {"at": "buried_rails.speak", "offset": 0.0, "src": "earth_chime", "gain": 0.22, "why": "uncover buried rail"},
        {"at": "construction_1902.year1902", "offset": 0.0, "src": "pickaxe_clink", "gain": 0.20, "why": "1902 track laying"},
        {"at": "monorail_reveal.speak", "offset": 0.05, "src": "iron_rail_ring", "gain": 0.25, "why": "single iron rail reveal"},
        {"at": "bullock_monorail.speak", "offset": 0.1, "src": "bullock_bells", "gain": 0.22, "why": "bullock yoke & hooves"},
        {"at": "ewing_wheel_closeup.speak", "offset": 0.0, "src": "wheel_clack", "gain": 0.20, "why": "asymmetric Ewing wheel roll"},
        {"at": "bystanders_laugh.speak", "offset": 0.0, "src": "chuckle_crowd", "gain": 0.16, "why": "villagers laughing"},
        {"at": "steam_1908.year1908", "offset": 0.1, "src": "steam_chuff", "gain": 0.26, "why": "1908 narrow-gauge steam chuff"},
        {"at": "steam_1908.whistle", "offset": -0.1, "src": "steam_whistle", "gain": 0.30, "why": "steam whistle on choolam vilichu"},
        {"at": "ropeway_kottakudi.ropeway", "offset": 0.0, "src": "ropeway_pulley", "gain": 0.20, "why": "Kottakudi aerial ropeway"},
        {"at": "flood_1924.flood1924", "offset": -0.05, "src": "thunder_landslide", "gain": 0.35, "why": "payoff impact 1924 flood"},
        {"at": "flood_1924.collapse", "offset": 0.0, "src": "bridge_crash_water", "gain": 0.32, "why": "bridge washout"},
        {"at": "never_rebuilt.speak", "offset": 0.2, "src": "quiet_drip", "gain": 0.12, "why": "somber aftermath"},
        {"at": "living_remnants.end", "offset": -0.5, "src": "distant_whistle_echo", "gain": 0.20, "why": "ghostly bookend echo"},
    ]

    tl = {
        "meta": {
            "w": 1080,
            "h": 1920,
            "fps": 60,
            "dur": DUR,
            "clock": "voice",
            "register": "editorial",
            "loop": False,
            "grid": "none",
            "vo": {
                "status": "RENDERED",
                "file": "/data/user/0/ai.antigem/files/home/.antigem/uploads/cb7f1520f38440b2/trainmoonnar.mp3",
                "rateWps": 1.82,
            },
        },
        "objects": [
            {"id": "tea_rail", "role": "constant", "what": "Iron railway spine cutting through terraced Munnar tea slopes"},
            {"id": "monorail_rail", "role": "bridge", "what": "Single Vignoles iron rail on sleepers with dirt track"},
            {"id": "ewing_car", "role": "hero", "what": "1902 bullock-drawn Ewing Monorail tea-chest carriage"},
            {"id": "ewing_wheel", "role": "hero", "what": "Asymmetric small flanged steel wheel + large spoked balance wheel"},
            {"id": "steam_loco", "role": "hero", "what": "1908 narrow-gauge 0-4-2T steam locomotive"},
            {"id": "tea_chest", "role": "prop", "what": "Stenciled K.D.H.P. CO. Munnar plywood tea chest"},
            {"id": "trestle_bridge", "role": "bridge", "what": "Timber & steel railway trestle bridge destroyed in 1924"},
        ],
        "vo": [
            {"id": l["id"], "text": l["text"], "from": l["start"], "to": l["end"], "words": l["words"]}
            for l in TIMING["lines"]
        ],
        "scenes": scenes,
        "cuts": cuts,
        "hero": {"t": hero_t, "what": "1924 Flood of '99 tearing down Munnar hills and washing away the railway bridges"},
        "silences": silences,
        "sfx": sfx,
        "captions": captions,
        "texts": texts,
        "terms": ["കുണ്ടള വാലി റെയിൽവേ", "യൂവിങ് സിസ്റ്റം", "നാരോ ഗേജ്", "വെള്ളപ്പൊക്കത്തിൽ"],
    }

    Path("timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=2))
    print(f"Wrote timeline.json ({len(scenes)} scenes, {len(captions)} caption chunks, dur={DUR}s)")


if __name__ == "__main__":
    main()
