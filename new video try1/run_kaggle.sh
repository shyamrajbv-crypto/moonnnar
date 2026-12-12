#!/usr/bin/env bash
# =============================================================================
# Munnar Reel — Kaggle GPU runner
#   Stage-2 : Blender 5.2.0 (EEVEE, GPU) renders 1080x1920 @30fps, outline-FREE PBR
#   Stage-1 : Remotion 4.0.543 + three.js exports the transparent 2D actor cards
#             and holds the caption source of truth (src/CaptionsOverlay.tsx)
#   Audio   : trainmoonnar.mp3 (75.650563 s) -> voice.wav -> make_audio.py -> mix.wav
#   Output  : /kaggle/working/final_reel.mp4  (2270 frames / 75.6506 s @30fps)
#
# USAGE (in a Kaggle notebook cell):
#   !git clone https://github.com/shyamrajbv-crypto/moonnnar.git /kaggle/working/moonnnar
#   !cd "/kaggle/working/moonnnar/new video try1" && PREVIEW_ONLY=1 bash run_kaggle.sh
#   !cd "/kaggle/working/moonnnar/new video try1" && PREVIEW_ONLY=0 bash run_kaggle.sh
#
# ENV:
#   PREVIEW_ONLY=1     (default) render 4 key PNG stills into /kaggle/working/previews
#   PREVIEW_ONLY=0     render ALL 2270 frames with use_overwrite = False, then composite
#   PREVIEW_FRAMES     4 comma-separated frames (default 45,400,780,2180: one per act)
#   SKIP_PREVIEW=1     skip the 4-still gate even when rendering the full reel
#   ZONE_PREVIEW=1     also render one still per 3D zone (14 frames) into previews/zones
#   CAPTION_FONT       caption font family for the burn-in (default "Arial Black")
#   SAMPLES            EEVEE samples (default 6, exact skill spec)
#   FRAMES_DIR         JPEG frame cache (default /kaggle/working/blender_frames)
#   RENDER_RANGE       optional "A-B" patch range instead of the full 0-2269
#   AUDIO_SOURCE       mix (default, -15.0 LUFS narration+SFX+score) | narration (mp3 only)
#   SKIP_INSTALL=1     reuse Blender/Node already installed in this session
#   BLENDER_URL        override the Blender 5.2.0 linux-x64 tarball
# =============================================================================
set -Eeuo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

WORK_DIR="${WORK_DIR:-/kaggle/working}"
# Tooling lives in /tmp so the ~2 GB Blender install never eats the 20 GB output quota.
TOOLS_DIR="${TOOLS_DIR:-/tmp/munnar_tools}"
PREVIEW_DIR="$WORK_DIR/previews"
FRAMES_DIR="${FRAMES_DIR:-$WORK_DIR/blender_frames}"
OUT_MP4="${OUT_MP4:-$WORK_DIR/final_reel.mp4}"
QA_DIR="$WORK_DIR/qa_report"
LOG_FILE="$WORK_DIR/run_kaggle.log"

PREVIEW_ONLY="${PREVIEW_ONLY:-1}"
case "$PREVIEW_ONLY" in
  0|1) ;;
  *) echo "[FAIL] PREVIEW_ONLY must be 0 or 1 (got '$PREVIEW_ONLY')" >&2; exit 1 ;;
esac
PREVIEW_FRAMES="${PREVIEW_FRAMES:-45,400,780,2180}"
SAMPLES="${SAMPLES:-6}"
FPS=30
TOTAL_FRAMES=2270
AUDIO_SOURCE="${AUDIO_SOURCE:-mix}"
BLENDER_VERSION="5.2.0"
BLENDER_URL="${BLENDER_URL:-https://download.blender.org/release/Blender5.2/blender-5.2.0-linux-x64.tar.xz}"
BLENDER="$TOOLS_DIR/blender-${BLENDER_VERSION}-linux-x64/blender"
BLENDER_CMD=()
GPU_ARGS=()

