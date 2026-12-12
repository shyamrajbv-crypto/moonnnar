#!/usr/bin/env bash
set -euo pipefail

PREVIEW_FLAG=""
if [[ "${1:-}" == "--preview" ]]; then
  PREVIEW_FLAG="--preview"
fi

echo "=== [1/5] Checking NVIDIA GPU ==="
nvidia-smi

# Remove old cache marker and bump to v2 so updated Chrome/EGL/Vulkan deps install
rm -f /tmp/.munnar_colab_deps_ok
DEPS_MARKER="/tmp/.munnar_colab_deps_v2_ok"

if [ ! -f "$DEPS_MARKER" ]; then
  echo "=== [2/5] Installing FFmpeg, Xvfb, Vulkan/EGL libs & Google Chrome Stable ==="
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq ffmpeg xvfb wget gnupg ca-certificates \
    libegl1 libgles2 libgl1 libglvnd0 libvulkan1 vulkan-tools mesa-utils \
    libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 \
    libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 \
    fonts-noto-core || true
  apt-get install -y -qq libasound2t64 2>/dev/null || apt-get install -y -qq libasound2 || true

  if ! command -v google-chrome >/dev/null 2>&1; then
    wget -q -O /tmp/google-chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
    apt-get install -y -qq /tmp/google-chrome.deb || apt-get -f install -y -qq
    rm -f /tmp/google-chrome.deb
  fi
  google-chrome --version || true

  echo "=== [3/5] Configuring NVIDIA EGL & Vulkan ICD manifests ==="
  mkdir -p /usr/share/glvnd/egl_vendor.d /etc/vulkan/icd.d /usr/share/vulkan/icd.d

  EGL_NV_LIB="$(ldconfig -p | awk '/libEGL_nvidia\.so\.0/{print $NF; exit}' || true)"
  if [ -z "$EGL_NV_LIB" ]; then
    EGL_NV_LIB="$(find /usr/lib /usr/local/nvidia -name 'libEGL_nvidia.so.0' 2>/dev/null | head -n 1 || echo 'libEGL_nvidia.so.0')"
  fi
  GLX_NV_LIB="$(ldconfig -p | awk '/libGLX_nvidia\.so\.0/{print $NF; exit}' || true)"
  if [ -z "$GLX_NV_LIB" ]; then
    GLX_NV_LIB="$(find /usr/lib /usr/local/nvidia -name 'libGLX_nvidia.so.0' 2>/dev/null | head -n 1 || echo 'libGLX_nvidia.so.0')"
  fi
  echo "Detected NVIDIA EGL: $EGL_NV_LIB"
  echo "Detected NVIDIA GLX/Vulkan: $GLX_NV_LIB"

  if [ ! -f /usr/share/glvnd/egl_vendor.d/10_nvidia.json ]; then
    cat > /usr/share/glvnd/egl_vendor.d/10_nvidia.json <<EOF
{
    "file_format_version" : "1.0.0",
    "ICD" : {
        "library_path" : "$EGL_NV_LIB"
    }
}
EOF
  fi

  if [ ! -f /etc/vulkan/icd.d/nvidia_icd.json ]; then
    cat > /etc/vulkan/icd.d/nvidia_icd.json <<EOF
{
    "file_format_version" : "1.0.0",
    "ICD" : {
        "library_path" : "$GLX_NV_LIB",
        "api_version" : "1.3.289"
    }
}
EOF
  fi
  cp -f /etc/vulkan/icd.d/nvidia_icd.json /usr/share/vulkan/icd.d/nvidia_icd.json 2>/dev/null || true

  echo "=== [4/5] Installing Node dependencies & Python Playwright/Media stack ==="
  if [ ! -d "node_modules/three" ]; then
    if command -v pnpm >/dev/null 2>&1; then
      pnpm install --frozen-lockfile || pnpm install
    else
      npm install --no-audit --no-fund
    fi
  fi

  pip install -q playwright pillow numpy scipy
  python3 -m playwright install chromium || true
  touch "$DEPS_MARKER"
else
  echo "=== [2-4/5] Dependencies already installed (skipping setup) ==="
fi

export VK_ICD_FILENAMES=/etc/vulkan/icd.d/nvidia_icd.json
export __EGL_VENDOR_LIBRARY_FILENAMES=/usr/share/glvnd/egl_vendor.d/10_nvidia.json
export __GLX_VENDOR_LIBRARY_NAME=nvidia

XVFB_CMD=(xvfb-run -a -s "-screen 0 1280x2048x24 +extension GLX +render -noreset")

if [ -n "$PREVIEW_FLAG" ]; then
  echo "=== [5/5] Rendering 8 key GPU preview frames (NVIDIA Chrome) ==="
  "${XVFB_CMD[@]}" python3 render_colab.py --preview
  exit 0
fi

echo "=== [5/5] Running Full GPU WebGL2 Render (2,270 frames @ 30fps, 2x SSAA -> 1080x1920) ==="
"${XVFB_CMD[@]}" python3 render_colab.py

if [ -d "/content/drive/MyDrive" ]; then
  cp -f munnar_final_hq.mp4 /content/drive/MyDrive/munnar_final_hq.mp4
  echo "Copied to /content/drive/MyDrive/munnar_final_hq.mp4"
fi
