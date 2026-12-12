#!/usr/bin/env python3
"""
Google Colab Hardware NVIDIA GPU Renderer for Munnar Kundala Valley 3D Short.
Serves the Three.js WebGL2 app on localhost, launches Google Chrome / Chromium
with NVIDIA Vulkan/EGL hardware acceleration at 1080x1920 (deviceScaleFactor=2 SSAA),
verifies UNMASKED_RENDERER_WEBGL is NVIDIA (failing loudly on SwiftShader):
  - python3 render_colab.py --preview -> renders 8 key 1080x1920 sample frames + contact sheet
  - python3 render_colab.py           -> renders all 2,270 frames (75.65s @ 30fps) into munnar_final_hq.mp4
"""

import base64
import functools
import http.server
import io
import json
import os
import shutil
import socketserver
import subprocess
import sys
import threading
import time
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
W, H = 1080, 1920
FPS = 30
OUT_MP4 = ROOT / "munnar_final_hq.mp4"
PREVIEW_DIR = ROOT / "out/colab_previews"

PREVIEW_SHOTS = [
    ("01_S01_hook", 1.400),
    ("02_S02_buried", 7.843),
    ("03_S03_surveyor", 15.402),
    ("04_S05_bullocks", 25.833),
    ("05_S06_ewing_wheels", 33.500),
    ("06_S07_laughing", 37.367),
    ("07_S08_steam_loco", 42.983),
    ("08_S10_flood_1924", 60.500),
]


class QuietMIMEHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".glb": "model/gltf-binary",
        ".hdr": "application/octet-stream",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".mp3": "audio/mpeg",
        ".ttf": "font/ttf",
    }

    def log_message(self, format, *args):
        pass


class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


def start_static_server() -> tuple[ThreadedHTTPServer, int]:
    handler = functools.partial(QuietMIMEHandler, directory=str(ROOT))
    srv = ThreadedHTTPServer(("127.0.0.1", 0), handler)
    port = srv.server_address[1]
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv, port


def find_audio_source() -> Path:
    candidates = [
        ROOT / "out/audio/master_mix.wav",
        ROOT / "assets/audio/trainmoonnar.mp3",
        ROOT / "voice.mp3",
    ]
    for p in candidates:
        if p.exists():
            return p
    raise FileNotFoundError("No audio narration file found (expected assets/audio/trainmoonnar.mp3 or voice.mp3)")


def prepare_audio_and_subtitles():
    print("[1/4] Synthesizing mastered audio track (narration + historical SFX)...")
    subprocess.run([sys.executable, "src/audio/sfx_synth.py"], cwd=ROOT, check=True)
    print("[2/4] Building 30fps Malayalam Segment-Zero caption overlay...")
    subprocess.run([sys.executable, "src/subtitles/malayalam_karaoke.py", "--fps", str(FPS)], cwd=ROOT, check=True)


def get_webgl_info(page) -> dict:
    return page.evaluate(
        """() => {
            const c = document.createElement('canvas');
            const gl = c.getContext('webgl2') || c.getContext('webgl');
            if (!gl) return { vendor: 'NONE', renderer: 'NO_WEBGL' };
            const ext = gl.getExtension('WEBGL_debug_renderer_info');
            return {
                vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
                renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
            };
        }"""
    )


def is_nvidia_hw(info: dict) -> bool:
    r = (info.get("renderer") or "").lower()
    if any(bad in r for bad in ("swiftshader", "llvmpipe", "software", "no_webgl")):
        return False
    return ("nvidia" in r) or ("tesla" in r) or ("geforce" in r) or ("quadro" in r) or ("l4" in r)