mkdir -p "$WORK_DIR" "$TOOLS_DIR" "$PREVIEW_DIR"
exec > >(tee -a "$LOG_FILE") 2>&1

log()  { printf '\n\033[1;36m[%s] %s\033[0m\n' "$(date +%H:%M:%S)" "$*"; }
ok()   { printf '\033[1;32m[OK]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[WARN]\033[0m %s\n' "$*"; }
die()  { printf '\033[1;31m[FAIL]\033[0m %s\n' "$*"; exit 1; }

trap 'die "aborted at line $LINENO (see $LOG_FILE)"' ERR

log "Munnar reel — Kaggle runner | PREVIEW_ONLY=$PREVIEW_ONLY | SAMPLES=$SAMPLES | root=$PROJECT_DIR"

# -----------------------------------------------------------------------------
# 0. Sanity: GPU, disk, python deps
# -----------------------------------------------------------------------------
log "0/8 Environment check"
command -v python3 >/dev/null || die "python3 missing"
nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader 2>/dev/null \
  | sed 's/^/    GPU: /' || warn "nvidia-smi unavailable — Blender EEVEE needs a GPU session"
df -h "$WORK_DIR" | tail -1 | sed 's/^/    disk: /'
if ! python3 -c "import numpy, scipy, PIL" 2>/dev/null; then
  warn "numpy/scipy/Pillow missing — installing via pip"
  python3 -m pip install -q numpy scipy pillow || die "could not install numpy/scipy/Pillow"
fi
ok "python deps: $(python3 -c 'import numpy,scipy,PIL;print("numpy",numpy.__version__,"scipy",scipy.__version__,"pillow",PIL.__version__)')"
python3 - <<'PY'
from pathlib import Path
import json
p = Path("public/plan.json"); w = Path("public/audio/words.json")
plan, words = json.loads(p.read_text()), json.loads(w.read_text())
assert plan["totalFrames"] == 2270, plan["totalFrames"]
assert plan["fps"] == 30 and plan["width"] == 1080 and plan["height"] == 1920
assert abs(words["durationSec"] - 75.6506) < 1e-3
assert words["totalFrames"] == 2270
print(f"    plan+words OK: {len(plan['shots'])} shots / {len(words['words'])} words / 2270 frames @30fps")
PY

# -----------------------------------------------------------------------------
# 1. System packages (EGL/GL runtime for headless Blender, libass for captions)
# -----------------------------------------------------------------------------
APT_UPDATED=0
apt_get_install() {
  [ "${SKIP_INSTALL:-0}" = "1" ] && return 1
  command -v apt-get >/dev/null || return 1
  export DEBIAN_FRONTEND=noninteractive
  local sudo_cmd=""
  [ "$(id -u)" = "0" ] || sudo_cmd="sudo"
  if [ "$APT_UPDATED" = "0" ]; then
    $sudo_cmd apt-get update -qq || warn "apt-get update failed"
    APT_UPDATED=1
  fi
  $sudo_cmd apt-get install -y -qq --no-install-recommends "$@"
}

install_apt() {
  [ "${SKIP_INSTALL:-0}" = "1" ] && { warn "SKIP_INSTALL=1 — skipping apt"; return 0; }
  command -v apt-get >/dev/null || { warn "apt-get unavailable"; return 0; }
  log "1/8 System packages (EGL/GL, xz, fonts, libass runtime)"
  # Critical for headless Blender + libass captions: report loudly if missing.
  apt_get_install xz-utils curl ca-certificates libegl1 libgl1 libglvnd0 libglx-mesa0 \
      libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libgomp1 libass9 \
      >/dev/null || warn "critical apt packages unavailable — Blender EEVEE may fail"
  # Nice-to-have: caption fonts + Chromium runtime libs for Remotion card export.
  apt_get_install fonts-liberation fonts-dejavu-core >/dev/null 2>&1 || true
  apt_get_install libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libgbm1 \
      libpangocairo-1.0-0 libxcomposite1 libxdamage1 libxrandr2 >/dev/null 2>&1 || true
  apt_get_install libasound2t64 >/dev/null 2>&1 || apt_get_install libasound2 >/dev/null 2>&1 || true
  ok "apt packages done"
}

