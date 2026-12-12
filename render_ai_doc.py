#!/usr/bin/env python3
"""
Photorealistic Historical Documentary GPU Pipeline for Munnar Kundala Valley Railway (1902-1924).

Driven by the storyboard, visual-style, and QC architecture from awesome-claude-video-skills:
  - Stage 1: Photorealistic 9:16 keyframes via SG161222/RealVisXL_V5.0 + sdxl-vae-fp16-fix (fp16)
  - Stage 2: Image-to-Video animation via Lightricks/LTX-Video-0.9.5 (4-bit T5 pre-encoded & freed
             for Colab T4 15GB VRAM / 12.7GB CPU RAM safety) + opus-video-studio RGB color-matching,
             with Depth-Anything-V2-Large 3D parallax motion engine/fallback
  - Stage 3: Exact timeline.json (75.651s @ 30fps) assembly, 35mm documentary grade,
             historical Foley audio mix (src/audio/sfx_synth.py), and Segment-Zero Malayalam
             karaoke subtitles (src/subtitles/malayalam_karaoke.py) -> munnar_final_hq.mp4

Usage:
  python3 render_ai_doc.py --preview                 # Cell 1: generate & grid 8 keyframe previews
  python3 render_ai_doc.py                           # Cell 2: full 75.651s render (hybrid LTX + depth)
  python3 render_ai_doc.py --motion-mode parallax    # Fast 3D depth-parallax documentary render
"""

from __future__ import annotations

import argparse
import gc
import inspect
import json
import math
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
STORYBOARD_PATH = ROOT / "storyboard_ai.json"
TIMELINE_PATH = ROOT / "timeline.json"
OUT_DIR = ROOT / "out"
KEYFRAME_DIR = OUT_DIR / "keyframes"
CLIP_DIR = OUT_DIR / "clips"
PREVIEW_DIR = OUT_DIR / "colab_previews"
FINAL_MP4 = ROOT / "munnar_final_hq.mp4"

SDXL_MODEL_ID = "SG161222/RealVisXL_V5.0"
SDXL_VAE_ID = "madebyollin/sdxl-vae-fp16-fix"
LTX_MODEL_ID = "Lightricks/LTX-Video-0.9.5"
DEPTH_MODEL_ID = "depth-anything/Depth-Anything-V2-Large-hf"


def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def clear_torch_mem() -> None:
    gc.collect()
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.empty_cache()
            torch.cuda.ipc_collect()
    except Exception:
        pass


def check_cuda() -> tuple[str, Any]:
    import torch

    if not torch.cuda.is_available():
        raise RuntimeError(
            "CUDA GPU is required for photorealistic AI documentary rendering. "
            "In Google Colab, switch Runtime -> Change runtime type -> T4 GPU (or L4)."
        )
    name = torch.cuda.get_device_name(0)
    vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024**3)
    log(f"Active NVIDIA GPU: {name} ({vram_gb:.1f} GB VRAM)")
    return "cuda", torch


def apply_documentary_grade(im: Image.Image) -> Image.Image:
    """Subtle 35mm overcast historical documentary finish: calibrated contrast + vignette."""
    im = im.convert("RGB")
    im = ImageEnhance.Color(im).enhance(0.92)
    im = ImageEnhance.Contrast(im).enhance(1.06)
    arr = np.asarray(im, dtype=np.float32)
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w]
    nx = (xx - w * 0.5) / (w * 0.5)
    ny = (yy - h * 0.5) / (h * 0.5)
    r2 = nx * nx + ny * ny
    vignette = np.clip(1.0 - 0.16 * r2, 0.72, 1.0)[..., None]
    arr = np.clip(arr * vignette, 0, 255).astype(np.uint8)
    return Image.fromarray(arr)


