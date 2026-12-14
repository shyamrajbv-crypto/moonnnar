#!/usr/bin/env bash
exec /data/user/0/ai.antigem/files/usr/bin/chromium-browser \
  --use-gl=angle \
  --use-angle=swiftshader \
  --enable-unsafe-swiftshader \
  --ignore-gpu-blocklist \
  --no-sandbox \
  --disable-dev-shm-usage \
  "$@"
