"""Mix narration + procedural score + frame-locked SFX, duck under voice, and master to -15.0 LUFS."""
import json
import os
import subprocess
import sys
import numpy as np
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import (  # noqa: E402
    SR,
    convolve_st,
    dbg,
    fades,
    integrated,
    limiter,
    lra,
    make_ir,
    ns,
    pan,
    place,
    read_wav,
    rng,
    st,
    true_peak,
    widen,
    write_wav,
)
from instruments import brush, fife, glock, m2f, pad, pluck, timpani, triangle, vibes  # noqa: E402
from sfx_gen import (  # noqa: E402
    CHAIN,
    WOOD,
    babble,
    breeze,
    clink,
    creak,
    hammer_hit,
    push_thump,
    splash_big,
    stroll_step,
    timber_tear,
    water_bed,
    whoosh,
    wood_crack,
)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
VOICE_WAV = os.path.join(ROOT, "public", "audio", "voice.wav")
WORDS_JSON = os.path.join(ROOT, "public", "audio", "words.json")
MIX_WAV = os.path.join(ROOT, "public", "audio", "mix.wav")

TARGET_LUFS = -15.0
CEIL_DBTP = -1.2


def ensure_stereo(x, r, ms=12.0, amount=0.7):
    arr = np.asarray(x, dtype=float)
    if arr.ndim == 2:
        return arr if arr.shape[0] == 2 else np.stack([arr[0], arr[0]])
    return widen(arr, r, ms, amount)


def build_music(n_samples: int, r: np.random.Generator) -> np.ndarray:
    """Light curious marimba/plucked groove matching animated explainer storytelling."""
    buf = np.zeros((2, n_samples))
    bpm = 112.0
    beat = 60.0 / bpm
    bar = 4 * beat
    chords = [(48, 52, 55), (53, 57, 60), (50, 53, 57), (55, 59, 62)]  # C - F - Dm - G
    n_bars = int(np.ceil((n_samples / SR) / bar))

    for b_idx in range(n_bars):
        t0 = b_idx * bar
        chord = chords[b_idx % len(chords)]
        if t0 < n_samples / SR:
            p = pad([m2f(m + 12) for m in chord], bar * 0.95, 0.35, r, att=0.18, rel=0.25)
            place(buf, p, t0, gain=0.16)
        for sub in range(8):
            ts = t0 + sub * (beat * 0.5)
            if ts >= n_samples / SR:
                break
            note = chord[sub % len(chord)] + (12 if sub % 4 == 2 else 0)
            pl = pluck(m2f(note), 0.55, r, dur=0.36, bright=0.45)
            place(buf, pan(pl, -0.25 if sub % 2 == 0 else 0.25), ts, gain=0.22)
            if sub % 2 == 1:
                place(buf, pan(brush(0.24, r, dur=0.12), 0.3), ts, gain=0.14)

    ir = make_ir(0.65, 19, hf=1.4)
    return buf * 0.85 + 0.15 * convolve_st(buf, ir)