def build_preview_grid(preview_items: list[tuple[str, Path, str]], out_grid: Path) -> None:
    """Build a labeled 4x2 contact sheet grid for quick Colab Cell 1 approval."""
    cols, rows = 4, 2
    tile_w, tile_h = 540, 960
    pad = 16
    label_h = 44
    canvas = Image.new("RGB", (cols * tile_w + (cols + 1) * pad, rows * (tile_h + label_h) + (rows + 1) * pad), (14, 17, 20))
    draw = ImageDraw.Draw(canvas)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
    except Exception:
        font = ImageFont.load_default()

    for idx, (_slot, img_path, label) in enumerate(preview_items[: cols * rows]):
        r, c = divmod(idx, cols)
        x = pad + c * (tile_w + pad)
        y = pad + r * (tile_h + label_h + pad)
        tile = Image.open(img_path).convert("RGB").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        canvas.paste(tile, (x, y))
        draw.rectangle([x, y + tile_h, x + tile_w, y + tile_h + label_h], fill=(24, 28, 34))
        draw.text((x + 12, y + tile_h + 10), label[:42], fill=(235, 224, 198), font=font)

    out_grid.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_grid, quality=94)
    log(f"Saved 4x2 preview grid: {out_grid}")


def generate_keyframes(storyboard: dict[str, Any], preview_only: bool = False) -> None:
    """Stage 1: Generate photorealistic 9:16 keyframes using RealVisXL_V5.0 (fp16)."""
    import torch
    from diffusers import AutoencoderKL, DPMSolverMultistepScheduler, StableDiffusionXLPipeline

    meta = storyboard["meta"]
    kf_w, kf_h = meta["keyframe_size"]
    style_suffix = meta["style_suffix"]
    neg_prompt = meta["negative_prompt"]

    shots = storyboard["shots"]
    target_shots = [s for s in shots if s.get("preview_slot")] if preview_only else shots

    KEYFRAME_DIR.mkdir(parents=True, exist_ok=True)
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)

    missing = [s for s in target_shots if not (KEYFRAME_DIR / f"{s['id']}.png").exists()]
    if missing:
        log(f"Stage 1: Loading {SDXL_MODEL_ID} + {SDXL_VAE_ID} (fp16) for {len(missing)} keyframes...")
        vae = AutoencoderKL.from_pretrained(SDXL_VAE_ID, torch_dtype=torch.float16)
        pipe = StableDiffusionXLPipeline.from_pretrained(
            SDXL_MODEL_ID,
            vae=vae,
            torch_dtype=torch.float16,
            variant="fp16",
            use_safetensors=True,
        )
        pipe.scheduler = DPMSolverMultistepScheduler.from_config(
            pipe.scheduler.config,
            use_karras_sigmas=True,
            algorithm_type="dpmsolver++",
        )
        pipe.enable_model_cpu_offload()
        if getattr(pipe, "vae", None) is not None:
            if hasattr(pipe.vae, "enable_slicing"):
                pipe.vae.enable_slicing()
            if hasattr(pipe.vae, "enable_tiling"):
                pipe.vae.enable_tiling()

        for i, shot in enumerate(missing, 1):
            out_kf = KEYFRAME_DIR / f"{shot['id']}.png"
            full_prompt = f"{shot['prompt']}, {style_suffix}"
            gen = torch.Generator(device="cpu").manual_seed(int(shot.get("seed", 1900 + i)))
            t0 = time.time()
            img = pipe(
                prompt=full_prompt,
                negative_prompt=neg_prompt,
                width=kf_w,
                height=kf_h,
                num_inference_steps=32,
                guidance_scale=5.5,
                generator=gen,
            ).images[0]
            img = apply_documentary_grade(img)
            img.save(out_kf)
            log(f"  [{i}/{len(missing)}] Keyframe {shot['id']} ({kf_w}x{kf_h}) in {time.time() - t0:.1f}s")

        del pipe, vae
        clear_torch_mem()
    else:
        log("Stage 1: All required keyframes already exist (skipping RealVisXL generation).")

    if preview_only:
        preview_items = []
        w_out, h_out = meta["width"], meta["height"]
        for shot in target_shots:
            src_kf = KEYFRAME_DIR / f"{shot['id']}.png"
            slot = shot["preview_slot"]
            prev_png = PREVIEW_DIR / f"preview_{slot}.png"
            im = Image.open(src_kf).convert("RGB").resize((w_out, h_out), Image.Resampling.LANCZOS)
            im.save(prev_png)
            preview_items.append((slot, prev_png, shot.get("preview_label", slot)))
        build_preview_grid(preview_items, PREVIEW_DIR / "preview_grid.jpg")


