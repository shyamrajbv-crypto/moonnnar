# Audit Report — Munnar Kundala Valley Railway Short

**Auditor:** fixer (Reviewer) · **Task:** #1 · **Date:** 2026-12-12 17:43 UTC
**Project:** `/data/user/0/ai.antigem/files/home/moonnnar/new video try1`
**Baseline:** `.agents/skills/ricks-clips-animation/` (SKILL.md + references + assets/starter + scripts)
**Scope:** audit only. No project code or plan was modified. `scripts/blender_render.py` and `run_kaggle.sh` were being edited by the director *during* this audit; findings reflect the files as read at the timestamp above.

**Overall verdict: PASS on engine/code/spec fidelity; FAIL on the exact "2270-frame deliverable" requirement (mux produces 2269 frames) and on the multi-zone preview gate. The 3 validator FAILs are audio-driven, not generator errors.**
*Superseded on 2026-12-12 23:25 — the 2270-frame and preview-gate defects are fixed; see §9 Addendum.*

---

## 1. Render settings fidelity (`scripts/blender_render.py` + `scripts/blender_scene.py`)

| # | Check | Evidence | Verdict |
|---|-------|----------|---------|
| 1.1 | `blender_render.py` == skill baseline except additive resume flag | `diff -u assets/starter/scripts/blender_render.py scripts/blender_render.py` → only 3 hunks: `--no-overwrite` arg (46–47), `use_overwrite`/skip logic (650–656), `BLENDER_DONE` print (742). Default path (`use_overwrite=True`) is byte-for-byte baseline behaviour. | **PASS** |
| 1.2 | EEVEE (not Cycles/CPU) | `--engine` default `EEVEE` (`blender_render.py:35`); `BLENDER_EEVEE` (`:535`); runner forces `--engine EEVEE` (`run_kaggle.sh:256`); GPU context probe + hard fail, no CPU shortcut (`run_kaggle.sh:176–200`). | **PASS** |
| 1.3 | Samples: default 16, final 6 | `--samples` default `16` (`blender_render.py:36`); runner `SAMPLES="${SAMPLES:-6}"` (`run_kaggle.sh:42`) passed as `--samples "$SAMPLES"` (`:256`). Final = 6. | **PASS** |
| 1.4 | 1080×1920 | `resolution_x/y = 1080/1920` (`blender_render.py:503–504`, scale 1.0 default `:37`); runner `--scale 1.0` (`run_kaggle.sh:257`); plan asserts 1080/1920 (`:82`). | **PASS** |
| 1.5 | 30 fps | `scene.render.fps = 30` (`blender_render.py:506`); runner `FPS=30` (`run_kaggle.sh:42`); final `r_frame_rate == "30/1"` assert (`:344`). | **PASS** |
| 1.6 | JPEG quality | `quality = 95` when `fmt == "JPEG"` (`blender_render.py:509–510`); full render uses `--format JPEG` (`run_kaggle.sh:257,317`). | **PASS** |
| 1.7 | Thin-lens DOF | `cam.data.dof` configured (`blender_render.py:569–574`); enabled per-frame when `cInf > 0.2` with `fstop = 10.5 - cInf` (`:669–674`); `story.dofAt` always returns 3.8–6.5 (`src/scene/story.ts:450–452`), so DOF is on for the whole final. | **PASS** |
| 1.8 | Fog Glow compositor | `CompositorNodeGlare` type `"Fog Glow"`, Medium, threshold 0.95, strength 0.42 (`blender_render.py:296–304`). | **PASS** |
| 1.9 | Outline-FREE default (no `--ink`) | `--ink` is opt-in and off by default (`blender_render.py:32`); runner never passes `--ink` (`run_kaggle.sh:255–257`); `blender_scene.py` builds clean PBR + bmesh only. | **PASS** |
| 1.10 | No quality shortcuts | `--scale 1.0`, EEVEE raytracing on (`use_rt = not args.no_rt`, `blender_render.py:629`; runner does not pass `--no-rt`), JPEG 95, samples 6 final, GPU-only. Only deviation: preview renders PNG instead of JPEG (`run_kaggle.sh:267`) — lossless, not a quality cut. | **PASS** |
| 1.11 | `blender_scene.py` structure | 14 zones `{k: [] for k in range(14)}` (`blender_scene.py:403`), each built (`z0`…`z13`, 14 `zone_objs[...]` calls); `bmesh` multi-part props (`import bmesh:13`, spoked wheels `:182`, I-beam ballast/sleepers `:141`, rotary phone `:274`); per-frame zone culling via `hide_render` (`update_frame`, `:780–789`). No baseline file exists for this module (checked: skill ships none). | **PASS** |
| 1.12 | Python syntax | `python3 -m py_compile scripts/{blender_render,blender_scene,make_audio,validate_plan,dsp,sfx_gen,instruments}.py` → OK. | **PASS** |

