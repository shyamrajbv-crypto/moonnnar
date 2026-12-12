# TREATMENT — The Lost Train of Munnar (കുണ്ടള വാലി റെയിൽവേ)

**Idea (one sentence):** A forgotten 1902 bullock-pulled monorail in Munnar's tea hills evolves into a 1908 mountain steam railway before the catastrophic 1924 flood wipes it off the map—leaving hidden traces in plain sight today.
**Promise (≤ 7 words, on screen by 3 s):** മൂന്നാറിലെ മറഞ്ഞുപോയ തീവണ്ടി! (The Lost Train of Munnar)
**Hook (0–3 s, sound off):** `മൂന്നാറിലെ മറഞ്ഞുപോയ തീവണ്ടി?` at `96 px` + `1902 – 1924` badge at `52 px` (inside top-middle safe zone `x: 80..920, y: 260..480`) · **CTA:** none (educational historical story) · Frame 0 shows the misty green Munnar tea slopes with a gleaming iron rail emerging through the tea bushes toward a lone silhouetted steam plume.
**Terms (said and shown):** `കുണ്ടള വാലി റെയിൽവേ` (Kundala Valley Railway), `യൂവിങ് സിസ്റ്റം` (Ewing System), `നാരോ ഗേജ്` (Narrow Gauge), `വെള്ളപ്പൊക്കം` (1924 Flood of '99).
**Audience · channel · how it's watched:** Malayalam & Indian heritage reels audience · Instagram Reels (9:16 vertical, phone screen, often muted autoplay first 3 s).
**Spec:** `1080×1920`, `60 fps`, `75.651 s` = `4,539 frames` · Deliverables: preview stills + preview clips (approval gate) -> final `1080×1920 @ 60fps` MP4 (`yuv420p`, `-14 LUFS`, Malayalam karaoke subtitles).

## Benchmark
- **RicksClips / `claude-3d-animated-shorts` (3D stickrig historical explainers):** Learn expressive character posing (`stickrig` silhouette clarity, crisp dark ink outlines, high-contrast lighting, tight comedic/dramatic reactions like bystanders laughing at the strange invention). Don't take modern office/desert sets or English-only upper-case captions.
- **2D-in-3D Storybook Shorts (`cartoon-3d-short`):** Learn painted Canvas2D terrain/masonry texture warmth, atmospheric sky-to-horizon fog blending, depth-of-field isolation on key objects, and zero-static-hold camera push-ins. Don't take flat 2D billboard characters where true 3D articulation shines (especially the bullocks, Ewing wheel, steam locomotive rods, and ropeway!).

## Structures considered
1. **Present-day mystery walk-back (Reverse chronology):** Start at Tata Tea office & Aluminium Bridge today, rewind to 1924, 1908, 1902.
2. **Chronological Rise-and-Vanish Valley Journey (Chosen):** Open with a striking hook question over Munnar's tea hills, uncover the buried rail, then travel chronologically up the 35 km Kundala Valley spine (1902 Bullock Ewing Monorail -> 1908 Narrow-Gauge Steam Railway -> Top Station–Kottakudi Ropeway -> 1924 Great Flood disaster -> living remnants today).
3. **Pure Engineering Diagram Explainer:** Split-screen blueprints and numbers comparing Ewing vs Narrow Gauge vs Ropeway.

**Chosen:** Structure 2 because the supplied narration `trainmoonnar.mp3` already follows a tight, emotionally rising chronological arc (Mystery Hook -> 1902 Bullock Monorail -> Mockery -> 1908 Steam Triumph -> Kottakudi Ropeway -> 1924 Flood Climax -> Present-Day Remnants), and moving continuously up-valley from Munnar to Top Station gives the viewer one geographical spine to hold onto.
**Rejected:** Structure 1 fights the voiceover order; Structure 3 strips away the human emotion, bullocks, bystanders, and monsoon catastrophe.

## Dials
- **Clock:** Voice-led (`trainmoonnar.mp3`, `75.651 s`, acoustic pause + mora forced alignment, 138 Malayalam words).
- **Continuity:** Chaptered valley journey along the 35 km rail spine (motivated time-cuts and position-matches on the iron rail).
- **Register:** Hybrid True-3D Cartoon Editorial (`60 fps`, crisp screen-space ink outlines, painted PBR/toon surfaces, subtle DOF, zero fake AI glow/particles, animated motion with weight and anticipation).
- **Text policy:** In-world signage (`MUNNAR`, `MATTUPETTY`, `TOP STATION`, `K.D.H.P. CO.`) + Malayalam hook title (0–3s) + Instagram safe-zone word-by-word karaoke subtitles (white `#F8FAFC` + active word highlight `#FFD60A`).
- **Constant the eye holds:** The iron railway spine cutting through Munnar's emerald terraced tea slopes.
- **Accent:** `#FFD60A` (Highland Amber Gold) — reserved exclusively for active spoken Malayalam words, hero rail/route highlights, and historical milestone numerals (`1902`, `1908`, `1924`).
- **Type roles:** Display/Subtitle: `NotoSansMalayalam-VF.ttf` (bold shaped via `libraqm`), Historical Serif/Labels: `NotoSerifMalayalam-VF.ttf` + stenciled crate mono.

## Arc
- **Hook (0–3 s):** Misty emerald Munnar tea slopes -> rail track parting the tea bushes with a ghostly brass lantern & faint steam -> bold Malayalam hook card readable without sound.
- **Turn at `53.92 s` (`S10`):** After peak industrial triumph (1908 steam train + Top Station–Kottakudi aerial ropeway), a brief 0.44 s breathless pause drops into dark monsoon thunderclouds and the 1924 Flood of '99.
- **Hero moment = payoff at `54.5–62.6 s` (`S10`):** Torrential landslide tears down the terraced slope and washes away the timber trestle bridge and steel rails in a dramatic dolly-zoom shot, followed by stillness (`62.6–63.1 s` silence) and the enduring present-day remnants (`S12`).
- **Arc quantity (rail elevation / activity):** `0` (buried mystery) -> `1` (single iron rail, bullock pace) -> `2` (twin narrow-gauge rails, roaring steam) -> `3` (suspended aerial ropeway plunge) -> `0` (washed-out chasm) -> `remnant` (stone piers, Aluminium Bridge roadbed, Tata Tea office).
- **Ending answers the opening:** Bookend + transformation — opens in Munnar's lush tea hills asking where the train ran; closes panning across the exact valley's surviving Tata Tea office, Aluminium Bridge, and misty Top Station stone ruins as the ghostly silhouette of the lost train echoes past.

## Beat sheet
| # | t start–end | Scene | Reads (in order) | Cued to | Camera | Transition out (+ reason) | Sound | Guard (do not …) |
|---|---|---|---|---|---|---|---|---|
| S01 | 0.00–5.40 | `hook_tea_valley` | 1. Munnar tea slopes 2. Hook text (`മൂന്നാറിലെ മറഞ്ഞുപോയ തീവണ്ടി?`) 3. Ghostly rail glinting through bushes | `S01` (0.033–5.112s) | High crane-down swoop over terraced tea hills | Scale-through into the soil & buried rail (next step) | Tea wind + distant ghostly whistle | Do not hide hook text past 3.0s; keep center clear of safe margins |
| S02 | 5.40–10.30 | `buried_rails` | 1. Mossy buried iron rail 2. Dirt/tea leaves brushing back 3. Kerala railway mystery | `S02` (5.743–9.942s) | Low macro push along buried sleeper | Time-cut flash dissolve on `1902-ലാണ്` (time cut) | Earth rumble + metallic rail chime | Do not cut before `കഥയാണിത്!` lands |
| S03 | 10.30–20.45 | `construction_1902` | 1. 1902 British surveyor & workers 2. Kannan Devan tea chests 3. 35 km Kundala Valley map/route | `S03` (10.703–20.102s) | Wide pan across valley construction to Munnar station sign | Match-on-rail push into monorail closeup (next step) | Pickaxe clinks + surveyor chatter bed | Do not float hats/props; keep workers grounded on slope |
| S04 | 20.45–23.10 | `monorail_reveal` | 1. Not a normal twin-rail train 2. Single iron rail revealed | `S04` (20.812–22.883s) | Dramatic low-angle reveal tilt down to single rail | Continuous roll into bullocks (cause -> effect) | Pause drop + iron rail ring | Do not show twin rails in 1902 scenes |
| S05 | 23.10–28.60 | `bullock_monorail` | 1. Two humped bullocks in wooden yoke 2. Pulling loaded tea-chest monorail car | `S05` (23.303–28.363s) | Parallel tracking dolly alongside walking bullocks | Tight drop-down cut to wheel mechanism (scale through) | Bullock bells + wooden yoke creak + hoof steps | Do not slide bullock hooves (lock gait to ground speed) |
| S06 | 28.60–36.30 | `ewing_wheel_closeup` | 1. Small flanged wheel on iron rail 2. Huge spoked balance wheel on mud track (`യൂവിങ് സിസ്റ്റം`) | `S06` (28.803–36.093s) | Low-angle mechanical tracking ECU + cross-section tilt | Whip pan 0.28s to laughing villagers (cause -> effect) | Rhythmic clack + wooden spoke rumble | Do not clip wheel spokes through rail or mud bed |
| S07 | 36.30–38.45 | `bystanders_laugh` | 1. Villagers pointing & laughing at the strange cart | `S07` (36.512–38.223s) | Medium 2-shot with rapid reaction pan | Match-cut steam blast on `പിന്നീട് 1908-ൽ` (time cut) | Light chuckles + abrupt silence | Do not let faces look static; animate jaw/eye-squint & pointing |
| S08 | 38.45–47.50 | `steam_1908` | 1. 1908 narrow-gauge twin rails 2. Brass-banded steam engine charging Munnar -> Mattupetty -> Top Station | `S08` (38.682–47.283s) | Hero low-angle 3/4 tracking + bridge flyby (`അലുമിനിയം/trestle`) | Crane up past Top Station chimney to cliff (next step) | Deep steam chuff + piercing brass whistle | Do not freeze connecting rods; rotate wheels by `s / r` |
| S09 | 47.50–53.70 | `ropeway_kottakudi` | 1. Top Station cliff edge 2. 5 km aerial ropeway descending to Kottakudi, TN | `S09` (47.742–53.483s) | Dramatic cliff-edge tilt down along steel cables | Hard storm darken on 0.44s silence before `പക്ഷേ` (contrast) | Pulley steel hum + mountain wind | Do not detach tea buckets from haulage cable |
| S10 | 53.70–62.85 | `flood_1924` | 1. Monsoon clouds & torrential rain 2. Landslide smashing timber bridge & tracks (`1924 വെള്ളപ്പൊക്കം`) | `S10` (53.922–62.593s) | Dolly-zoom vertigo + impact shake (`exp(-14t)`) on bridge collapse | Fade through monsoon mist to still ruins (aftermath) | Thunder crack + landslide roar + rushing flood | Do not use flat static rain; animate 3D streaks + splashing water |
| S11 | 62.85–65.85 | `never_rebuilt` | 1. Twisted rail jutting over broken cliff chasm 2. Quiet stillness | `S11` (63.112–65.582s) | Slow mournful pull-back over silent chasm | Soft L-cut pan into modern Munnar daylight (time cut) | Quiet wind + faint water drip | Do not cut rapidly; give grief beat room to breathe |
| S12 | 65.85–75.65 | `living_remnants` | 1. Tata Tea Office (old station) 2. Aluminium Bridge with road traffic 3. Top Station stone ruins + final poster | `S12` (66.103–75.252s) | Smooth aerial glide linking all 3 real landmarks into sunset poster | End hold (`75.25–75.65`) | Warm nostalgic acoustic swell + fading distant steam whistle | Do not obscure final frame; keep last 0.4s crisp and poster-worthy |

## Sound plan
- **Voice:** `trainmoonnar.mp3` (untouched narration at center, normalized cleanly in mix).
- **Music & Foley (`src/audio/sfx_synth.py`):** Synthesized deterministic acoustic bed (bamboo flute / plucked drone in pentatonic D, bullock brass bells, monorail iron clink, 1908 steam chuff & brass whistle, ropeway cable hum, 1924 thunder & flood roar).
- **Silences:** Real floor drop (`-15 dB` / `< -30 dBFS`) before `S04` reveal (`20.1–20.8s`), before `S10` 1924 flood (`53.48–53.92s`), and in `S11` aftermath (`62.59–63.11s`).
- **Mix target:** `-14 LUFS` integrated (±1 LU), true peak `<= -1.0 dBTP`.

## DECISIONS (autonomous mode defaults)
- DECISION: Use Hybrid True-3D (`three` + `stickrig` + `postprocessing` + `n8ao` rendered via headless Chromium SwiftShader) because Remotion/Webpack is heavy for ARM64 Termux whereas native ES modules + Chromium 158 WebGL2 + Pillow `libraqm` run directly and reliably on device.
- DECISION: Use `60 fps` at `1080×1920` (4,539 frames) as requested by the user, with `timeline.json` driving both picture and Malayalam karaoke subtitles from `src/audio/timing.json`.