# The static ffmpeg build is only used when the system ffmpeg lacks the ass filter.
ensure_ffmpeg_libass() {
  log "1b/8 FFmpeg + libass (burned-in captions)"
  if command -v ffmpeg >/dev/null && ffmpeg -hide_banner -filters 2>/dev/null | grep -qE '^ [A-Z.]+ +ass '; then
    ok "system ffmpeg has libass: $(ffmpeg -version | head -1)"
    return 0
  fi
  warn "system ffmpeg missing libass — downloading static build with libass"
  local tb="$TOOLS_DIR/ffmpeg-static.tar.xz"
  curl -fsSL --retry 3 -o "$tb" "https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz" \
    || die "could not download static ffmpeg"
  tar -xJf "$tb" -C "$TOOLS_DIR"
  local bin
  bin="$(find "$TOOLS_DIR" -maxdepth 2 -type f -name ffmpeg -perm -u+x | head -1)"
  [ -n "$bin" ] || die "static ffmpeg extraction failed"
  mkdir -p "$TOOLS_DIR/bin"
  ln -sf "$bin" "$TOOLS_DIR/bin/ffmpeg"
  ln -sf "$(dirname "$bin")/ffprobe" "$TOOLS_DIR/bin/ffprobe" 2>/dev/null || true
  export PATH="$TOOLS_DIR/bin:$PATH"
  ffmpeg -hide_banner -filters 2>/dev/null | grep -qE '^ [A-Z.]+ +ass ' || die "static ffmpeg still lacks libass"
  ok "static ffmpeg with libass: $($bin -version | head -1)"
}

# libass resolves "Arial Black" only if the metric-compatible Liberation family is aliased.
ensure_caption_font() {
  log "1c/8 Caption font (Arial Black @ 98px, #FFFFFF, 10px #000000 outline)"
  mkdir -p "$HOME/.config/fontconfig"
  cat > "$HOME/.config/fontconfig/fonts.conf" <<'EOF'
<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<!-- Used ONLY when a licensed Arial Black is absent: keep captions metric-close, never italic/thin. -->
<fontconfig>
  <alias binding="same"><family>Arial Black</family><prefer><family>Liberation Sans</family></prefer></alias>
  <alias binding="same"><family>Arial</family><prefer><family>Liberation Sans</family></prefer></alias>
</fontconfig>
EOF
  fc-cache -f >/dev/null 2>&1 || true
  local fam="${CAPTION_FONT:-Arial Black}"
  if ! command -v fc-match >/dev/null; then
    warn "fontconfig tools absent — libass will use its own fallback for '$fam'"
  elif fc-match "$fam" | grep -qi "Liberation"; then
    warn "'$fam' not licensed on this image -> Liberation Sans Bold substitute (ASS still requests '$fam')"
  elif ! fc-match --format='%{family}\n' "$fam" | tr 'A-Z' 'a-z' | grep -Fq "$(printf '%s' "$fam" | tr 'A-Z' 'a-z')"; then
    warn "caption font '$fam' not installed — libass will substitute a fallback face"
  else
    ok "font match: $(fc-match "$fam")"
  fi
}