---

## 2. Script / plan fidelity

Command: `python3 scripts/validate_plan.py public/plan.json public/audio/words.json`
Result: **37/40 PASS, 0 WARN, 3 FAIL**.

| # | Check | Evidence | Verdict |
|---|-------|----------|---------|
| 2.1 | Validator run | 37/40 (see §6). | **PASS w/ 3 audio-caused FAILs** |
| 2.2 | shots ≤ 12 | 10 shots (`public/plan.json` `shots`), validator 10 passes. | **PASS** |
| 2.3 | avg ≥ 4.5 s | 2270/30/10 = **7.57 s/shot**; min shot 4.83 s (`plan.json` shot 2, 165–310). Validator check 10 passes. | **PASS** |
| 2.4 | First face ≤ 2.5 s | `hero.firstFaceSec = 0.0` (`plan.json` actors); validator check 09 (≤2.8 s) passes. | **PASS** |
| 2.5 | 10–14 zones | Exactly **14** zones, `bl_y = 150*k` (`blender_scene.py:403`, `:750–777`). | **PASS** |
| 2.6 | Planned whip/teleport frames | `"planned": [478, 1088, 1885, 2082]` (`plan.json:16`). Actual mid-shot zone switches at **482, 1088, 1885, 2082** (`blender_scene.py:755,761–777`; `story.lightAt` `:499–510`). 1088/1885/2082 exact; 478 is the 4-frame whip lead-in to the 482 cut. | **PASS (INFO: 478 vs 482)** |
| 2.7 | `lightAt` continuous lighting | `story.lightAt` exists and returns day/golden/interior/night per frame (`story.ts:499–510`); matches shot `light` values and the 4-preset `lightingChanges` (`plan.json`). | **PASS** |
| 2.8 | `landFrames` land on punch words | All 10 shots checked against `words.json` timings; every `punchWords` entry has a hit inside `landFrames ±4f` (e.g. shot 1 `നിങ്ങൾക്കറിയാമോ?` 136–154f vs land 151–165; shot 10 `പറയുന്നു!` 2211–2258f vs land 2254–2270). | **PASS** |
| 2.9 | `blinkFrames` are silence-only | `SILENT_BLINK_CENTERS` (`cards.ts:173–177`) == union of plan actor `blinkFrames`; validator check 29 reports **0 mid-speech blinks**. | **PASS** |
| 2.10 | Flags | `poseSnapNoIdleBounce`, `noBlinkWhileSpeaking`, `noInkCards` true; `lipSyncNarrator` false; `postGrainMax 0.006` ≤ 0.008 (`plan.json` flags; validator 30–36 pass). | **PASS** |
| 2.11 | Packaging | Title 5 words, description >20 chars, 4 hashtags (`plan.json`; validator 39–40 pass). | **PASS** |

---

## 3. Remotion / engine fidelity

