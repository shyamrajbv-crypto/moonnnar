#!/usr/bin/env python3
"""
Renders crisp Unicode Malayalam word-by-word karaoke subtitles + hook/term overlays
strictly inside the Instagram Reels 9:16 safe zone (1080x1920 RGBA PNG frames / MOV overlay).

Safe-zone geometry on 1080x1920:
  - Top clearance:    y >= 250 px
  - Bottom clearance: y <= 1500 px (well above Reels bottom caption/audio overlay)
  - Right clearance:  x <= 930 px (well clear of Like/Comment/Share buttons)
  - Left clearance:   x >= 70 px
"""
import json
import os
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
def _pick_font(candidates: list[str]) -> str:
    for p in candidates:
        if os.path.exists(p):
            return p
    return candidates[0]


FONT_SANS = _pick_font([
    "assets/fonts/NotoSansMalayalam-VF.ttf",
    "/system/fonts/NotoSansMalayalam-VF.ttf",
    "/usr/share/fonts/truetype/noto/NotoSansMalayalam-Bold.ttf",
    "/usr/share/fonts/truetype/noto/NotoSansMalayalam-Regular.ttf",
])
FONT_SERIF = _pick_font([
    "assets/fonts/NotoSerifMalayalam-VF.ttf",
    "/system/fonts/NotoSerifMalayalam-VF.ttf",
    "/usr/share/fonts/truetype/noto/NotoSerifMalayalam-Bold.ttf",
])

SAFE_X_MIN = 76
SAFE_X_MAX = 924
SAFE_CENTER_X = (SAFE_X_MIN + SAFE_X_MAX) // 2  # 500 px (shifted left of right-side Reels icons)
SAFE_MAX_W = SAFE_X_MAX - SAFE_X_MIN - 48       # 800 px max text width
SUB_CENTER_Y = 1340                             # lower-middle safe area (clear of bottom 420px)

WHITE = (255, 255, 255, 255)
ACTIVE_YELLOW = (255, 218, 28, 255)   # #FFDA1C
ACTIVE_BRIGHT = (255, 232, 48, 255)
STROKE_DARK = (14, 12, 18, 255)
SHADOW_COL = (0, 0, 0, 165)


def load_font(path: str, size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    f = ImageFont.truetype(path, size)
    if bold:
        try:
            f.set_variation_by_axes([700, 100])
        except Exception:
            try:
                f.set_variation_by_axes([700])
            except Exception:
                pass
    return f


def layout_karaoke_lines(words: list[dict], font: ImageFont.FreeTypeFont, draw: ImageDraw.ImageDraw, max_w: int):
    space_w = draw.textlength(" ", font=font)
    lines = []
    cur_line = []
    cur_w = 0.0
    for w in words:
        txt = w["w"]
        ww = draw.textlength(txt, font=font)
        add_w = ww if not cur_line else space_w + ww
        if cur_line and cur_w + add_w > max_w:
            lines.append((cur_line, cur_w))
            cur_line = [(w, ww)]
            cur_w = ww
        else:
            cur_line.append((w, ww))
            cur_w += add_w
    if cur_line:
        lines.append((cur_line, cur_w))
    return lines


def chunk_words_for_shorts(words: list[dict]) -> list[list[dict]]:
    """Group narration words into punchy 1-2 word Segment-Zero caption chunks."""
    chunks = []
    cur = []
    cur_len = 0
    for w in words:
        wlen = len(w["w"])
        if cur and (len(cur) >= 2 or cur_len + wlen > 15):
            chunks.append(cur)
            cur = [w]
            cur_len = wlen
        else:
            cur.append(w)
            cur_len += wlen + 1
    if cur:
        chunks.append(cur)
    return chunks


def pick_active_chunk(words: list[dict], t: float) -> list[dict]:
    chunks = chunk_words_for_shorts(words)
    if not chunks:
        return words
    for ch in chunks:
        c_start = ch[0]["t"] - 0.03
        c_end = ch[-1]["end"] + 0.05
        if c_start <= t <= c_end:
            return ch
    # Nearest chunk fallback
    best = min(chunks, key=lambda ch: min(abs(t - ch[0]["t"]), abs(t - ch[-1]["end"])))
    return best


def draw_karaoke_box(im: Image.Image, draw: ImageDraw.ImageDraw, caption: dict, t: float):
    chunk = pick_active_chunk(caption["words"], t)
    font_size = 72
    font = load_font(FONT_SANS, font_size, bold=True)
    lines = layout_karaoke_lines(chunk, font, draw, SAFE_MAX_W)
    while len(lines) > 2 and font_size > 46:
        font_size -= 4
        font = load_font(FONT_SANS, font_size, bold=True)
        lines = layout_karaoke_lines(chunk, font, draw, SAFE_MAX_W)

    line_h = int(font_size * 1.32)
    total_h = len(lines) * line_h
    space_w = draw.textlength(" ", font=font)

    # Render soft blurred drop shadow on a scratch layer (zero dark rectangle box!)
    shad = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shad)
    y_cursor = SUB_CENTER_Y - total_h * 0.5 + line_h * 0.5
    for line_items, line_w in lines:
        x_cursor = SAFE_CENTER_X - line_w * 0.5
        for w_obj, ww in line_items:
            sd.text(
                (x_cursor + 4, y_cursor + 6),
                w_obj["w"],
                font=font,
                fill=SHADOW_COL,
                anchor="lm",
                stroke_width=13,
                stroke_fill=SHADOW_COL,
            )
            x_cursor += ww + space_w
        y_cursor += line_h
    shad = shad.filter(ImageFilter.GaussianBlur(7))
    im.alpha_composite(shad)

    # Crisp Segment Zero outlined text directly over the 3D scene
    y_cursor = SUB_CENTER_Y - total_h * 0.5 + line_h * 0.5
    for line_items, line_w in lines:
        x_cursor = SAFE_CENTER_X - line_w * 0.5
        for w_obj, ww in line_items:
            w_txt = w_obj["w"]
            is_active = (w_obj["t"] - 0.03) <= t <= (w_obj["end"] + 0.05)
            fill_col = ACTIVE_BRIGHT if (is_active and len(chunk) > 1) else WHITE
            draw.text(
                (x_cursor, y_cursor),
                w_txt,
                font=font,
                fill=fill_col,
                anchor="lm",
                stroke_width=12,
                stroke_fill=STROKE_DARK,
            )
            x_cursor += ww + space_w
        y_cursor += line_h