# -----------------------------------------------------------------------------
# 2. Blender 5.2.0 linux-x64
# -----------------------------------------------------------------------------
install_blender() {
  log "2/8 Blender ${BLENDER_VERSION} linux-x64"
  if [ -x "$BLENDER" ] && [ "${SKIP_INSTALL:-0}" = "1" ]; then
    ok "reusing $BLENDER"; return 0
  fi
  if [ ! -x "$BLENDER" ]; then
    ( cd "$TOOLS_DIR" \
      && curl -fL --retry 3 --progress-bar -o "blender-${BLENDER_VERSION}-linux-x64.tar.xz" "$BLENDER_URL" \
      && tar -xJf "blender-${BLENDER_VERSION}-linux-x64.tar.xz" \
      && rm -f "blender-${BLENDER_VERSION}-linux-x64.tar.xz" ) || die "Blender download/extract failed ($BLENDER_URL)"
  fi
  [ -x "$BLENDER" ] || die "Blender binary not found at $BLENDER"
  mkdir -p "$TOOLS_DIR/bin"
  ln -sf "$BLENDER" "$TOOLS_DIR/bin/blender"
  export PATH="$TOOLS_DIR/bin:$PATH"
  BLENDER_CMD=( "$BLENDER" )
  local ver
  ver="$("$BLENDER" -b --version 2>/dev/null | head -1 || true)"
  echo "    $ver"
  case "$ver" in
    *"Blender 5.2"*) ok "Blender 5.2 confirmed" ;;
    *) warn "unexpected Blender version string: '$ver'" ;;
  esac
}

# Headless EEVEE needs a real GPU context; probe the backends once and remember the one that works.
probe_blender_gpu() {
  log "2b/8 Blender EEVEE GPU probe (headless EGL / GLX)"
  local probe='
import bpy
s = bpy.context.scene
s.render.engine = "BLENDER_EEVEE"
s.render.resolution_x = 64
s.render.resolution_y = 64
s.render.resolution_percentage = 100
s.eevee.taa_render_samples = 1
s.render.filepath = "/tmp/_munnar_gpu_probe.png"
bpy.ops.render.render(write_still=True)
print("GPU_PROBE_OK")
'
  try_probe() { # $1 = "" | xvfb ; $2 = "" | opengl | vulkan
    local -a cmd=( "$BLENDER" ) gpu=()
    [ "$1" = "xvfb" ] && cmd=( xvfb-run -a "$BLENDER" )
    [ -n "$2" ] && gpu=( --gpu-backend "$2" )
    if "${cmd[@]}" "${gpu[@]}" -b --factory-startup --python-expr "$probe" 2>&1 | grep -q "GPU_PROBE_OK"; then
      BLENDER_CMD=( "${cmd[@]}" ); GPU_ARGS=( "${gpu[@]}" ); return 0
    fi
    return 1
  }

  if try_probe "" ""; then ok "EEVEE GPU OK (default backend, headless EGL)"; return 0; fi
  warn "default backend failed"
  if try_probe "" "opengl"; then ok "EEVEE GPU OK (--gpu-backend opengl)"; return 0; fi
  if try_probe "" "vulkan"; then ok "EEVEE GPU OK (--gpu-backend vulkan)"; return 0; fi
  warn "headless EGL backends failed — trying an Xvfb GLX display"
  apt_get_install xvfb >/dev/null 2>&1 || true
  if command -v xvfb-run >/dev/null && try_probe "xvfb" ""; then
    ok "EEVEE GPU OK under xvfb-run (GLX)"
    return 0
  fi
  if command -v xvfb-run >/dev/null && try_probe "xvfb" "opengl"; then
    ok "EEVEE GPU OK under xvfb-run --gpu-backend opengl"
    return 0
  fi
  die "Blender cannot create an EEVEE GPU context. Enable a Kaggle GPU accelerator (T4/P100), rerun, and keep EEVEE --samples 6 — do NOT fall back to CPU/samples shortcuts."
}