def build_sfx(n_samples: int, r: np.random.Generator) -> np.ndarray:
    """Place frame-locked SFX cues at exact transition/reaction frames (f / 30.0)."""
    buf = np.zeros((2, n_samples))
    dur_total = n_samples / SR

    def put(sig, frame_idx: int, gain: float, p=0.0):
        t = frame_idx / 30.0
        if t < dur_total:
            arr = np.asarray(sig, dtype=float)
            if arr.ndim == 1:
                arr = pan(arr, p)
            place(buf, arr, t, gain=gain)

    # Shot 1 -> crane onto 1902? rail (f=95) & Shot 2 flash reveal (f=165)
    put(whoosh(0.32, r, peak=0.12, f_lo=280, f_hi=1800), 95, 0.32)
    put(whoosh(0.35, r, peak=0.15, f_lo=320, f_hi=2500), 163, 0.44)
    put(glock(1046.5, 0.7, r, dur=0.9) + triangle(0.4, r, dur=0.9, f=1568.0), 165, 0.28)
    put(vibes(m2f(72), 0.65, r, dur=0.6), 168, 0.20, p=-0.2)

    # Shot 3A: Survey office cut (f=310), rotary phone ring (f=325), APPROVED stamp slam (f=452)
    put(whoosh(0.28, r, peak=0.11, f_lo=300, f_hi=1700), 309, 0.30)
    for ring_f in (325, 333, 345, 353):
        put(clink(r, f0=2600.0, dur=0.18, bright=1.2), ring_f, 0.22, p=-0.25)
    put(push_thump(r) + wood_crack(r)[:ns(0.3)] * 0.35, 452, 0.42, p=0.15)
    put(glock(1318.5, 0.55, r, dur=0.7), 453, 0.22, p=0.15)

    # Shot 3B: Whip to 35 km mountain ridge (f=478) + rail spike hammering
    put(whoosh(0.30, r, peak=0.14, f_lo=400, f_hi=2400), 478, 0.38)
    for hf in (514, 538, 562, 586):
        put(hammer_hit(r, big=0.65), hf, 0.24, p=0.3)

    # Shot 4: Reject 2-rail (f=615) -> Ewing Bullock Monorail (f=693)
    put(whoosh(0.28, r, peak=0.12, f_lo=320, f_hi=1900), 615, 0.30)
    put(whoosh(0.32, r, peak=0.14, f_lo=350, f_hi=2200), 693, 0.36)
    put(creak(1.1, r, rate0=75, rate1=115, modes=WOOD), 710, 0.24, p=0.1)
    for sf in range(705, 845, 18):
        put(stroll_step(r, scuff=0.4), sf, 0.16, p=0.2)

    # Shot 5: Ewing balance wheel close-up (f=858) & townsfolk laughing whip (f=1085)
    put(whoosh(0.28, r, peak=0.12, f_lo=300, f_hi=1800), 858, 0.30)
    put(creak(1.6, r, rate0=62, rate1=98, modes=WOOD), 895, 0.22, p=-0.1)
    put(whoosh(0.30, r, peak=0.15, f_lo=420, f_hi=2500), 1085, 0.38)
    put(babble(1.4, r, base=165.0, scale=1.0, rate=5.0, active=0.85), 1094, 0.22, p=0.0)

    # Shot 6: 1908 Steam Narrow-Gauge Locomotive + Whistle + Chugs + Hero 3-phase jump
    put(whoosh(0.32, r, peak=0.14, f_lo=340, f_hi=2200), 1153, 0.36)
    steam_whistle_1 = fife(587.3, 0.75, vel=0.7, r=r) + fife(740.0, 0.75, vel=0.55, r=r)
    put(steam_whistle_1, 1164, 0.24, p=-0.15)
    for cf in range(1180, 1410, 8):
        put(brush(0.35, r, dur=0.18, swish=True), cf, 0.18, p=0.0)
    put(push_thump(r), 1336, 0.22, p=0.35)
    put(push_thump(r), 1356, 0.28, p=0.35)
    put(steam_whistle_1, 1372, 0.26, p=0.1)

    # Shot 7: Aerial Ropeway (f=1425)
    put(whoosh(0.30, r, peak=0.13, f_lo=350, f_hi=2100), 1425, 0.34)
    put(creak(1.4, r, rate0=95, rate1=145, modes=CHAIN), 1445, 0.20, p=-0.2)
    put(breeze(4.5, r, level=0.35, bright=1100), 1435, 0.20)

    # Shot 8: 1924 Great Flood & Landslide (f=1612..1761)
    put(whoosh(0.32, r, peak=0.15, f_lo=260, f_hi=1900), 1612, 0.36)
    put(timpani(58.0, vel=0.95, r=r, dur=1.8), 1634, 0.38, p=0.0)
    put(timber_tear(r, dur=0.9), 1642, 0.34, p=0.2)
    put(splash_big(r), 1658, 0.36, p=-0.1)
    put(water_bed(3.8, r, close=0.9), 1636, 0.26)
    put(timpani(52.0, vel=0.85, r=r, dur=1.6), 1700, 0.32, p=0.1)

    # Shot 9: Abandoned line (f=1761) -> Tata Tea Office whip (f=1882)
    put(breeze(3.2, r, level=0.3, bright=850), 1765, 0.18)
    put(whoosh(0.30, r, peak=0.14, f_lo=380, f_hi=2300), 1882, 0.34)
    put(vibes(m2f(69), 0.55, r, dur=0.7), 1888, 0.18, p=0.15)

    # Shot 10: Aluminium Bridge (f=1977) -> Top Station Sunset Finale (f=2079)
    put(whoosh(0.28, r, peak=0.12, f_lo=320, f_hi=1900), 1977, 0.30)
    put(water_bed(2.8, r, close=0.45), 1985, 0.16)
    put(whoosh(0.32, r, peak=0.14, f_lo=380, f_hi=2300), 2079, 0.36)
    put(glock(1046.5, 0.6, r, dur=1.1) + triangle(0.35, r, dur=1.1, f=1568.0), 2195, 0.24, p=0.0)
    put(vibes(m2f(72), 0.6, r, dur=1.0), 2200, 0.20, p=-0.15)

    return buf


