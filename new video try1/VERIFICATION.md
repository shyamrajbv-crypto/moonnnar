# Director verification log — 2026-12-12

Independent checks run on this working copy (Android/Termux host, Node 26.13.1, ffmpeg 9.1).
Complements `AUDIT_REPORT.md` (fixer). Nothing here replaces the skill baseline; it records
what could be proven locally versus what must be confirmed on Kaggle.

## 1. TypeScript / bundling (Stage-1 engine)

| Check | Command | Result |
|---|---|---|
| Typecheck | `node node_modules/typescript/bin/tsc --noEmit` | **exit 0**, no diagnostics (typescript 5.9.3, 269 packages installed) |
| Bundle `src/scene/cards.ts` + `src/scene/story.ts` | `esbuild --bundle --platform=node` | **OK**, 82 KB / 14 KB |

`npx tsc --noEmit` cannot be used verbatim on the Android host (`node_modules/.bin/tsc`
is not executable there); on Kaggle it runs normally via `run_kaggle.sh`.

## 2. Story / camera path (2270 frames)

| Check | Result |
|---|---|
| `story.TOTAL` / `FPS` / `FLASH_AT` | **2270 / 30 / 165** |
| `camAt(shot, f)` for f = 0…2269 | **2270/2270 finite** pos, look, fov, roll |
| fov range | **38.0 – 47.0** (skill: vertical 38–48°) |
| `dofAt(f).cInf` max | **6.5** → thin-lens DOF active all film |
| `lightAt(f)` presets | **day, golden, interior, night** (all four) |
| `flashLevelAt(165)` | 0.3827 (flash beat present) |

## 3. Card export (Stage-1 sprite atlas)

`export-cards.mjs` needs Chromium; `@remotion/renderer` refuses `process.platform === "android"`,
so the PNG export itself must run on Kaggle. The data layer was verified directly from the bundle:

| Check | Result |
|---|---|
| Total export specs | **458** (444 actor/pen-drawn + 14 canvas FX/signs) |
| Actor cards | **425** at `900x1680`, `designW 600 × designH 1120` (all of them) |
| Actor placements | **844**, every one `heightM: 2.15`, spans **0 → 2270**, no zero/negative ranges |
| Total placements | **1231** |
| First hero card | begins at **frame 2** (0.07 s) — face well inside the 2.5 s rule |
| All placement frames | strictly increasing, cover every shot boundary |

## 4. Audio (trainmoonnar.mp3 → voice → mix)

| Check | Result |
|---|---|
| Source mp3 | **75.650563 s**, 44.1 kHz mono, 129.8 kbps |
| Padded voice.wav (16 ms tail) | `duration_ts = 3,632,000` samples @48 kHz stereo 24-bit = **75.666667 s = exactly 2270 frames** |
| `make_audio.py` | mix.wav **3,632,000 samples**, **I = -15.00 LUFS**, **TP = -1.20 dBTP**, **LRA 2.3 LU** |
| Words | 139 words / 30 lines, monotonic, last word ends **75.26 s** |

## 5. Composite / mux (end-to-end, real ffmpeg)

2270 placeholder frames (1080x1920) + real `mix.wav`, run through
`composite_stage2.mjs` exactly as `run_kaggle.sh` invokes it:

```
1080x1920 @ 30/1  frames=2270  duration=75.666667s
audio: aac 48000 Hz 2ch
```

This is the proof that the earlier 2269-frame `-shortest` trim is gone.

`short_qa.py` also ran end-to-end: SPECS / LOUDNESS / SILENCES / MOTION / PER-SHOT sections
plus contact sheets, no crash (the `planned` ints were normalised into `[f, f]` pairs in
`/kaggle/working/qa_meta.json`).

## 6. Preview gate frames

Default 4 stills → `/kaggle/working/previews/`:

| Frame | Zone | Moment |
|---|---|---|
| 45 | 0 — Munnar tea hills + buried 1902? rail | hero face + "1902? MUNNAR RAIL?" sign (day) |
| 400 | 2 — 1902 British survey office | 5-cast ensemble, interior tungsten |
| 780 | 4 — Bullock-drawn Ewing monorail | animated open-spoked wheels on I-beam track (day) |
| 2180 | 13 — Top Station ruins | golden sunset finale |

`ZONE_PREVIEW=1` adds 14 stills (80, 240, 400, 545, 735, 970, 1120, 1290, 1520, 1685, 1820,
1930, 2030, 2150) — verified to land in zones 0…13 exactly once each.

## 7. What still needs a Kaggle run

- Real Blender 5.2.0 EEVEE GPU render (no Blender binary on this host). All settings were
  diffed against the skill baseline: EEVEE, samples 6, 1080x1920, 30 fps, JPEG q95, DOF,
  Fog Glow, outline-FREE, `--scale 1.0` — no shortcuts.
- Chromium card export (`export-cards.mjs`) and `npx tsc --noEmit` on Linux x64.
- `short_qa.py` visual review of the real frames (contact sheets).