| # | Check | Evidence | Verdict |
|---|-------|----------|---------|
| 3.1 | Card box 900×1680, design 600×1120 | `width: 900, height: 1680, designW: 600, designH: 1120` (`src/scene/cards.ts:256–259`). | **PASS** |
| 3.2 | `soleY: 1080`, `heightM: 2.15` | `cleanOpts = { mouthOpen: "auto", soleY: 1080, ... }` (`cards.ts:250`); placement default `heightM = 2.15` (`:294`). | **PASS** |
| 3.3 | 30 fps on-ones `addLivingSeq` | Generator emits one placement per frame, `b = f + 1`, dedups identical consecutive frames (`cards.ts:269–305`). | **PASS** |
| 3.4 | 3-phase `jumpState` | 6f knee-bend anticipation → `yLift`/`hop` arc with take-off stretch → 7f landing catch (`cards.ts:194–213`); exercised at f=1336–1356 (zone 7), 3D `pos[1]` arc (`:808–812`). | **PASS** |
| 3.5 | Grounded run | **N/A** — this story has no running beats; supported modes are `stand/lean/crouch/stroll` (`src/scene/cast.ts:97`), all grounded. Not a defect for this script. | **N/A (PASS)** |
| 3.6 | Facing-aligned hand props | Props carried by actors with explicit `facing` (`stamp`, `facing: -1`, `cards.ts:585–590`; `hammer`, `facing: -1`, `:641–655`); prop types registered in `cast.ts:97`. | **PASS** |
| 3.7 | `mouthOpen: "auto"` | Defaulted for every card (`cards.ts:250`); no override anywhere. | **PASS** |
| 3.8 | `blinkFrames` | See 2.9; `blinkValueAt` uses 4-frame envelope (`cards.ts:170,188–192`). | **PASS** |
| 3.9 | Captions (final burn-in) | `Arial Black`, `98px` (`composite_stage2.mjs:14–15`); `MarginV 530` (`:16`); `PlayResX/Y 1080/1920` (`:146–147`); white `&H00FFFFFF` + black `&H00000000` outline `10` (`Style: Cap`, `:153`). Matches SKILL spec. | **PASS** |
| 3.10 | `CaptionsOverlay.tsx` | Preview/fast-path only: Roboto 700/900, 82px, Malayalam fallback (`src/CaptionsOverlay.tsx`). Not the final caption renderer (final = ASS). | **INFO** |
| 3.11 | Root composition | `MainShort` + `CaptionsOverlay`: 1080×1920, 30 fps, `TOTAL` (`src/Root.tsx:12–17`); `FPS=30`, `TOTAL=2270` (`src/scene/story.ts:1–2`). | **PASS** |
| 3.12 | TypeScript typecheck | **Not run locally** — `node_modules` absent. `run_kaggle.sh:235` runs `npx tsc --noEmit` after install, before card export. | **Not checked** |

---

## 4. Sync audit with `trainmoonnar.mp3`

| # | Check | Evidence | Verdict |
|---|-------|----------|---------|
| 4.1 | Source duration | `ffprobe`: **75.650563 s** (format), 44.1 kHz mono mp3. | **PASS** |
| 4.2 | `TOTAL = 2270` | `plan.json:9`, `words.json` `totalFrames: 2270`, `story.ts:2`; runner asserts 2270 (`run_kaggle.sh:44,81,84`). | **PASS** |
| 4.3 | words inside audio | First word `s=0.07` (≤0.35 lead-in); last word `e=75.26` ≤ 75.650563; monotonic `s ≤ e`; 139 words / 30 lines. Trailing tail 0.39 s (≤1.25). | **PASS** |
| 4.4 | Frame math | `75.6506 × 30 = 2269.518` → **2270** frames. `words.durationSec=75.6506`, `totalFrames=2270`. | **PASS** |
| 4.5 | Audio conversion | `ffmpeg -i trainmoonnar.mp3 -ar 48000 -ac 2 -c:a pcm_s24le public/audio/voice.wav` (`run_kaggle.sh:288`); probe confirms 48 kHz stereo WAV (`voice_probe.wav` = 75.650625 s); `make_audio.py` asserts 48 kHz (`:191`) and reads 24-bit (`dsp.py:318–327`). | **PASS** |
| 4.6 | Mix length | `make_audio.py` n_samples from `voice.wav` (`:197`) → `mix.wav` ≈ 75.6506 s; runner asserts <0.25 s drift (`run_kaggle.sh:304`). | **PASS** |
| 4.7 | **Exactly 2270 output frames** | **FAIL → 2269.** Composite adds `-shortest` (`composite_stage2.mjs:205`) with video 2270f = 75.6667 s vs audio 75.6506 s (0.0161 s short). Reproduced twice with ffmpeg: 1.00 s video + 0.98 s audio `-shortest` → **29 frames**; 75.6667 s video (2270f) + 75.650563 s audio → **2269 frames, duration 75.650567 s**. Runner now prints `WARNING: 2269 frames (expected 2270) — mux trimmed one frame at -shortest` (`run_kaggle.sh:347–350`) instead of dying. | **FAIL** |