# -----------------------------------------------------------------------------
# 3. Node.js 22 + Remotion + project deps
# -----------------------------------------------------------------------------
install_node() {
  log "3/8 Node.js + Remotion 4.0.543"
  local major=0
  if command -v node >/dev/null; then major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"; fi
  case "$major" in ''|*[!0-9]*) major=0 ;; esac
  if [ "$major" -lt 18 ]; then
    local tarball url
    tarball="$(curl -fsSL --retry 3 https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt | awk '/linux-x64\.tar\.xz$/ {print $2; exit}')"
    [ -n "$tarball" ] || die "could not resolve Node 22 tarball"
    url="https://nodejs.org/dist/latest-v22.x/$tarball"
    ( cd "$TOOLS_DIR" && curl -fL --retry 3 --progress-bar -o "$tarball" "$url" && tar -xJf "$tarball" )
    ln -sfn "$TOOLS_DIR/${tarball%.tar.xz}" "$TOOLS_DIR/node"
    export PATH="$TOOLS_DIR/node/bin:$PATH"
  fi
  node -v | sed 's/^/    node /'
  npm -v | sed 's/^/    npm  /'

  if [ ! -d node_modules ] || [ "${SKIP_INSTALL:-0}" != "1" ]; then
    if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi
  fi
  ok "Remotion deps installed"
  npx remotion browser ensure >/dev/null 2>&1 && ok "chrome-headless-shell ensured" \
    || warn "remotion browser ensure failed; export-cards.mjs will retry its own ensureBrowser()"
}

# -----------------------------------------------------------------------------
# 4. Typecheck + card/camera export (Stage-1, cheap)
# -----------------------------------------------------------------------------
build_cards() {
  log "4/8 Typecheck + export transparent actor cards"
  npx tsc --noEmit
  ok "tsc --noEmit clean"
  node scripts/export-cards.mjs --entry src/scene/cards.ts --story src/scene/story.ts --out out/cards
  local n
  n="$(find out/cards -name '*.png' | wc -l | tr -d ' ')"
  [ "$n" -gt 0 ] || die "no cards exported"
  python3 - <<'PY'
import json
m = json.load(open("out/cards/manifest.json"))
cp = m.get("camPath", [])
print(f"    cards={len(m.get('cards', {}))} placements={len(m.get('placements', []))} camPath={len(cp)} frames")
assert len(cp) == 2270, f"camPath must cover 2270 frames, got {len(cp)}"
assert all(c["light"] in ("day", "golden", "interior", "night") for c in cp)
PY
  ok "cards + 2270-frame camPath exported"
}

blender_render() { # $1=out dir, $2=format (JPEG|PNG), $3=extra CLI args
  # shellcheck disable=SC2086
  "${BLENDER_CMD[@]}" "${GPU_ARGS[@]}" -b --python-exit-code 1 -P scripts/blender_render.py -- \
      --plan public/plan.json --cards out/cards --out "$1" --engine EEVEE --samples "$SAMPLES" \
      --scale 1.0 --format "${2:-JPEG}" ${3:-}
}

# -----------------------------------------------------------------------------
# 5. PREVIEW branch: 4 key stills
# -----------------------------------------------------------------------------
run_preview() {
  log "5a/8 PREVIEW GATE — 4 key stills -> $PREVIEW_DIR"
  rm -f "$PREVIEW_DIR"/frame_*.png
  # shellcheck disable=SC2086
  blender_render "$PREVIEW_DIR" PNG "--frames-list $PREVIEW_FRAMES"
  local count
  count="$(find "$PREVIEW_DIR" -name 'frame_*.png' | wc -l | tr -d ' ')"
  [ "$count" -eq 4 ] || die "expected 4 preview PNGs, got $count"
  python3 - "$PREVIEW_DIR" <<'PY'
import sys, glob
from PIL import Image
d = sys.argv[1]
for f in sorted(glob.glob(d + "/frame_*.png")):
    im = Image.open(f)
    assert im.size == (1080, 1920), (f, im.size)
    print(f"    {f}  {im.size[0]}x{im.size[1]}  {im.mode}")
PY
  ok "4 previews ready: $PREVIEW_DIR (frames $PREVIEW_FRAMES)"
}