def launch_nvidia_browser(p):
    env = {
        **os.environ,
        "VK_ICD_FILENAMES": os.environ.get("VK_ICD_FILENAMES", "/etc/vulkan/icd.d/nvidia_icd.json"),
        "__EGL_VENDOR_LIBRARY_FILENAMES": os.environ.get(
            "__EGL_VENDOR_LIBRARY_FILENAMES", "/usr/share/glvnd/egl_vendor.d/10_nvidia.json"
        ),
        "__GLX_VENDOR_LIBRARY_NAME": os.environ.get("__GLX_VENDOR_LIBRARY_NAME", "nvidia"),
    }

    chrome_bin = shutil.which("google-chrome") or shutil.which("google-chrome-stable") or shutil.which("chromium-browser")
    base_args = [
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu-sandbox",
        f"--window-size={W},{H}",
    ]

    strategies = []
    if chrome_bin:
        strategies.extend([
            ("google-chrome + Vulkan (headless)", dict(executable_path=chrome_bin, headless=True, args=base_args + ["--use-gl=angle", "--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface"])),
            ("google-chrome + EGL (headless)", dict(executable_path=chrome_bin, headless=True, args=base_args + ["--use-gl=angle", "--use-angle=egl"])),
            ("google-chrome + Vulkan (xvfb headed)", dict(executable_path=chrome_bin, headless=False, args=base_args + ["--use-gl=angle", "--use-angle=vulkan", "--enable-features=Vulkan"])),
            ("google-chrome + GL/EGL (xvfb headed)", dict(executable_path=chrome_bin, headless=False, args=base_args + ["--use-gl=angle", "--use-angle=gl"])),
        ])
    else:
        strategies.extend([
            ("channel=chrome + Vulkan (headless)", dict(channel="chrome", headless=True, args=base_args + ["--use-gl=angle", "--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface"])),
            ("channel=chrome + EGL (headless)", dict(channel="chrome", headless=True, args=base_args + ["--use-gl=angle", "--use-angle=egl"])),
        ])

    strategies.extend([
        ("playwright chromium + Vulkan (headless)", dict(headless=True, args=base_args + ["--use-gl=angle", "--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface"])),
        ("playwright chromium + EGL (headless)", dict(headless=True, args=base_args + ["--use-gl=angle", "--use-angle=egl"])),
        ("playwright chromium + Vulkan (xvfb headed)", dict(headless=False, args=base_args + ["--use-gl=angle", "--use-angle=vulkan", "--enable-features=Vulkan"])),
    ])

    last_info = {"vendor": "NONE", "renderer": "NONE"}
    for label, kw in strategies:
        if not kw.get("headless", True) and not env.get("DISPLAY"):
            continue
        print(f"  Probing GPU strategy: {label}...")
        browser = None
        try:
            browser = p.chromium.launch(env=env, **kw)
            context = browser.new_context(viewport={"width": W, "height": H}, device_scale_factor=2)
            page = context.new_page()
            page.goto("about:blank")
            info = get_webgl_info(page)
            last_info = info
            print(f"    UNMASKED_VENDOR_WEBGL   : {info['vendor']}")
            print(f"    UNMASKED_RENDERER_WEBGL : {info['renderer']}")
            if is_nvidia_hw(info):
                print(f"  -> NVIDIA GPU ACTIVE via [{label}]!")
                return browser, context, page
            browser.close()
        except Exception as e:
            print(f"    Strategy [{label}] failed: {e}")
            if browser:
                try:
                    browser.close()
                except Exception:
                    pass

    raise RuntimeError(
        f"GPU check FAILED! Every browser launch fell back to non-NVIDIA renderer: {last_info['renderer']!r}. "
        "Verify /usr/share/glvnd/egl_vendor.d/10_nvidia.json, /etc/vulkan/icd.d/nvidia_icd.json, and Colab T4 GPU runtime."
    )