---

## 5. Kaggle runner / deliverable

| # | Check | Evidence | Verdict |
|---|-------|----------|---------|
| 5.1 | Runner exists, end-to-end | `run_kaggle.sh` present (added during audit); order: env sanity → apt/ffmpeg/font → Blender 5.2.0 → GPU probe → Node/Remotion → `tsc` + `export-cards` → preview/full → audio → composite → `short_qa`. | **PASS** |
| 5.2 | 2270-frame camPath | `build_cards` asserts `len(camPath) == 2270` (`run_kaggle.sh:246`); `export-cards.mjs:83–113` emits one entry per `story.TOTAL`. | **PASS** |
| 5.3 | Full frame count pre-composite | asserts 2270 `frame_*.jpg` (`run_kaggle.sh:321`). | **PASS** |
| 5.4 | Captions source of truth | Composite loads `EMPHASIS_WORDS`, `UPPERCASE_CAPTIONS`, `FLASH_AT` from `CaptionsOverlay.tsx`/`story.ts` (`composite_stage2.mjs:39–64`); `--yellow-emphasis` not passed → pure white. | **PASS** |
| 5.5 | Flash consistency | Render exposure flash from `camPath.flash` (`blender_render.py:679–680`) + composite white box at `FLASH_AT=165` (`composite_stage2.mjs:174–177`); `plan.flash=[165,169]`, `story.FLASH_AT=165`. | **PASS** |
| 5.6 | Preview gate covers every zone & animated prop | Defaults `PREVIEW_FRAMES=45,400,780,2180` = **4 frames** (`run_kaggle.sh:41,267`), hitting zones 0, 2, 4, 13 only. SKILL step 3 requires inspecting **every zone and animated prop** before the full render. 10/14 zones and most props (zones 1,3,5–12: cutaway, office, ridge, monorail, balance, laugh, loco, ropeway, flood, overgrown track, Tata office, bridge) are never previewed. | **FAIL (process)** |
| 5.7 | Caption font availability | Kaggle aliases `Arial Black` → `Liberation Sans` (`run_kaggle.sh:137–144`); ASS still requests Arial Black, but the substituted face is lighter than Arial Black. | **WARN (low)** |
| 5.8 | QA | `short_qa.py` invoked (`run_kaggle.sh:354`), identical to skill script; produces specs/loudness/black-freeze/contact sheets. | **PASS** |
| 5.9 | Output path | `OUT_MP4=/kaggle/working/final_reel.mp4` (`run_kaggle.sh:35`); composite `--out` (`:332`). | **PASS** |

---

## 6. The three validator FAILs — root cause

All three are caused by the **fixed user mp3 timing**, not by generator error.