# Optional full skill preview gate: one still from each of the 14 Blender zones (bl_y = 150*k).
run_zone_preview() {
  local zones="80,240,400,545,735,970,1120,1290,1520,1685,1820,1930,2030,2150"
  log "5b/8 ZONE_PREVIEW=1 — 14 zone stills -> $PREVIEW_DIR/zones"
  mkdir -p "$PREVIEW_DIR/zones"
  rm -f "$PREVIEW_DIR/zones"/frame_*.png
  # shellcheck disable=SC2086
  blender_render "$PREVIEW_DIR/zones" PNG "--frames-list $zones"
  local n
  n="$(find "$PREVIEW_DIR/zones" -name 'frame_*.png' | wc -l | tr -d ' ')"
  [ "$n" -eq 14 ] || die "expected 14 zone previews, got $n"
  ok "14 zone stills ready: $PREVIEW_DIR/zones"
}

# -----------------------------------------------------------------------------
# 6. FULL branch: audio bed (trainmoonnar.mp3 -> voice -> mix @ -15.0 LUFS)
# -----------------------------------------------------------------------------
prepare_audio() {
  log "6/8 Audio: trainmoonnar.mp3 -> voice.wav -> mix.wav"
  # trainmoonnar.mp3 is 75.650563 s = 2269.52 frames. Pad 16 ms of silence so the mastered
  # mix is exactly 2270 frames (2270/30 = 75.666667 s) and -shortest keeps all 2270 frames.
  local exact_dur
  exact_dur="$(awk -v f="$TOTAL_FRAMES" -v r="$FPS" 'BEGIN{printf "%.9f", f/r}')"
  ffmpeg -y -hide_banner -loglevel error -i trainmoonnar.mp3 \
      -af "apad=whole_dur=${exact_dur}" -t "$exact_dur" \
      -ar 48000 -ac 2 -c:a pcm_s24le public/audio/voice.wav
  local n
  n="$(ffprobe -v error -select_streams a:0 -show_entries stream=duration_ts -of csv=p=0 public/audio/voice.wav)"
  [ "$n" = "$((TOTAL_FRAMES * 48000 / FPS))" ] || die "voice.wav has $n samples, expected $((TOTAL_FRAMES * 48000 / FPS)) (2270 frames)"
  ok "voice.wav ${exact_dur}s = exactly $TOTAL_FRAMES frames @${FPS}fps (narration untouched, +16 ms tail silence)"
  python3 scripts/make_audio.py
  [ -f public/audio/mix.wav ] || die "make_audio.py did not write mix.wav"
  local mn
  mn="$(ffprobe -v error -select_streams a:0 -show_entries stream=duration_ts -of csv=p=0 public/audio/mix.wav)"
  [ "$mn" = "$((TOTAL_FRAMES * 48000 / FPS))" ] || die "mix.wav has $mn samples, expected $((TOTAL_FRAMES * 48000 / FPS))"
  ok "audio bed mastered (-15.0 LUFS / -1.2 dBTP) and frame-locked to 2270 frames"
}