def render_previews(page, tl: dict):
    sys.path.insert(0, str(ROOT / "src/subtitles"))
    from malayalam_karaoke import render_overlay_frame

    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    saved = []
    for name, ts in PREVIEW_SHOTS:
        data_url = page.evaluate("async (t) => await window.frame(t)", ts)
        jpg_bytes = base64.b64decode(data_url.split(",", 1)[1])
        base_im = Image.open(io.BytesIO(jpg_bytes)).convert("RGBA")
        if base_im.size != (W, H):
            base_im = base_im.resize((W, H), Image.Resampling.LANCZOS)
        sub_im = render_overlay_frame(tl, ts)
        composed = Image.alpha_composite(base_im, sub_im).convert("RGB")
        out_png = PREVIEW_DIR / f"preview_{name}.png"
        composed.save(out_png)
        saved.append(out_png)
        print(f"  Saved preview @ t={ts:.3f}s -> {out_png}")

    # Build 4x2 contact sheet for fast visual review
    tw, th = 360, 640
    grid = Image.new("RGB", (tw * 4, th * 2), (16, 18, 22))
    for i, fp in enumerate(saved[:8]):
        tile = Image.open(fp).resize((tw, th), Image.Resampling.LANCZOS)
        grid.paste(tile, ((i % 4) * tw, (i // 4) * th))
    grid_path = PREVIEW_DIR / "preview_grid.jpg"
    grid.save(grid_path, quality=94)
    print(f"DONE! Built 4x2 preview grid -> {grid_path}")


def render_full_video(page, tl: dict):
    dur = float(tl["meta"]["dur"])
    total_frames = round(dur * FPS)  # 2,270 frames for 75.651s @ 30fps

    prepare_audio_and_subtitles()
    audio_path = find_audio_source()
    sub_mov = ROOT / "out/subtitles/subtitles_overlay.mov"

    print(f"[4/4] Rendering {total_frames} frames ({dur:.3f}s @ {FPS}fps) directly to {OUT_MP4.name}...")
    ff_cmd = [
        "ffmpeg", "-v", "error", "-y",
        "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
        "-i", str(sub_mov),
        "-i", str(audio_path),
        "-filter_complex", f"[0:v]scale={W}:{H}:flags=lanczos[base];[base][1:v]overlay=0:0:shortest=1[v]",
        "-map", "[v]", "-map", "2:a:0",
        "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-pix_fmt", "yuv420p",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
        "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart",
        str(OUT_MP4),
    ]
    ff = subprocess.Popen(ff_cmd, stdin=subprocess.PIPE)

    t0 = time.time()
    for i in range(total_frames):
        ts = i / FPS
        data_url = page.evaluate("async (t) => await window.frame(t)", ts)
        jpg_bytes = base64.b64decode(data_url.split(",", 1)[1])
        ff.stdin.write(jpg_bytes)
        if i % 60 == 0 or i == total_frames - 1:
            elapsed = time.time() - t0
            fps_cur = (i + 1) / max(elapsed, 1e-6)
            eta = (total_frames - i - 1) / max(fps_cur, 1e-6)
            print(
                f"  frame {i + 1}/{total_frames} ({(i + 1) * 100 / total_frames:.1f}%) "
                f"| {fps_cur:.1f} fps | ETA {eta:.0f}s",
                flush=True,
            )

    ff.stdin.close()
    rc = ff.wait()
    if rc != 0:
        raise RuntimeError(f"ffmpeg exited with code {rc}")

    size_mb = OUT_MP4.stat().st_size / (1024 * 1024)
    print(f"DONE! Rendered {OUT_MP4} ({size_mb:.2f} MB)")


def main():
    os.chdir(ROOT)
    preview_mode = "--preview" in sys.argv
    tl = json.loads((ROOT / "timeline.json").read_text())

    srv, port = start_static_server()
    url = f"http://127.0.0.1:{port}/index.html?w={W}&h={H}"
    print(f"[3/4] Probing Headless Chrome/Chromium NVIDIA GPU ({W}x{H} @ 2x SSAA) -> {url}")

    try:
        with sync_playwright() as p:
            browser, context, page = launch_nvidia_browser(p)

            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: print(f"[browser:{m.type}] {m.text}") if m.type == "error" else None)

            page.goto(url, wait_until="domcontentloaded")
            page.wait_for_function("window.ready === true", timeout=120_000)
            if errors:
                raise RuntimeError(f"Browser errors during scene init: {errors}")

            if preview_mode:
                render_previews(page, tl)
            else:
                render_full_video(page, tl)

            if errors:
                raise RuntimeError(f"Browser errors during render: {errors}")

            browser.close()
    finally:
        srv.shutdown()


if __name__ == "__main__":
    main()
