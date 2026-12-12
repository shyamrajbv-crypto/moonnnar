#!/usr/bin/env python3
"""
Deterministic 48 kHz stereo Foley & ambient score synthesizer driven strictly by timeline.json.
Mixes synthesized historical sound design underneath the untouched trainmoonnar.mp3 narration,
respects planned silences before the 1924 flood payoff, and masters via two-pass loudnorm (-14 LUFS).
"""
import json
import math
import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, filtfilt

SR = 48000
_VOICE_CANDIDATES = [
    Path("assets/audio/trainmoonnar.mp3"),
    Path("voice.mp3"),
    Path("/data/user/0/ai.antigem/files/home/.antigem/uploads/cb7f1520f38440b2/trainmoonnar.mp3"),
]
VOICE_MP3 = next((p for p in _VOICE_CANDIDATES if p.exists()), _VOICE_CANDIDATES[0])


def seeded_noise(n_samples: int, seed: int = 1902) -> np.ndarray:
    rng = np.random.default_rng(seed)
    return rng.standard_normal(n_samples)


def bandpass(x: np.ndarray, lo: float, hi: float) -> np.ndarray:
    b, a = butter(3, [lo / (SR * 0.5), min(0.98, hi / (SR * 0.5))], btype="band")
    return filtfilt(b, a, x)


def lowpass(x: np.ndarray, cutoff: float) -> np.ndarray:
    b, a = butter(3, min(0.98, cutoff / (SR * 0.5)), btype="low")
    return filtfilt(b, a, x)


def fade_edges(x: np.ndarray, fade_in_s: float = 0.025, fade_out_s: float = 0.05) -> np.ndarray:
    n = len(x)
    fi = min(n, int(fade_in_s * SR))
    fo = min(n, int(fade_out_s * SR))
    out = x.copy()
    if fi > 0:
        out[:fi] *= np.linspace(0, 1, fi)
    if fo > 0:
        out[-fo:] *= np.linspace(1, 0, fo)
    return out


