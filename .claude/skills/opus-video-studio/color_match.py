#!/usr/bin/env python3
"""Pull every frame's color (per-channel RGB mean/std) back to a reference image's tone. Corrects color drift after image-to-video.
Usage: python color_match.py input.mp4 reference.png output.mp4"""
import subprocess, sys
import numpy as np
from PIL import Image

src, ref, out = sys.argv[1:4]
def to_f(a):  # RGB float (LAB in PIL is uint8 and overflow wraps into green blotches, so it was dropped)
    return np.asarray(a, np.float32)
r = to_f(Image.open(ref).convert("RGB"))
rm, rs = r.reshape(-1, 3).mean(0), r.reshape(-1, 3).std(0) + 1e-6
w, h = map(int, subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries",
                                        "stream=width,height", "-of", "csv=p=0", src]).decode().strip().split(","))
fps = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=r_frame_rate",
                               "-of", "csv=p=0", src]).decode().strip()
dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", src, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", fps,
                        "-i", "-", "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
while True:
    buf = dec.stdout.read(w * h * 3)
    if len(buf) < w * h * 3:
        break
    f = to_f(np.frombuffer(buf, np.uint8).reshape(h, w, 3))
    m, sd = f.reshape(-1, 3).mean(0), f.reshape(-1, 3).std(0) + 1e-6
    enc.stdin.write(np.clip((f - m) / sd * rs + rm, 0, 255).astype(np.uint8).tobytes())
enc.stdin.close(); enc.wait()
