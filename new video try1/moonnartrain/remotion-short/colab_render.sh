#!/usr/bin/env bash
# colab_render.sh - Render full 1080x1920 30fps MP4 on Google Colab (or Linux GPU/CPU)
set -euo pipefail
cd "$(dirname "$0")"

echo "== Installing Node/pnpm dependencies =="
command -v pnpm >/dev/null || npm install -g pnpm
pnpm install

echo "== Ensuring Chromium runtime libs (Colab/Ubuntu) =="
if command -v apt-get >/dev/null; then
  apt-get update -qq && apt-get install -y -qq ffmpeg libnss3 libatk1.0-0 libatk-bridge2.0-0 \
    libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 \
    libgbm1 libasound2 libpango-1.0-0 libcairo2 libx11-xcb1 fonts-noto-core fonts-noto-extra || true
fi

mkdir -p out
echo "== Rendering KundalaShort (2270 frames @ 1080x1920 30fps) =="
# Use --gl=angle --angle-backend=egl on Colab GPU, or swiftshader on CPU
GL_BACKEND="${GL_BACKEND:-swiftshader}"
pnpm exec remotion render src/index.ts KundalaShort out/kundala_short.mp4 \
  --gl=angle \
  --angle-backend="$GL_BACKEND" \
  --concurrency=4

echo "== Done! Output: out/kundala_short.mp4 =="
ls -lh out/kundala_short.mp4