def synth_sfx(name: str, dur_s: float, seed: int) -> np.ndarray:
    n = int(dur_s * SR)
    t = np.arange(n) / SR
    if name == "wind_tea_valley":
        nz = bandpass(seeded_noise(n, seed), 180, 950)
        mod = 0.55 + 0.45 * np.sin(2 * np.pi * 0.25 * t)
        return fade_edges(nz * mod * 0.35, 0.2, 0.5)

    if name in ("earth_chime", "iron_rail_ring"):
        freqs = [440.0, 882.0, 1326.0] if name == "iron_rail_ring" else [293.66, 587.3, 880.0]
        sig = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * (2.2 + i * 1.4)) / (i + 1) for i, f in enumerate(freqs))
        return fade_edges(sig * 0.45, 0.025, 0.2)

    if name == "pickaxe_clink":
        sig = np.zeros(n)
        for hit_t in [0.1, 0.9, 1.75, 2.6]:
            idx = int(hit_t * SR)
            if idx + int(0.4 * SR) < n:
                lt = np.arange(int(0.4 * SR)) / SR
                clang = (np.sin(2 * np.pi * 1680 * lt) + 0.6 * np.sin(2 * np.pi * 2410 * lt)) * np.exp(-lt * 16)
                sig[idx : idx + len(clang)] += clang * 0.5
        return fade_edges(sig, 0.025, 0.1)

    if name == "bullock_bells":
        sig = np.zeros(n)
        for step in np.arange(0.05, dur_s - 0.35, 0.68):
            idx = int(step * SR)
            lt = np.arange(int(0.32 * SR)) / SR
            bell = (np.sin(2 * np.pi * 1175 * lt) + 0.5 * np.sin(2 * np.pi * 2350 * lt)) * np.exp(-lt * 12)
            # Soft hoof thud
            thud = lowpass(seeded_noise(len(lt), seed + idx), 220) * np.exp(-lt * 22) * 1.6
            sig[idx : idx + len(lt)] += (bell * 0.28 + thud * 0.4)
        return fade_edges(sig, 0.03, 0.2)

    if name == "wheel_clack":
        sig = np.zeros(n)
        for k, ct in enumerate(np.arange(0.15, dur_s - 0.3, 0.52)):
            idx = int(ct * SR)
            lt = np.arange(int(0.2 * SR)) / SR
            clack = bandpass(seeded_noise(len(lt), seed + k), 220, 1400) * np.exp(-lt * 26)
            sig[idx : idx + len(lt)] += clack * 0.45
        return fade_edges(sig, 0.03, 0.15)

    if name == "chuckle_crowd":
        sig = np.zeros(n)
        for k, pt in enumerate([0.1, 0.34, 0.6, 0.85, 1.15]):
            idx = int(pt * SR)
            if idx + int(0.22 * SR) < n:
                lt = np.arange(int(0.22 * SR)) / SR
                f0 = 240 + (k % 3) * 45
                vo = np.sin(2 * np.pi * f0 * lt) * np.exp(-lt * 14) * 0.25
                sig[idx : idx + len(lt)] += vo
        return fade_edges(sig, 0.025, 0.1)

    if name == "steam_chuff":
        sig = np.zeros(n)
        rate = 0.24
        for k, ct in enumerate(np.arange(0.05, dur_s - 0.25, rate)):
            idx = int(ct * SR)
            lt = np.arange(int(0.2 * SR)) / SR
            chuff = bandpass(seeded_noise(len(lt), seed + k), 200, 2200) * np.exp(-lt * 14)
            sig[idx : idx + len(lt)] += chuff * 0.55
        return fade_edges(sig, 0.03, 0.25)

    if name in ("steam_whistle", "distant_whistle_echo"):
        # Authentic two-tone British narrow-gauge brass steam whistle (D5 + F#5 + A5)
        amp = 0.42 if name == "steam_whistle" else 0.22
        env = np.sin(np.pi * np.clip(t / dur_s, 0, 1)) ** 0.55
        chord = (
            0.55 * np.sin(2 * np.pi * 587.33 * t)
            + 0.35 * np.sin(2 * np.pi * 739.99 * t)
            + 0.28 * np.sin(2 * np.pi * 880.0 * t)
        )
        breath = bandpass(seeded_noise(n, seed), 500, 2600) * 0.15
        sig = (chord + breath) * env * amp
        if name == "distant_whistle_echo":
            sig = lowpass(sig, 1800)
        return fade_edges(sig, 0.04, 0.25)

    if name == "ropeway_pulley":
        hum = np.sin(2 * np.pi * 110 * t) * 0.15 + np.sin(2 * np.pi * 165 * t) * 0.1
        clink = bandpass(seeded_noise(n, seed), 400, 1600) * (0.3 + 0.25 * np.sin(2 * np.pi * 2.1 * t)) * 0.25
        return fade_edges(hum + clink, 0.05, 0.25)

    if name in ("thunder_landslide", "bridge_crash_water"):
        # Deep sub-bass impact + cracking timber + rushing floodwater roar (Hero Payoff!)
        sub = np.sin(2 * np.pi * (55 * np.exp(-t * 0.6) + 32) * t) * np.exp(-t * 1.4) * 0.85
        roar = lowpass(seeded_noise(n, seed), 1100) * 0.65
        crack = bandpass(seeded_noise(n, seed + 5), 600, 3400) * np.exp(-t * 5.5) * 0.7
        return fade_edges(sub + roar + crack, 0.025, 0.4)

    if name == "quiet_drip":
        sig = np.zeros(n)
        for k, dt in enumerate([0.3, 1.15, 2.0]):
            idx = int(dt * SR)
            if idx + int(0.18 * SR) < n:
                lt = np.arange(int(0.18 * SR)) / SR
                f = 920 + lt * 1200
                drip = np.sin(2 * np.pi * f * lt) * np.exp(-lt * 24) * 0.3
                sig[idx : idx + len(lt)] += drip
        return fade_edges(sig, 0.025, 0.1)

    return np.zeros(n)