| FAIL | Measured | Skill threshold | Cause / evidence | Verdict |
|------|----------|-----------------|------------------|---------|
| `02_duration_range` | 75.65 s | 35–72 s (`validate_plan.py:72–73`) | mp3 is exactly 75.650563 s and must not be altered. The plan correctly fills 2270 frames. | **Accept (audio-fixed)** |
| `03_word_rate` | 1.85 w/s | 3.2–4.35 (`:77–78`) | 139 Malayalam words over `75.26 − 0.07 = 75.19 s` active speech = 1.849. Malayalam narration is inherently slower than the English TTS target; token count is not under-counted enough to explain the gap. | **Accept (audio-fixed)** |
| `05_max_gap_silence` | 0.780 s | ≤0.42 s (`:85`) | Gap is word 17→18 (`കഥയാണിത്!` e=9.93 → `1902-ലാണ്` s=10.71). `ffmpeg silencedetect=-32dB:d=0.45` on the actual mp3 finds silence **9.939206–10.710884 = 0.7717 s** at exactly that spot. Other long gaps similarly match real silences (20.16–20.84 = 0.670 s; 5.13–5.75 = 0.585 s). | **Accept (audio-fixed)** |

No plan/generator edit can fix these without re-recording or time-compressing the locked narration. They should be recorded as an approved deviation, not "fixed" by changing `words.json`.

---

## 7. Real defects (severity)

1. **HIGH — final mux is 2269 frames, not 2270.** `composite_stage2.mjs:205` uses `-shortest`; `mix.wav` is 75.6506 s while 2270 frames = 75.6667 s (0.0161 s longer). Reproduced: 2270f + 75.650563 s audio → **2269 frames / 75.650567 s**. This violates the explicit 2270-frame requirement. `run_kaggle.sh:347–350` now only warns. Fix: pad the audio tail to 2270/30 (e.g. `-af apad -t 75.666667` or append ~774 samples) **or** drop `-shortest` (video defines length; last 16 ms silent). *Not fixed by this audit.*
2. **MEDIUM — preview gate is 4 stills, not every zone.** `run_kaggle.sh:41,267` previews frames 45/400/780/2180 (zones 0/2/4/13), leaving 10 of 14 zones and most animated props uninspected before the expensive full render — a direct deviation from SKILL step 3. Fix: `PREVIEW_FRAMES` covering all 14 zones plus wheel/steam/ropeway/flood/lightning frames.
3. **LOW — `planned` 478 vs actual switch 482.** `plan.json:16` lists 478; `blender_scene.zone_for_frame` / `story.lightAt` switch at 482 (`blender_scene.py:755`, `story.ts:478–500`). Likely the intended 4-frame whip lead; document it or align the number.
4. **LOW — caption font fallback.** `run_kaggle.sh:137–144` maps Arial Black → Liberation Sans on Kaggle; captions will be lighter than Arial Black. Consider bundling Archivo Black / Anton (free, heavier, metric-close) for the burn-in.
5. **INFO — `run_kaggle.sh` / `blender_render.py` were edited during this audit.** The `--no-overwrite` implementation adds `USE_OVERWRITE` env handling and a `BLENDER_DONE` line beyond the bare flag; default overwrite behaviour is unchanged, so baseline fidelity still holds.

---

## 8. Not checked / limitations

- **TypeScript typecheck and card export** were not executed locally (`node_modules` absent). `run_kaggle.sh:235–237` runs `npx tsc --noEmit` then `export-cards.mjs`; a Kaggle run is required to confirm clean TS.
- **Blender 5.2 render** was not executed (no Blender / GPU here). Render settings were verified statically against the baseline and the runner arguments. The `BLENDER_EEVEE` engine identifier matches the skill baseline but should be confirmed by the preview gate on Kaggle 5.2.0.
- **Actual mp3→wav→mix** was measured on a temp copy (`/data/.../tmp/opencode/voice_probe.wav`), not written into the project; `public/audio/voice.wav` / `mix.wav` remain absent (gitignored) until the runner executes.
- The **3 validator FAILs** are reported as accepted audio-driven deviations; they are not cleared.

---

## 9. Addendum after fixes — re-verified 2026-12-12 23:25 (fixer)

Director's fixes re-checked against the files as they stand now. No project code edited by me; only this section added.

