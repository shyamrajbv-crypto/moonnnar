#!/usr/bin/env bash
set -euo pipefail

PREVIEW_FLAG=""
if [[ "${1:-}" == "--preview" ]]; then
  PREVIEW_FLAG="--preview"
fi

echo "=== [1/4] Checking NVIDIA GPU ==="
nvidia-smi

DEPS_MARKER="/tmp/.munnar_colab_deps_ok"
if [ ! -f "$DEPS_MARKER" ]; then
  echo "=== [2/4] Installing system dependencies (FFmpeg, EGL, Chromium libs, Noto fonts) ==="
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq ffmpeg libegl1 libgles2 libgl1 libglvnd0 libvulkan1 \
    libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 \
    libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 \
    fonts-noto-core || true
  apt-get install -y -qq libasound2t64 2>/dev/null || apt-get install -y -qq libasound2 || true

  echo "=== [3/4] Installing Node dependencies & Python Playwright/Media stack ==="
  if [ ! -d "node_modules/three" ]; then
    if command -v pnpm >/dev/null 2>&1; then
      pnpm install --frozen-lockfile || pnpm install
    else
      npm install --no-audit --no-fund
    fi
  fi

  pip install -q playwright pillow numpy scipy
  python3 -m playwright install chromium
  touch "$DEPS_MARKER"
else
  echo "=== [2-3/4] Dependencies already installed (skipping setup) ==="
fi

if [ -n "$PREVIEW_FLAG" ]; then
  echo "=== [4/4] Rendering 8 key GPU preview frames ==="
  python3 render_colab.py --preview
  exit 0
fi

echo "=== [4/4] Running Full GPU WebGL2 Render (2,270 frames @ 30fps, 2x SSAA -> 1080x1920) ==="
python3 render_colab.py

if [ -d "/content/drive/MyDrive" ]; then
  cp -f munnar_final_hq.mp4 /content/drive/MyDrive/munnar_final_hq.mp4
  echo "Copied to /content/drive/MyDrive/munnar_final_hq.mp4"
fi