def build_score_and_sfx(timeline_path: Path, out_mix: Path):
    tl = json.loads(timeline_path.read_text())
    dur = float(tl["meta"]["dur"])
    n_total = int(round(dur * SR))
    t = np.arange(n_total) / SR

    # 1. Gentle D-pentatonic ambient acoustic drone (muted in planned silences!)
    drone = (
        0.18 * np.sin(2 * np.pi * 146.83 * t)
        + 0.11 * np.sin(2 * np.pi * 220.00 * t)
        + 0.07 * np.sin(2 * np.pi * 293.66 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.18 * t))
    )
    bed_env = np.ones(n_total) * 0.22
    # Fade score into genuine silence across every planned silence window
    for sil in tl.get("silences", []):
        a = max(0, int((sil["from"] - 0.12) * SR))
        b = min(n_total, int((sil["to"] + 0.04) * SR))
        if b > a:
            bed_env[a:b] = 0.0
    bed_env = lowpass(bed_env, 12.0)
    bed_env = np.clip(bed_env, 0.0, 1.0)
    music_l = drone * bed_env
    music_r = drone * bed_env * 0.96

    # 2. Place SFX anchored to timeline beats
    beats = {}
    for sc in tl["scenes"]:
        for bname, bt in sc.get("beats", {}).items():
            beats[f"{sc['id']}.{bname}"] = float(bt)

    sfx_l = np.zeros(n_total)
    sfx_r = np.zeros(n_total)
    sfx_durs = {
        "wind_tea_valley": 4.2,
        "earth_chime": 2.4,
        "pickaxe_clink": 3.4,
        "iron_rail_ring": 1.8,
        "bullock_bells": 4.6,
        "wheel_clack": 5.0,
        "chuckle_crowd": 1.6,
        "steam_chuff": 6.5,
        "steam_whistle": 1.8,
        "ropeway_pulley": 4.5,
        "thunder_landslide": 4.2,
        "bridge_crash_water": 2.8,
        "quiet_drip": 2.3,
        "distant_whistle_echo": 2.2,
    }

    for idx, cue in enumerate(tl.get("sfx", [])):
        t_cue = beats.get(cue["at"], 0.0) + float(cue.get("offset", 0.0))
        d_s = sfx_durs.get(cue["src"], 2.0)
        gain = float(cue.get("gain", 0.22))
        wav = synth_sfx(cue["src"], d_s, 300 + idx * 37)
        peak = max(1e-6, float(np.max(np.abs(wav))))
        wav = (wav / peak) * gain
        start_i = max(0, int(t_cue * SR))
        end_i = min(n_total, start_i + len(wav))
        if end_i > start_i:
            seg = wav[: end_i - start_i]
            sfx_l[start_i:end_i] += seg
            sfx_r[start_i:end_i] += seg * (0.94 if idx % 2 else 1.0)

    # Zero out SFX during planned silences so silence gate passes cleanly
    for sil in tl.get("silences", []):
        a = max(0, int(sil["from"] * SR))
        b = min(n_total, int(sil["to"] * SR))
        if b > a:
            sfx_l[a:b] = 0.0
            sfx_r[a:b] = 0.0

    # Combine bed + SFX into stereo WAV
    bed_l = np.clip(music_l + sfx_l, -0.95, 0.95)
    bed_r = np.clip(music_r + sfx_r, -0.95, 0.95)
    stereo = np.stack([bed_l, bed_r], axis=1)
    pcm = (stereo * 32767.0).astype(np.int16)

    out_mix.parent.mkdir(parents=True, exist_ok=True)
    bed_wav = out_mix.parent / "sfx_bed.wav"
    with wave.open(str(bed_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    # 3. Mix untouched voice (trainmoonnar.mp3) + ducked bed -> 2-pass loudnorm (-14 LUFS, TP <= -1.5 dBTP)
    raw_mix = out_mix.parent / "raw_mix.wav"
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-i", str(VOICE_MP3),
            "-i", str(bed_wav),
            "-filter_complex",
            "[0:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.0[vo];"
            "[1:a]aresample=48000,volume=0.38[bed];"
            "[vo][bed]amix=inputs=2:duration=first:normalize=0[out]",
            "-map", "[out]", "-t", f"{dur:.3f}",
            str(raw_mix),
        ],
        check=True,
    )

    # Pass 1 loudnorm measurement
    probe = subprocess.run(
        [
            "ffmpeg", "-i", str(raw_mix),
            "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json",
            "-f", "null", "-",
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=True,
    )
    js_start = probe.stderr.rfind("{")
    js_end = probe.stderr.rfind("}") + 1
    stats = json.loads(probe.stderr[js_start:js_end])

    # Pass 2 loudnorm apply
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-i", str(raw_mix),
            "-af",
            f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={stats['input_i']}:measured_LRA={stats['input_lra']}:"
            f"measured_TP={stats['input_tp']}:measured_thresh={stats['input_thresh']}:offset={stats['target_offset']}:linear=true",
            "-ar", "48000", "-ac", "2",
            str(out_mix),
        ],
        check=True,
    )
    print(f"Mastered audio mix -> {out_mix} (input_i={stats['input_i']} LUFS -> target -14.0 LUFS)")


if __name__ == "__main__":
    build_score_and_sfx(Path("timeline.json"), Path("out/audio/master_mix.wav"))
