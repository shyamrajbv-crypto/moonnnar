# Run this Short on Kaggle GPU

Repo: **https://github.com/shyamrajbv-crypto/moonnnar**

Project folder in repo: `new video try1/`

## 1. Notebook setup

1. Create a Kaggle Notebook → **File → Import Notebook → GitHub** (or just open a blank notebook).
2. Right panel → **Settings**:
   - **Accelerator: GPU T4 x2** (P100 also works) — required for Blender EEVEE.
   - **Internet: On** — needed to download Blender 5.2.0, Node/Chromium, and fonts.
3. Paste this in a cell:

```bash
!git clone https://github.com/shyamrajbv-crypto/moonnnar.git /kaggle/working/moonnnar
%cd "/kaggle/working/moonnnar/new video try1"
```

## 2. Preview gate (cheap, run this first)

```bash
!PREVIEW_ONLY=1 bash run_kaggle.sh
```

Renders 4 key stills (frames 45, 400, 780, 2180) to `/kaggle/working/previews/`
as lossless 1080x1920 PNGs. Inspect them in the notebook file browser.

Optional stricter gate (skill requires every zone inspected):

```bash
!PREVIEW_ONLY=1 ZONE_PREVIEW=1 bash run_kaggle.sh
```

→ 14 zone stills in `/kaggle/working/previews/zones/`.

## 3. Full render

```bash
!PREVIEW_ONLY=0 bash run_kaggle.sh
```

- renders all **2270 frames** at 1080x1920 / 30 fps with `use_overwrite = False`
  (existing frames in `/kaggle/working/blender_frames/` are kept, so a re-run resumes),
- builds the audio bed from `trainmoonnar.mp3` (75.650563 s) → `voice.wav` →
  `make_audio.py` → `mix.wav` at -15.0 LUFS / -1.2 dBTP,
- burns the captions (Arial Black 98px, white, 10px black outline, MarginV 530),
- writes **`/kaggle/working/final_reel.mp4`** (2270 frames, 75.666667 s).

QA report + contact sheets land in `/kaggle/working/qa_report/`.

## 4. Useful environment variables

| Variable | Default | Meaning |
|---|---|---|
| `PREVIEW_ONLY` | `1` | `1` = 4 stills only, `0` = full render + composite |
| `PREVIEW_FRAMES` | `45,400,780,2180` | frames for the 4-still gate |
| `ZONE_PREVIEW` | `0` | `1` = also render 14 zone stills |
| `SAMPLES` | `6` | EEVEE samples (skill spec) |
| `FRAMES_DIR` | `/kaggle/working/blender_frames` | JPEG frame cache (resume-safe) |
| `RENDER_RANGE` | – | e.g. `1200-1240` to re-render only a patch |
| `AUDIO_SOURCE` | `mix` | `narration` = raw mp3 only (no SFX/score) |
| `CAPTION_FONT` | `Arial Black` | caption family passed to libass |
| `SKIP_INSTALL` | `0` | `1` = reuse Blender/Node already in this session |

## 5. Notes

- Toolchains (Blender 5.2.0, Node 22, static FFmpeg if needed) install into
  `/tmp/munnar_tools`, so they do **not** consume the 20 GB output quota.
- Blender EEVEE needs a real GPU context; the runner probes headless EGL →
  OpenGL → Vulkan → Xvfb/GLX and **fails loudly** rather than silently
  switching to CPU or lowering samples.
- Captions request `Arial Black`; if the licensed font is absent on the image,
  fontconfig substitutes metric-compatible Liberation Sans Bold (the ASS file
  still says Arial Black). Set `CAPTION_FONT=Archivo Black` to override.