def color_match_frames_to_ref(frames: list[Image.Image], ref_img: Image.Image) -> list[Image.Image]:
    """
    Adopted from xdis/opus-video-studio/tools/color_match.py:
    Pull every video frame's per-channel RGB mean/std back toward the pristine RealVisXL keyframe
    so I2V motion never introduces oversaturated or washed-out color drift.
    """
    ref_arr = np.asarray(ref_img.convert("RGB"), dtype=np.float32)
    ref_mean = ref_arr.reshape(-1, 3).mean(axis=0)
    ref_std = ref_arr.reshape(-1, 3).std(axis=0) + 1e-6

    matched = []
    for fr in frames:
        arr = np.asarray(fr.convert("RGB"), dtype=np.float32)
        m = arr.reshape(-1, 3).mean(axis=0)
        s = arr.reshape(-1, 3).std(axis=0) + 1e-6
        # Blend 85% toward exact keyframe tone while keeping subtle lighting dynamics
        adj = (arr - m) / s * ref_std + ref_mean
        blended = np.clip(0.85 * adj + 0.15 * arr, 0, 255).astype(np.uint8)
        matched.append(Image.fromarray(blended))
    return matched


def encode_ltx_prompts_4bit(shots: list[dict[str, Any]], neg_prompt: str) -> dict[str, tuple[Any, ...]]:
    """
    Encode all LTX motion prompts in one pass using 4-bit quantized T5EncoderModel,
    move tiny prompt_embeds tensors to CPU, and completely free T5 before video diffusion.
    Keeps Colab free tier System RAM (<12.7 GB) and VRAM (<15 GB) safe.
    """
    import torch
    from diffusers import LTXImageToVideoPipeline
    from transformers import BitsAndBytesConfig, T5EncoderModel, T5TokenizerFast

    log(f"Stage 2A: Loading 4-bit T5EncoderModel from {LTX_MODEL_ID} to pre-encode {len(shots)} prompts...")
    quant_cfg = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=torch.float16,
    )
    tokenizer = T5TokenizerFast.from_pretrained(LTX_MODEL_ID, subfolder="tokenizer")
    text_encoder = T5EncoderModel.from_pretrained(
        LTX_MODEL_ID,
        subfolder="text_encoder",
        quantization_config=quant_cfg,
        torch_dtype=torch.float16,
        low_cpu_mem_usage=True,
        device_map={"": 0},
    )
    text_pipe = LTXImageToVideoPipeline.from_pretrained(
        LTX_MODEL_ID,
        text_encoder=text_encoder,
        tokenizer=tokenizer,
        transformer=None,
        vae=None,
        torch_dtype=torch.float16,
    )

    sig = inspect.signature(text_pipe.encode_prompt)
    embeds_cache: dict[str, tuple[Any, ...]] = {}

    with torch.inference_mode():
        for shot in shots:
            kw: dict[str, Any] = {
                "prompt": shot["motion_prompt"],
                "negative_prompt": neg_prompt,
                "do_classifier_free_guidance": True,
                "num_videos_per_prompt": 1,
                "max_sequence_length": 128,
                "device": torch.device("cuda"),
            }
            if "dtype" in sig.parameters:
                kw["dtype"] = torch.float16
            p_emb, p_mask, n_emb, n_mask = text_pipe.encode_prompt(**kw)
            embeds_cache[shot["id"]] = (
                p_emb.to("cpu", dtype=torch.float16),
                p_mask.to("cpu"),
                n_emb.to("cpu", dtype=torch.float16),
                n_mask.to("cpu"),
            )

    del text_pipe, text_encoder, tokenizer
    clear_torch_mem()
    log("Stage 2A: All motion prompts encoded and T5 memory completely freed.")
    return embeds_cache


