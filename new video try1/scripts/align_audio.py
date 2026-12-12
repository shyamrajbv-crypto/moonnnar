#!/usr/bin/env python3
"""
Deterministic acoustic-anchored word alignment for pre-recorded Malayalam narration (trainmoonnar.mp3).
Replaces TTS synthesis when user supplies a mastered/recorded voiceover file, generating
public/audio/words.json with exact duration, monotonic word intervals, line spans, and silence windows.
"""
import json
import os
import re
import subprocess
import tempfile
import wave
import numpy as np
from scipy.ndimage import binary_closing, binary_opening

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MP3_PATH = os.path.join(ROOT, "trainmoonnar.mp3")
OUT_WORDS = os.path.join(ROOT, "public", "audio", "words.json")
FPS = 30

# Phrase-locked mapping matching detected acoustic pauses in trainmoonnar.mp3.
# Each entry: (line_id, seg_indices_start, seg_indices_end_inclusive, text)
PHRASE_SPEC = [
    ("hook_q1", 0, 0, "ഇന്ന് നമ്മൾ കാണുന്ന മൂന്നാറിലെ തേയിലത്തോട്ടങ്ങൾക്കിടയിലൂടെ"),
    ("hook_q2", 1, 1, "പണ്ട്"),
    ("hook_q3", 2, 2, "ഒരു തീവണ്ടി ഓടിയിരുന്ന കാര്യം നിങ്ങൾക്കറിയാമോ?"),
    ("story_a", 3, 3, "ആരും അറിയാതെ മണ്ണടിഞ്ഞുപോയ"),
    ("story_b", 4, 4, "കേരളത്തിലെ ആ റെയിൽപ്പാതയുടെ കഥയാണിത്!"),
    ("yr_1902", 5, 5, "1902-ലാണ്"),
    ("kdh_tea", 6, 6, "കണ്ണൻ ദേവൻ മലനിരകളിലെ തേയിലപ്പെട്ടികൾ"),
    ("top_stn", 7, 7, "ടോപ് സ്റ്റേഷനിൽ എത്തിക്കാൻ"),
    ("brit_35", 8, 8, "ബ്രിട്ടീഷുകാർ 35 കിലോമീറ്റർ നീളമുള്ള"),
    ("kvr_name", 9, 9, "'കുണ്ടള വാലി റെയിൽവേ' നിർമ്മിച്ചത്."),
    ("mono_neg", 10, 10, "തുടക്കത്തിൽ ഇതൊരു സാധാരണ ട്രെയിൻ ആയിരുന്നില്ല—"),
    ("mono_ox1", 11, 12, "ഒരൊറ്റ ഇരുമ്പ് പാളത്തിലൂടെ കാളകൾ വലിച്ചുകൊണ്ടുപോകുന്ന"),
    ("mono_ox2", 13, 13, "ഇന്ത്യയിലെ ആദ്യത്തെ മോണോറെയിൽ ആയിരുന്നു അത്!"),
    ("ewing_1", 14, 14, "ബാലൻസ് തെറ്റാതിരിക്കാൻ ഒരു ചെറിയ ചക്രം ഇരുമ്പ് പാളത്തിലും,"),
    ("ewing_2", 15, 15, "ഒരു വലിയ ചക്രം മൺപാതയിലുമായി ഓടുന്ന വിചിത്രമായ 'യൂവിങ് സിസ്റ്റം' ആയിരുന്നു ഇതിന്."),
    ("laugh", 16, 16, "അന്ന് പലരും ഈ വണ്ടി കണ്ട് ചിരിച്ചു."),
    ("yr_1908", 17, 17, "പിന്നീട് 1908-ൽ"),
    ("steam_1", 18, 18, "ഇത് ആവി എൻജിൻ ഓടുന്ന നാരോ ഗേജ് തീവണ്ടിയായി മാറി,"),
    ("steam_2", 19, 19, "മൂന്നാറിൽ നിന്ന് മാട്ടുപ്പെട്ടി വഴി"),
    ("steam_3", 20, 20, "ടോപ് സ്റ്റേഷനിലേക്ക് ചൂളം വിളിച്ചു പാഞ്ഞു."),
    ("rope_1", 21, 21, "അവിടെ നിന്ന് അഞ്ച് കിലോമീറ്റർ"),
    ("rope_2", 22, 22, "താഴെ തമിഴ്നാട്ടിലെ കൊട്ടഗുഡിയിലേക്ക് റോപ്പ്‌വേ വഴിയാണ് തേയിലപ്പെട്ടികൾ ഇറക്കിയിരുന്നത്!"),
    ("flood_but", 23, 23, "പക്ഷേ"),
    ("flood_main", 24, 24, "1924-ലെ ആ ഭീകരമായ 'തൊണ്ണൂറ്റൊൻപതിലെ വെള്ളപ്പൊക്കത്തിൽ' മൂന്നാറിലെ മലയിടിഞ്ഞ് പാളങ്ങളും പാലങ്ങളും പൂർണ്ണമായി ഒലിച്ചുപോയി."),
    ("never_rebuilt", 25, 27, "പിന്നീട് ആ പാത ഒരിക്കലും പുനർനിർമ്മിച്ചില്ല—"),
    ("legacy_tata", 28, 30, "ഇന്നും ടാറ്റാ ടീ ഓഫീസായി മാറിയ പഴയ മൂന്നാർ സ്റ്റേഷനും,"),
    ("legacy_bridge", 31, 32, "റോഡ് പാലമായ അലുമിനിയം ബ്രിഡ്ജും,"),
    ("legacy_top", 33, 33, "ടോപ് സ്റ്റേഷനിലെ അവശിഷ്ടങ്ങളും"),
    ("legacy_lost", 34, 34, "ആ മറഞ്ഞുപോയ തീവണ്ടിയുടെ"),
    ("legacy_end", 35, 35, "കഥ പറയുന്നു!"),
]