def draw_top_cards(draw: ImageDraw.ImageDraw, texts: list[dict], t: float):
    # Clean, non-intrusive outlined era watermark (no opaque dark box blocking sky/3D diorama)
    for item in texts:
        if not (item["from"] <= t < item["to"]):
            continue
        role = item.get("role")
        if role == "hook":
            continue
        txt = item["text"]
        font = load_font(FONT_SANS, 34, bold=True)
        draw.text(
            (SAFE_CENTER_X, 240),
            txt,
            font=font,
            fill=(248, 250, 252, 225),
            anchor="mm",
            stroke_width=7,
            stroke_fill=STROKE_DARK,
        )
        break


def render_overlay_frame(timeline: dict, t: float) -> Image.Image:
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)

    # Active karaoke phrase
    for cap in timeline.get("captions", []):
        if cap["from"] <= t < cap["to"]:
            draw_karaoke_box(im, draw, cap, t)
            break

    # Active top hook or historical term badge
    draw_top_cards(draw, timeline.get("texts", []), t)
    return im


def build_subtitle_mov(timeline_path: Path, out_dir: Path, fps: int = 60, max_dur: float | None = None):
    tl = json.loads(timeline_path.read_text())
    dur = float(max_dur or tl["meta"]["dur"])
    out_dir.mkdir(parents=True, exist_ok=True)
    frames_dir = out_dir / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)

    # Collect exact event cut timestamps where text or active word changes
    cuts = {0.0, dur}
    for cap in tl.get("captions", []):
        if cap["from"] < dur:
            cuts.add(round(cap["from"], 3))
        if cap["to"] < dur:
            cuts.add(round(cap["to"], 3))
        for w in cap.get("words", []):
            if w["t"] < dur:
                cuts.add(round(max(0.0, w["t"] - 0.03), 3))
            if w["end"] < dur:
                cuts.add(round(min(dur, w["end"] + 0.05), 3))
    for txt in tl.get("texts", []):
        if txt["from"] < dur:
            cuts.add(round(txt["from"], 3))
        if txt["to"] < dur:
            cuts.add(round(txt["to"], 3))

    sorted_cuts = sorted(c for c in cuts if 0.0 <= c <= dur)
    concat_lines = []
    cache = {}
    for a, b in zip(sorted_cuts, sorted_cuts[1:]):
        if b - a < 0.004:
            continue
        mid = (a + b) * 0.5
        im = render_overlay_frame(tl, mid)
        idx = len(cache)
        png_path = frames_dir / f"sub_{idx:04d}.png"
        im.save(png_path)
        cache[idx] = png_path
        concat_lines.append(f"file '{png_path.name}'")
        concat_lines.append(f"duration {b - a:.4f}")
    if cache:
        last_png = cache[len(cache) - 1]
        concat_lines.append(f"file '{last_png.name}'")

    list_file = frames_dir / "list.txt"
    list_file.write_text("\n".join(concat_lines) + "\n")
    mov_path = out_dir / "subtitles_overlay.mov"
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-f", "concat", "-safe", "0", "-i", str(list_file),
            "-vf", f"fps={fps},format=rgba",
            "-c:v", "png", "-t", f"{dur:.3f}",
            str(mov_path),
        ],
        check=True,
    )
    print(f"Built {mov_path} ({len(cache)} unique overlay states, {dur:.3f}s @ {fps}fps)")
    return mov_path


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "--still":
        tl = json.loads(Path("timeline.json").read_text())
        t_val = float(sys.argv[2])
        out_p = Path(sys.argv[3]) if len(sys.argv) >= 4 else Path("out/stills/sub_test.png")
        out_p.parent.mkdir(parents=True, exist_ok=True)
        render_overlay_frame(tl, t_val).save(out_p)
        print("Saved subtitle overlay still:", out_p)
    else:
        fps_arg = 60
        if "--fps" in sys.argv:
            idx = sys.argv.index("--fps")
            if idx + 1 < len(sys.argv):
                fps_arg = int(sys.argv[idx + 1])
        build_subtitle_mov(Path("timeline.json"), Path("out/subtitles"), fps=fps_arg)