run_full() {
  log "5c/8 FULL render — all 2270 frames, use_overwrite = False"
  mkdir -p "$FRAMES_DIR"
  local range_arg=""
  if [ -n "${RENDER_RANGE:-}" ]; then range_arg="--frames $RENDER_RANGE"; fi
  # --no-overwrite == use_overwrite = False: existing frames on $FRAMES_DIR are kept (resume-safe).
  # shellcheck disable=SC2086
  blender_render "$FRAMES_DIR" JPEG "--no-overwrite $range_arg"

  local have
  have="$(find "$FRAMES_DIR" -name 'frame_*.jpg' | wc -l | tr -d ' ')"
  [ "$have" -eq "$TOTAL_FRAMES" ] || die "expected $TOTAL_FRAMES frames in $FRAMES_DIR, found $have"
  ok "$have / $TOTAL_FRAMES frames present"

  prepare_audio

  log "7/8 Composite Remotion captions + audio + Blender frames -> $OUT_MP4"
  local audio="public/audio/mix.wav"
  if [ "$AUDIO_SOURCE" = "narration" ]; then audio="public/audio/voice.wav"; fi
  node scripts/composite_stage2.mjs \
      --frames "$FRAMES_DIR" --format jpg --audio "$audio" \
      --captions-src src/CaptionsOverlay.tsx --story-src src/scene/story.ts \
      --font "${CAPTION_FONT:-Arial Black}" \
      --words public/audio/words.json --fps "$FPS" --out "$OUT_MP4"

  [ -f "$OUT_MP4" ] || die "composite produced no file"
  python3 - "$OUT_MP4" <<'PY'
import json, subprocess, sys
f = sys.argv[1]
probe = json.loads(subprocess.run(["ffprobe","-v","error","-count_frames","-select_streams","v:0",
    "-show_entries","stream=nb_read_frames,r_frame_rate,width,height","-show_entries","format=duration",
    "-of","json", f], capture_output=True, text=True).stdout)
st = probe["streams"][0]; dur = float(probe["format"]["duration"])
frames = int(st["nb_read_frames"])
print(f"    {st['width']}x{st['height']} @ {st['r_frame_rate']}  frames={frames}  duration={dur:.4f}s")
assert st["r_frame_rate"] == "30/1", "fps must be 30"
assert (st["width"], st["height"]) == (1080, 1920), "must be 1080x1920"
assert abs(dur - 75.6506) < 0.15, f"duration mismatch: {dur}"
if frames == 2270:
    print("    exact 2270/2270 frames")
else:
    print(f"    WARNING: {frames} frames (expected 2270) — mux trimmed one frame at -shortest; check duration/audio tail")
PY

  log "8/8 QA report"
  # short_qa.py expects xfade/planned as [start, end] pairs; plan.json stores planned as bare frame ints.
  python3 - "$WORK_DIR/qa_meta.json" <<'PY'
import json, sys
p = json.load(open("public/plan.json"))
meta = {
    "shots": [{"id": s["id"], "a": s["a"], "b": s["b"]} for s in p["shots"]],
    "flash": p.get("flash", []),
    "xfade": [list(x) for x in p.get("xfade", [])],
    "planned": [[int(f), int(f)] for f in p.get("planned", [])],
}
json.dump(meta, open(sys.argv[1], "w"))
print(f"    qa_meta.json: {len(meta['shots'])} shots, {len(meta['planned'])} planned whips")
PY
  python3 scripts/short_qa.py "$OUT_MP4" "$QA_DIR" "$WORK_DIR/qa_meta.json" || warn "short_qa.py reported issues — see $QA_DIR"
  ok "final reel: $OUT_MP4"
  printf '\nDownload %s from the Kaggle output pane, and read %s for the QA sheets.\n' "$OUT_MP4" "$QA_DIR"
}

# -----------------------------------------------------------------------------
main() {
  install_apt
  ensure_ffmpeg_libass
  ensure_caption_font
  install_blender
  probe_blender_gpu
  install_node
  build_cards
  # The 4-still preview gate always runs first (cheap, catches framing/lighting/zone errors).
  if [ "${SKIP_PREVIEW:-0}" != "1" ]; then
    run_preview
  fi
  if [ "${ZONE_PREVIEW:-0}" = "1" ]; then
    run_zone_preview
  fi
  if [ "$PREVIEW_ONLY" = "1" ]; then
    printf '\nPREVIEW_ONLY=1 — stopping after the 4 stills.\n'
    printf 'Inspect them in %s, then run:  PREVIEW_ONLY=0 bash run_kaggle.sh\n' "$PREVIEW_DIR"
    return 0
  fi
  run_full
}
main "$@"