def phonetic_weight(tok: str) -> float:
    """Estimate spoken weight of a Malayalam/numeric token."""
    s = tok.strip(".,!?'\"—-")
    # Expand Malayalam year/number spoken length
    s = s.replace("1902", "ആയിരത്തിത്തൊള്ളായിരത്തിരണ്ട്")
    s = s.replace("1908", "ആയിരത്തിത്തൊള്ളായിരത്തിയെട്ട്")
    s = s.replace("1924", "ആയിരത്തിത്തൊള്ളായിരത്തിഇരുപത്തിനാല്")
    s = s.replace("35", "മുപ്പത്തിയഞ്ച്")
    # Count Malayalam base letters + vowel signs (excluding virama/punctuation)
    chars = [c for c in s if not re.match(r"[\s\.,!?\-\—'\"്]", c)]
    return max(2.0, float(len(chars)))


def analyze_audio(mp3_path: str):
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        wav_path = tf.name
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-i", mp3_path, "-ar", "48000", "-ac", "1", wav_path],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        with wave.open(wav_path, "rb") as wf:
            sr = wf.getframerate()
            n = wf.getnframes()
            raw = np.frombuffer(wf.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    finally:
        if os.path.exists(wav_path):
            os.remove(wav_path)

    dur = n / sr
    hop = int(sr * 0.01)
    rms = np.array([np.sqrt(np.mean(raw[i:i + hop] ** 2)) for i in range(0, len(raw) - hop, hop)])
    db = 20.0 * np.log10(np.maximum(rms, 1e-7))

    active = db > -36.0
    closed = binary_closing(active, structure=np.ones(14))
    opened = binary_opening(closed, structure=np.ones(5))

    segments = []
    in_seg = False
    s0 = 0
    for i, v in enumerate(opened):
        if v and not in_seg:
            s0 = i
            in_seg = True
        elif not v and in_seg:
            segments.append((s0 * 0.01, i * 0.01))
            in_seg = False
    if in_seg:
        segments.append((s0 * 0.01, len(opened) * 0.01))

    return dur, rms, segments


def snap_to_valley(rms: np.ndarray, t_guess: float, t_min: float, t_max: float, radius: float = 0.08) -> float:
    lo = max(t_min, t_guess - radius)
    hi = min(t_max, t_guess + radius)
    i0 = max(0, int(round(lo * 100)))
    i1 = min(len(rms), int(round(hi * 100)))
    if i1 <= i0 + 1:
        return t_guess
    best = i0 + int(np.argmin(rms[i0:i1]))
    return best * 0.01


def main():
    dur, rms, segments = analyze_audio(MP3_PATH)
    assert len(segments) == 36, f"Expected 36 speech segments, got {len(segments)}"
    total_frames = int(round(dur * FPS))

    words_out = []
    lines_out = {}

    for lid, s_idx, e_idx, text in PHRASE_SPEC:
        t0 = segments[s_idx][0]
        t1 = segments[e_idx][1]
        tokens = text.split()
        weights = [phonetic_weight(tok) for tok in tokens]
        tot_w = sum(weights)

        # Initial proportional boundaries, then snap internal splits to local RMS energy valleys
        boundaries = [t0]
        acc = 0.0
        for idx in range(len(tokens) - 1):
            acc += weights[idx]
            guess = t0 + (t1 - t0) * (acc / tot_w)
            snapped = snap_to_valley(rms, guess, boundaries[-1] + 0.06, t1 - 0.06 * (len(tokens) - 1 - idx), radius=0.07)
            boundaries.append(snapped)
        boundaries.append(t1)

        for idx, tok in enumerate(tokens):
            ws = round(boundaries[idx], 4)
            we = round(max(boundaries[idx] + 0.05, boundaries[idx + 1] - 0.01 if idx < len(tokens) - 1 else boundaries[idx + 1]), 4)
            words_out.append({
                "w": tok,
                "s": ws,
                "e": we,
                "startMs": int(round(ws * 1000)),
                "endMs": int(round(we * 1000)),
                "line": lid,
            })

        lines_out[lid] = {
            "s": round(t0, 3),
            "e": round(t1, 3),
            "f0": int(round(t0 * FPS)),
            "f1": int(round(t1 * FPS)),
        }

    out_doc = {
        "voice": "user-narration:trainmoonnar.mp3",
        "model": "s2-pro",
        "durationSec": round(dur, 4),
        "totalFrames": total_frames,
        "lines": lines_out,
        "words": words_out,
    }
    os.makedirs(os.path.dirname(OUT_WORDS), exist_ok=True)
    with open(OUT_WORDS, "w", encoding="utf-8") as f:
        json.dump(out_doc, f, ensure_ascii=False, indent=2)

    # Report silent frames suitable for natural blinks
    speech_frames = set()
    for w in words_out:
        fa = int(round(w["s"] * FPS))
        fb = int(round(w["e"] * FPS))
        speech_frames.update(range(fa, fb + 1))

    silent_runs = []
    cur = None
    for fr in range(total_frames):
        if fr not in speech_frames:
            if cur is None:
                cur = [fr, fr]
            else:
                cur[1] = fr
        else:
            if cur is not None:
                if cur[1] - cur[0] + 1 >= 4:
                    silent_runs.append(tuple(cur))
                cur = None
    if cur is not None and cur[1] - cur[0] + 1 >= 4:
        silent_runs.append(tuple(cur))

    print(f"words.json written: dur={dur:.4f}s, totalFrames={total_frames}, words={len(words_out)}, lines={len(lines_out)}")
    print("Silent blink windows (frame_a..frame_b, mid):")
    for a, b in silent_runs:
        print(f"  f{a}..f{b} (len={b-a+1}, mid={(a+b)//2}, t={((a+b)/2)/FPS:.2f}s)")


if __name__ == "__main__":
    main()