| Defect | Change found in code | Independent evidence | New verdict |
|---|---|---|---|
| **HIGH — 2269 frames** | `run_kaggle.sh:327–346` pads the narration before mastering: `exact_dur = 2270/30 = 75.666667`, `ffmpeg -af "apad=whole_dur=$exact_dur" -t "$exact_dur" … pcm_s24le voice.wav`, then asserts `duration_ts == TOTAL_FRAMES*48000/FPS` (= 3,632,000) and the same after `make_audio.py` for `mix.wav`. Comment `:329–330` states the intent. | **Reproduced locally with real ffmpeg: 75.650563 s WAV → apad/-t → `duration_ts=3632000`, duration `75.666667 s`; muxed against a real 2270-frame 30 fps video with `-shortest` → `nb_read_frames=2270`, duration `75.666667 s`.** The prior 2269-frame trim is gone. | **CLEARED** |
| **MEDIUM — preview gate** | `run_preview` unchanged (4 stills, `PREVIEW_FRAMES=45,400,780,2180`, `:44,290–307`), as the user explicitly requires; `run_zone_preview` added (`:311–322`, 14 frames `80,240,400,545,735,970,1120,1290,1520,1685,1820,1930,2030,2150`) and wired to `ZONE_PREVIEW=1` in `main` (`:424–425`). | Zone still list checked against `zone_for_frame` (`blender_scene.py:750–775`): every frame falls in the intended zone 0…13, all 14 covered, none doubled. Assertions: `-eq 4` for the default gate, `-eq 14` for zones. `bash -n run_kaggle.sh` OK. | **RESOLVED by explicit user instruction; full-skill gate available on request** |
| **LOW — 478 vs 482** | `plan.json:16` still `"planned": [478, 1088, 1885, 2082]`; `story.ts` cut at `f: 482` (`:150–151`) with the last pre-cut camera key at `f: 475, dur: 7` (`:140`); `zone_for_frame` switches at `<482` (`blender_scene.py:755`). | **478 does not exist anywhere in code** — no camera key, no zone switch, no cut. It is not the shipped whip lead-in; the 4-frame offset only matches the other three entries on 1088/1885/2082 (all exact cuts). | **LOW, still open (bookkeeping only — no runtime effect). Recommend `[482,1088,1885,2082]`; if a whip lead at 478 is actually wanted, it needs a real camera key there, which is not present.** |
| **LOW — caption font** | `CAPTION_FONT` documented (`:21`) and passed through `--font "${CAPTION_FONT:-Arial Black}"` (`:370`); `composite_stage2.mjs:30` already accepts `--font` and writes it into the ASS `Style: Cap,<font>` (`:153`). Arial Black → Liberation Sans alias + WARN kept (`:137–160`). | End-to-end path is real (no dead flag), `node` arg parser confirmed. | **MITIGATED (opt-in). Residual LOW: `ensure_caption_font` only probes "Arial Black" — a custom `CAPTION_FONT` that isn't installed fails silently to a libass fallback; a `fc-match` check on the chosen name would close it.** |

### Sections 1–5 status after fixes

- **§1 render fidelity — unchanged, PASS** (11/12 static PASS; `py_compile` all scripts still OK).
- **§2 script/plan — PASS** except the 478 entry (2.6) noted above; validator still 37/40 with the same three audio-driven FAILs which remain **accepted deviations**, not cleared.
- **§3 Remotion/engine — PASS**; 3.12 (`tsc --noEmit` + card export) still **not executable here** (no `node_modules`); stays a Kaggle-run confirmation, not a known failure.
- **§4 sync — 4.7 now PASS** per evidence above; the rest unchanged. Note the deliberate consequence: the delivered audio runs to 75.6667 s, i.e. 16 ms of tail silence after the narration — intended, and inside the composite duration tolerance (`abs(dur-75.6506) < 0.15`).
- **§5 runner — 5.6 resolved as above, 5.7 mitigated**; nothing else in §5 regressed. Residual: with defaults, a full render still shows only 4 stills unless `ZONE_PREVIEW=1` is set before `PREVIEW_ONLY=0`, so SKILL step 3 compliance is opt-in by design.

**Updated overall verdict: no HIGH or blocking defects remain. Only the LOW 478 bookkeeping entry is open, plus two documentation-level residuals (custom `CAPTION_FONT` existence check; opt-in zone gate).**