def shot_frame_budget(shot: dict[str, Any], target_fps: int) -> tuple[int, float]:
    """Return cumulative-snapped exact frame count & duration so concatenated clips lock to timeline.json."""
    f0 = int(round(float(shot["start"]) * target_fps))
    f1 = int(round(float(shot["end"]) * target_fps))
    n_frames = max(2, f1 - f0)
    return n_frames, n_frames / float(target_fps)


def write_frames_to_final_clip(
    frames: list[Image.Image],
    out_mp4: Path,
    exact_dur: float,
    target_n: int,
    target_w: int,
    target_h: int,
    target_fps: int,
    src_fps: float,
    crop_aspect: bool = True,
) -> None:
    """Pipe RGB frames through FFmpeg to produce exact-duration 1080x1920 @ 30fps clip."""
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    fw, fh = frames[0].size

    if len(frames) >= 2 and abs(len(frames) - target_n) > 1:
        pts_scale = exact_dur / max(0.2, len(frames) / src_fps)
        time_vf = f"setpts={pts_scale:.6f}*PTS,fps={target_fps}"
    else:
        time_vf = f"fps={target_fps}"

    if crop_aspect:
        scale_vf = f"scale={target_w}:{target_h}:force_original_aspect_ratio=increase:flags=lanczos,crop={target_w}:{target_h}"
    else:
        scale_vf = f"scale={target_w}:{target_h}:flags=lanczos"

    vf = f"{time_vf},{scale_vf},unsharp=5:5:0.45:5:5:0.0,noise=alls=3:allf=t,tpad=stop_mode=clone:stop_duration=0.5,format=yuv420p"
    cmd = [
        "ffmpeg", "-v", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{fw}x{fh}", "-r", f"{src_fps:.3f}",
        "-i", "-",
        "-vf", vf,
        "-frames:v", str(target_n),
        "-c:v", "libx264", "-preset", "medium", "-crf", "15",
        str(out_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None
    for fr in frames:
        proc.stdin.write(fr.convert("RGB").tobytes())
    proc.stdin.close()
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"FFmpeg failed encoding {out_mp4} (code {rc})")


def render_depth_parallax_shot(
    shot: dict[str, Any],
    kf_path: Path,
    out_mp4: Path,
    depth_pipe: Any,
    target_w: int,
    target_h: int,
    target_fps: int,
) -> None:
    """
    3D Depth-Mesh Parallax documentary motion engine powered by Depth-Anything-V2-Large.
    Turns a crisp 1080x1920 photorealistic keyframe into smooth 3D camera push/pan parallax
    with subtle organic rain/mist dynamics when needed.
    """
    n_frames, exact_dur = shot_frame_budget(shot, target_fps)
    im = Image.open(kf_path).convert("RGB").resize((target_w, target_h), Image.Resampling.LANCZOS)
    img_np = np.asarray(im, dtype=np.float32)

    depth_res = depth_pipe(im)["depth"]
    d_arr = np.asarray(depth_res.resize((target_w, target_h), Image.Resampling.BILINEAR), dtype=np.float32)
    d_min, d_max = float(d_arr.min()), float(d_arr.max())
    d_norm = (d_arr - d_min) / max(1e-5, d_max - d_min)
    # Smooth depth map slightly so edges don't tear
    d_smooth = np.asarray(
        Image.fromarray((d_norm * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius=14)),
        dtype=np.float32,
    ) / 255.0

    yy, xx = np.mgrid[0:target_h, 0:target_w].astype(np.float32)
    move = shot.get("parallax_move", {"zoom": [1.0, 1.10], "pan_x": [-0.015, 0.015], "pan_y": [0.0, 0.0]})
    z0, z1 = move.get("zoom", [1.0, 1.10])
    px0, px1 = move.get("pan_x", [0.0, 0.0])
    py0, py1 = move.get("pan_y", [0.0, 0.0])

    is_flood = "flood" in shot["id"] or "collapse" in shot["id"]
    is_mist = any(k in shot["id"] for k in ("hook", "buried", "steam", "ropeway", "remnants"))
    rng = np.random.default_rng(int(shot.get("seed", 1902)))
    rain_x = rng.uniform(0, target_w, size=240)
    rain_y = rng.uniform(0, target_h, size=240)
    rain_len = rng.uniform(22, 52, size=240)

    frames_out: list[Image.Image] = []
    for f in range(n_frames):
        u = f / max(1, n_frames - 1)
        ease = 0.5 - 0.5 * math.cos(math.pi * u)
        zoom = z0 + (z1 - z0) * ease
        pan_x = (px0 + (px1 - px0) * ease) * target_w
        pan_y = (py0 + (py1 - py0) * ease) * target_h

        # Parallax scale weighted by normalized closeness (1.0 near -> 0.25 far)
        depth_weight = 0.30 + 0.70 * d_smooth
        sx = (xx - target_w * 0.5) / (1.0 + (zoom - 1.0) * depth_weight) + target_w * 0.5 + pan_x * depth_weight
        sy = (yy - target_h * 0.5) / (1.0 + (zoom - 1.0) * depth_weight) + target_h * 0.5 + pan_y * depth_weight

        if is_flood:
            # Subtle urgent storm tremor in flood scenes
            sx += math.sin(f * 0.75) * 3.0
            sy += math.cos(f * 0.92) * 2.5

        sx_i = np.clip(np.rint(sx), 0, target_w - 1).astype(np.int32)
        sy_i = np.clip(np.rint(sy), 0, target_h - 1).astype(np.int32)
        frame = img_np[sy_i, sx_i].copy()

        if is_mist:
            mist_band = np.exp(-((yy / target_h - 0.38) ** 2) / 0.08) * (
                0.045 + 0.025 * np.sin(xx / 180.0 + u * 2.5)
            )
            frame = np.clip(frame + mist_band[..., None] * 210.0, 0, 255)

        pil_fr = Image.fromarray(frame.astype(np.uint8))
        if is_flood:
            dr = ImageDraw.Draw(pil_fr, "RGBA")
            ry = (rain_y + f * 38.0) % target_h
            rx = (rain_x - f * 8.0) % target_w
            for x0, y0, ln in zip(rx, ry, rain_len):
                dr.line([(float(x0), float(y0)), (float(x0 - ln * 0.22), float(y0 + ln))], fill=(210, 222, 232, 90), width=2)
        frames_out.append(pil_fr)

    write_frames_to_final_clip(frames_out, out_mp4, exact_dur, n_frames, target_w, target_h, target_fps, float(target_fps), crop_aspect=False)


def generate_motion_clips(storyboard: dict[str, Any], motion_mode: str) -> None:
    """Stage 2: Animate all 17 keyframes via LTX-Video-0.9.5 I2V (with Depth-Anything-V2 parallax fallback/mode)."""
    import torch

    meta = storyboard["meta"]
    shots = storyboard["shots"]
    w_out, h_out = meta["width"], meta["height"]
    fps_out = int(meta["fps"])
    ltx_w, ltx_h = meta["ltx_size"]
    neg_prompt = meta["negative_prompt"]

    CLIP_DIR.mkdir(parents=True, exist_ok=True)
    todo = [s for s in shots if not (CLIP_DIR / f"{s['id']}.mp4").exists()]
    if not todo:
        log("Stage 2: All 17 animated shot clips already exist.")
        return

    ltx_failed: list[dict[str, Any]] = []

    if motion_mode in ("hybrid", "ltx"):
        try:
            from diffusers import LTXImageToVideoPipeline

            embeds_cache = encode_ltx_prompts_4bit(todo, neg_prompt)

            log(f"Stage 2B: Loading {LTX_MODEL_ID} transformer + VAE (fp16, text_encoder=None)...")
            ltx_pipe = LTXImageToVideoPipeline.from_pretrained(
                LTX_MODEL_ID,
                text_encoder=None,
                tokenizer=None,
                torch_dtype=torch.float16,
            )
            if getattr(ltx_pipe, "vae", None) is not None and hasattr(ltx_pipe.vae, "enable_tiling"):
                ltx_pipe.vae.enable_tiling()
            ltx_pipe.enable_model_cpu_offload()

            for idx, shot in enumerate(todo, 1):
                out_clip = CLIP_DIR / f"{shot['id']}.mp4"
                kf_path = KEYFRAME_DIR / f"{shot['id']}.png"
                dur = float(shot["end"]) - float(shot["start"])
                target_n, exact_dur = shot_frame_budget(shot, fps_out)
                # Valid LTX frame count: 8*k + 1 (65 frames ~2.7s, 73 frames ~3.0s, 89 frames ~3.7s)
                n_ltx_frames = 65 if dur <= 3.3 else (73 if dur <= 4.7 else 89)
                ref_img = Image.open(kf_path).convert("RGB")
                ltx_in = ref_img.resize((ltx_w, ltx_h), Image.Resampling.LANCZOS)

                p_emb, p_mask, n_emb, n_mask = embeds_cache[shot["id"]]
                gen = torch.Generator(device="cpu").manual_seed(int(shot.get("seed", 1900 + idx)))
                t0 = time.time()
                try:
                    raw_frames = ltx_pipe(
                        image=ltx_in,
                        prompt_embeds=p_emb.to("cuda"),
                        prompt_attention_mask=p_mask.to("cuda"),
                        negative_prompt_embeds=n_emb.to("cuda"),
                        negative_prompt_attention_mask=n_mask.to("cuda"),
                        width=ltx_w,
                        height=ltx_h,
                        num_frames=n_ltx_frames,
                        num_inference_steps=24,
                        guidance_scale=3.0,
                        generator=gen,
                    ).frames[0]

                    # Trim final frame jump + color match to crisp RealVisXL keyframe
                    if len(raw_frames) > 25:
                        raw_frames = raw_frames[:-2]
                    matched = color_match_frames_to_ref(raw_frames, ref_img)
                    write_frames_to_final_clip(matched, out_clip, exact_dur, target_n, w_out, h_out, fps_out, 24.0, crop_aspect=True)
                    log(f"  [{idx}/{len(todo)}] LTX-Video clip {shot['id']} ({dur:.2f}s) done in {time.time() - t0:.1f}s")
                except Exception as exc:
                    log(f"  WARN: LTX-Video failed on {shot['id']} ({exc}); queueing Depth-Anything-V2 parallax fallback.")
                    ltx_failed.append(shot)

            del ltx_pipe, embeds_cache
            clear_torch_mem()
        except Exception as exc:
            log(f"WARN: LTX-Video pipeline setup failed ({exc}); using Depth-Anything-V2 parallax for remaining shots.")
            ltx_failed = [s for s in todo if not (CLIP_DIR / f"{s['id']}.mp4").exists()]
    else:
        ltx_failed = todo

    if ltx_failed:
        from transformers import pipeline as hf_pipeline

        log(f"Stage 2C: Loading {DEPTH_MODEL_ID} for 3D Depth-Parallax on {len(ltx_failed)} shots...")
        depth_pipe = hf_pipeline(task="depth-estimation", model=DEPTH_MODEL_ID, device=0)
        for idx, shot in enumerate(ltx_failed, 1):
            out_clip = CLIP_DIR / f"{shot['id']}.mp4"
            if out_clip.exists():
                continue
            kf_path = KEYFRAME_DIR / f"{shot['id']}.png"
            t0 = time.time()
            render_depth_parallax_shot(shot, kf_path, out_clip, depth_pipe, w_out, h_out, fps_out)
            log(f"  [{idx}/{len(ltx_failed)}] 3D Depth-Parallax {shot['id']} done in {time.time() - t0:.1f}s")
        del depth_pipe
        clear_torch_mem()


def assemble_and_master(storyboard: dict[str, Any]) -> None:
    """Stage 3: Concat clips -> master Foley/narration audio -> Segment-Zero Malayalam captions -> final MP4 + QC."""
    shots = storyboard["shots"]
    total_dur = float(storyboard["meta"]["total_dur"])
    fps = int(storyboard["meta"]["fps"])

    concat_list = OUT_DIR / "clips_concat.txt"
    lines = []
    for shot in shots:
        clip = CLIP_DIR / f"{shot['id']}.mp4"
        if not clip.exists():
            raise FileNotFoundError(f"Missing generated clip: {clip}")
        lines.append(f"file '{clip.resolve()}'")
    concat_list.write_text("\n".join(lines) + "\n")

    video_base = OUT_DIR / "video_base.mp4"
    log("[1/4] Concatenating 17 animated documentary shots into video_base.mp4...")
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-f", "concat", "-safe", "0", "-i", str(concat_list),
            "-vf", f"fps={fps},format=yuv420p",
            "-c:v", "libx264", "-preset", "medium", "-crf", "14",
            "-t", f"{total_dur:.3f}",
            str(video_base),
        ],
        check=True,
    )

    log("[2/4] Synthesizing mastered audio track (trainmoonnar.mp3 + historical Foley)...")
    subprocess.run([sys.executable, "src/audio/sfx_synth.py"], cwd=ROOT, check=True)
    audio_path = OUT_DIR / "audio/master_mix.wav"
    if not audio_path.exists():
        audio_path = ROOT / "assets/audio/trainmoonnar.mp3"

    log("[3/4] Rendering 30fps Malayalam Segment-Zero caption overlay...")
    subprocess.run([sys.executable, "src/subtitles/malayalam_karaoke.py", "--fps", str(fps)], cwd=ROOT, check=True)
    sub_mov = OUT_DIR / "subtitles/subtitles_overlay.mov"

    log("[4/4] Compositing final 1080x1920 documentary master -> munnar_final_hq.mp4...")
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-i", str(video_base),
            "-i", str(sub_mov),
            "-i", str(audio_path),
            "-filter_complex", "[0:v][1:v]overlay=0:0:shortest=1,format=yuv420p[vout]",
            "-map", "[vout]", "-map", "2:a:0",
            "-c:v", "libx264", "-preset", "slow", "-crf", "15",
            "-c:a", "aac", "-b:a", "256k",
            "-t", f"{total_dur:.3f}",
            "-movflags", "+faststart",
            str(FINAL_MP4),
        ],
        check=True,
    )

    # Generate 4x4 QC contact sheet across the finished video
    qc_grid = OUT_DIR / "final_qc_grid.jpg"
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-i", str(FINAL_MP4),
            "-vf", "fps=1/4.7,scale=360:640,tile=4x4",
            "-frames:v", "1",
            str(qc_grid),
        ],
        check=True,
    )

    probe = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration,size:stream=codec_name,width,height,r_frame_rate",
         "-of", "json", str(FINAL_MP4)],
        text=True,
    )
    log(f"DONE -> {FINAL_MP4} ({FINAL_MP4.stat().st_size / 1e6:.2f} MB)\nQC grid -> {qc_grid}\n{probe}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Munnar Photorealistic AI Documentary GPU Pipeline")
    parser.add_argument("--preview", action="store_true", help="Generate & display 8 keyframe previews (4x2 grid) only")
    parser.add_argument(
        "--motion-mode",
        choices=("hybrid", "ltx", "parallax"),
        default="hybrid",
        help="Motion engine: hybrid (LTX-Video I2V + Depth fallback), ltx, or parallax (Depth-Anything-V2 3D)",
    )
    args = parser.parse_args()

    check_cuda()
    storyboard = json.loads(STORYBOARD_PATH.read_text(encoding="utf-8"))

    if args.preview:
        generate_keyframes(storyboard, preview_only=True)
        return

    generate_keyframes(storyboard, preview_only=False)
    generate_motion_clips(storyboard, motion_mode=args.motion_mode)
    assemble_and_master(storyboard)


if __name__ == "__main__":
    main()