def build_duck_curve(n_samples: int, words: list[dict]) -> np.ndarray:
    dk = np.zeros(n_samples)
    for w in words:
        a = max(0, ns(float(w["s"]) - 0.04))
        b = min(n_samples, ns(float(w["e"]) + 0.06))
        dk[a:b] = -5.2
    return ndimage.uniform_filter1d(dk, ns(0.09), mode="nearest")


def main():
    with open(WORDS_JSON, encoding="utf-8") as f:
        meta = json.load(f)
    words = meta.get("words", [])

    if os.path.exists(VOICE_WAV):
        v_raw, sr = read_wav(VOICE_WAV)
        assert sr == SR, f"Expected {SR}Hz voice.wav, got {sr}"
        v = st(v_raw)
    else:
        dur_fallback = float(meta.get("durationSec", 75.6506))
        v = np.zeros((2, ns(dur_fallback)))

    n_samples = v.shape[1]
    dur_total = n_samples / SR

    r = rng(2026)
    m_raw = build_music(n_samples, r)
    s_raw = build_sfx(n_samples, r)

    has_voice = np.max(np.abs(v)) > 1e-4
    v_lufs = integrated(v) if has_voice else -16.0
    m_lufs = integrated(m_raw)
    s_lufs = integrated(s_raw)
    m_gain = dbg((v_lufs - 11.5) - m_lufs) if np.isfinite(m_lufs) else 0.0
    s_gain = dbg((v_lufs - 9.0) - s_lufs) if np.isfinite(s_lufs) else 0.0

    dk = build_duck_curve(n_samples, words) if has_voice else np.zeros(n_samples)
    m = m_raw * m_gain * dbg(dk)[None, :]
    s = s_raw * s_gain * dbg(dk * 0.45)[None, :]

    mix0 = v + m + s
    end_idx = ns(max(0.0, dur_total - 0.04))
    mix0[:, end_idx:] *= np.linspace(1.0, 0.0, n_samples - end_idx)[None, :]

    gain_db = TARGET_LUFS - integrated(mix0)
    for _ in range(5):
        y, _ = limiter(mix0 * dbg(gain_db), ceil_db=CEIL_DBTP)
        cur_i = integrated(y)
        if abs(cur_i - TARGET_LUFS) < 0.03:
            break
        gain_db += TARGET_LUFS - cur_i

    y = fades(y, 0.002, 0.035)
    write_wav(MIX_WAV, y, bits=24)
    print(f"mix.wav written: {n_samples} samples ({dur_total:.3f}s), I={integrated(y):.2f} LUFS, TP={true_peak(y):.2f} dBTP, LRA={lra(y):.1f} LU")

    eb = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", MIX_WAV, "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True,
        text=True,
        timeout=120,
    )
    idx = eb.stderr.rfind("Summary:")
    print(eb.stderr[idx:] if idx >= 0 else eb.stderr[-800:])


if __name__ == "__main__":
    main()
