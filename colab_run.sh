#!/usr/bin/env bash
set -euo pipefail

echo "=== [1/4] Checking NVIDIA GPU & System Memory ==="
nvidia-smi
free -h || true

DEPS_MARKER="/tmp/.munnar_ai_colab_deps_v1_ok"
if [ ! -f "$DEPS_MARKER" ]; then
  echo "=== [2/4] Installing FFmpeg, Raqm/HarfBuzz (Malayalam shaping) & AI Diffusion Stack ==="
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq ffmpeg libraqm0 libfribidi0 libharfbuzz0b fonts-noto-core || true

  pip install -q --upgrade \
    "diffusers>=0.32.2" \
    "transformers>=4.48.0" \
    "accelerate>=1.2.0" \
    "bitsandbytes>=0.45.0" \
    sentencepiece \
    safetensors \
    huggingface_hub \
    pillow \
    numpy \
    scipy
  touch "$DEPS_MARKER"
else
  echo "=== [2/4] AI Documentary dependencies already installed (skipping setup) ==="
fi

echo "=== [3/4] Verifying Python + CUDA + Raqm ==="
python3 - <<'PY'
import torch
from PIL import features
print("PyTorch:", torch.__version__, "| CUDA available:", torch.cuda.is_available())
if not torch.cuda.is_available():
    raise SystemExit("ERROR: CUDA GPU not active! In Colab select Runtime -> Change runtime type -> T4 GPU.")
print("GPU:", torch.cuda.get_device_name(0))
print("Pillow raqm (Malayalam ligatures):", features.check("raqm"))
PY

echo "=== [4/4] Running Photorealistic AI Documentary Pipeline ==="
python3 render_ai_doc.py "$@"
