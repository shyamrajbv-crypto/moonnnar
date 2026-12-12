#!/usr/bin/env python3
"""
Deterministic acoustic pause + Malayalam mora/syllable forced aligner for trainmoonnar.mp3.
Reads the original MP3 in place via ffmpeg, extracts 10 ms energy & speech-band envelopes,
maps detected speech islands to the 12 Malayalam sentences / clauses, and aligns all 138 words
by Malayalam akshara/mora weights snapped to local syllable-boundary energy valleys.
"""
import json
import math
import subprocess
import sys
import unicodedata
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d

AUDIO_PATH = Path("/data/user/0/ai.antigem/files/home/.antigem/uploads/cb7f1520f38440b2/trainmoonnar.mp3")
OUT_TIMING = Path("src/audio/timing.json")
OUT_WORDS = Path("src/audio/words.json")

TRANSCRIPT_SENTENCES = [
    {
        "id": "S01",
        "text": "ഇന്ന് നമ്മൾ കാണുന്ന മൂന്നാറിലെ തേയിലത്തോട്ടങ്ങൾക്കിടയിലൂടെ പണ്ട് ഒരു തീവണ്ടി ഓടിയിരുന്ന കാര്യം നിങ്ങൾക്കറിയാമോ?",
        "scene": "hook_tea_valley",
    },
    {
        "id": "S02",
        "text": "ആരും അറിയാതെ മണ്ണടിഞ്ഞുപോയ കേരളത്തിലെ ആ റെയിൽപ്പാതയുടെ കഥയാണിത്!",
        "scene": "buried_rails",
    },
    {
        "id": "S03",
        "text": "1902-ലാണ് കണ്ണൻ ദേവൻ മലനിരകളിലെ തേയിലപ്പെട്ടികൾ ടോപ് സ്റ്റേഷനിൽ എത്തിക്കാൻ ബ്രിട്ടീഷുകാർ 35 കിലോമീറ്റർ നീളമുള്ള കുണ്ടള വാലി റെയിൽവേ നിർമ്മിച്ചത്.",
        "scene": "construction_1902",
    },
    {
        "id": "S04",
        "text": "തുടക്കത്തിൽ ഇതൊരു സാധാരണ ട്രെയിൻ ആയിരുന്നില്ല.",
        "scene": "monorail_reveal",
    },
    {
        "id": "S05",
        "text": "ഒരൊറ്റ ഇരുമ്പ് പാളത്തിലൂടെ കാളകൾ വലിച്ചുകൊണ്ടുപോകുന്ന ഇന്ത്യയിലെ ആദ്യത്തെ മോണോറെയിൽ ആയിരുന്നു അത്.",
        "scene": "bullock_monorail",
    },
    {
        "id": "S06",
        "text": "ബാലൻസ് തെറ്റാതിരിക്കാൻ ഒരു ചെറിയ ചക്രം ഇരുമ്പ് പാളത്തിലും ഒരു വലിയ ചക്രം മൺപാതയിലുമായി ഓടുന്ന വിചിത്രമായ യൂവിങ് സിസ്റ്റം ആയിരുന്നു ഇതിന്.",
        "scene": "ewing_wheel_closeup",
    },
    {
        "id": "S07",
        "text": "അന്ന് പലരും ഈ വണ്ടി കണ്ട് ചിരിച്ചു.",
        "scene": "bystanders_laugh",
    },
    {
        "id": "S08",
        "text": "പിന്നീട് 1908-ൽ ഇത് ആവി എൻജിൻ ഓടുന്ന നാരോ ഗേജ് തീവണ്ടിയായി മാറി, മൂന്നാറിൽ നിന്ന് മാട്ടുപ്പെട്ടി വഴി ടോപ് സ്റ്റേഷനിലേക്ക് ചൂളം വിളിച്ചു പാഞ്ഞു.",
        "scene": "steam_1908",
    },
    {
        "id": "S09",
        "text": "അവിടെനിന്ന് അഞ്ച് കിലോമീറ്റർ താഴെ തമിഴ്നാട്ടിലെ കൊട്ടകുടിയിലേക്ക് റോപ്‌വേ വഴിയാണ് തേയിലപ്പെട്ടികൾ ഇറക്കിയിരുന്നത്.",
        "scene": "ropeway_kottakudi",
    },
    {
        "id": "S10",
        "text": "പക്ഷേ 1924-ലെ ആ ഭീകരമായ തൊണ്ണൂറ്റൊൻപതിലെ വെള്ളപ്പൊക്കത്തിൽ മൂന്നാറിലെ മലയിടിഞ്ഞ് പാളങ്ങളും പാലങ്ങളും പൂർണ്ണമായി ഒലിച്ചുപോയി.",
        "scene": "flood_1924",
    },
    {
        "id": "S11",
        "text": "പിന്നീട് ആ പാത ഒരിക്കലും പുനർനിർമ്മിച്ചില്ല.",
        "scene": "never_rebuilt",
    },
    {
        "id": "S12",
        "text": "ഇന്നും ടാറ്റാ ടീ ഓഫീസായി മാറിയ പഴയ മൂന്നാർ സ്റ്റേഷനും റോഡ് പാലമായ അലുമിനിയം ബ്രിഡ്ജും ടോപ് സ്റ്റേഷനിലെ അവശിഷ്ടങ്ങളും ആ മറഞ്ഞുപോയ തീവണ്ടിയുടെ കഥ പറയുന്നു.",
        "scene": "living_remnants",
    },
]

# Malayalam spoken mora weights for digits / numbers when spoken aloud
SPOKEN_NUMBER_MORAS = {
    "1902-ലാണ്": 16,     # aayirathi thollaayirathi randilaanu
    "35": 9,            # muppathiyanju
    "1908-ൽ": 15,       # aayirathi thollaayirathi ettil
    "1924-ലെ": 17,      # aayirathi thollaayirathi irupathinaalile
}

LONG_VOWEL_SIGNS = set("ാീൂേൈോൗ")
INDEPENDENT_LONG_VOWELS = set("ആഈഊഏഐഓഔ")
CHILLU_CHARS = set("ൺൻർൽൾ")
VIRAMA = "്"
ANUSVARA = "ം"


def malayalam_mora_weight(word: str) -> float:
    clean = word.strip(".,!?;:\"'“”")
    if clean in SPOKEN_NUMBER_MORAS:
        return float(SPOKEN_NUMBER_MORAS[clean])
    weight = 0.0
    chars = list(clean)
    for idx, ch in enumerate(chars):
        cp = ord(ch)
        if 0x0D15 <= cp <= 0x0D39:  # consonants
            nxt = chars[idx + 1] if idx + 1 < len(chars) else ""
            if nxt == VIRAMA:
                weight += 0.35
            else:
                weight += 1.0
        elif ch in INDEPENDENT_LONG_VOWELS:
            weight += 1.8
        elif 0x0D05 <= cp <= 0x0D14:
            weight += 1.1
        elif ch in LONG_VOWEL_SIGNS:
            weight += 0.85
        elif ch in CHILLU_CHARS or ch == ANUSVARA:
            weight += 0.55
        elif ch.isdigit():
            weight += 1.8
        elif ch.isalpha():
            weight += 0.7
    return max(1.5, weight)


def decode_audio(path: Path, sr: int = 16000) -> np.ndarray:
    cmd = [
        "ffmpeg", "-v", "error", "-i", str(path),
        "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"
    ]
    raw = subprocess.check_output(cmd)
    return np.frombuffer(raw, dtype=np.float32)


def probe_duration(path: Path) -> float:
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(path)
    ]).decode().strip()
    return float(out)


def compute_envelope(samples: np.ndarray, sr: int = 16000, hop_ms: int = 10):
    hop = int(sr * hop_ms / 1000)
    win = int(sr * 0.025)
    n_frames = max(1, (len(samples) - win) // hop + 1)
    rms = np.zeros(n_frames, dtype=np.float64)
    for i in range(n_frames):
        seg = samples[i * hop : i * hop + win]
        rms[i] = float(np.sqrt(np.mean(seg * seg) + 1e-12))
    db = 20.0 * np.log10(rms + 1e-7)
    smooth_rms = gaussian_filter1d(rms, sigma=2.5)
    times = (np.arange(n_frames) * hop + win * 0.5) / sr
    return times, rms, smooth_rms, db


def detect_islands(times: np.ndarray, db: np.ndarray, dur: float,
                     thresh_db: float = -34.0, min_silence_s: float = 0.16):
    active = db > thresh_db
    # Fill tiny dropouts shorter than min_silence_s
    dt = times[1] - times[0]
    min_gap = int(round(min_silence_s / dt))
    filled = active.copy()
    i = 0
    n = len(active)
    while i < n:
        if not filled[i]:
            j = i
            while j < n and not filled[j]:
                j += 1
            if i > 0 and j < n and (j - i) < min_gap:
                filled[i:j] = True
            i = j
        else:
            i += 1
    islands = []
    i = 0
    while i < n:
        if filled[i]:
            j = i
            while j < n and filled[j]:
                j += 1
            t0 = max(0.0, float(times[i]) - 0.02)
            t1 = min(dur, float(times[j - 1]) + 0.02)
            if t1 - t0 >= 0.12:
                islands.append((t0, t1))
            i = j
        else:
            i += 1
    return islands


def snap_to_valley(t_target: float, t_min: float, t_max: float,
                   times: np.ndarray, smooth_rms: np.ndarray) -> float:
    lo = max(t_min, t_target - 0.14)
    hi = min(t_max, t_target + 0.14)
    mask = (times >= lo) & (times <= hi)
    if not np.any(mask):
        return t_target
    idx = np.where(mask)[0]
    sub = smooth_rms[idx]
    best = idx[int(np.argmin(sub))]
    return float(times[best])


def align_words_in_span(words: list[str], t0: float, t1: float,
                        times: np.ndarray, smooth_rms: np.ndarray) -> list[dict]:
    weights = [malayalam_mora_weight(w) for w in words]
    total_w = sum(weights)
    span = max(0.2, t1 - t0)
    # Build initial proportional boundaries
    boundaries = [t0]
    acc = 0.0
    for w in weights[:-1]:
        acc += w
        raw_t = t0 + span * (acc / total_w)
        snapped = snap_to_valley(raw_t, boundaries[-1] + 0.09, t1 - 0.09, times, smooth_rms)
        boundaries.append(snapped)
    boundaries.append(t1)

    out = []
    for i, word in enumerate(words):
        out.append({
            "w": word,
            "t": round(boundaries[i], 3),
            "end": round(boundaries[i + 1], 3),
            "mora": round(weights[i], 2),
        })
    return out


def main():
    dur = probe_duration(AUDIO_PATH)
    samples = decode_audio(AUDIO_PATH, 16000)
    times, rms, smooth_rms, db = compute_envelope(samples, 16000, hop_ms=10)
    islands = detect_islands(times, db, dur, thresh_db=-34.0, min_silence_s=0.16)

    print(f"Duration: {dur:.3f}s | Detected {len(islands)} speech islands:")
    for idx, (a, b) in enumerate(islands):
        gap = (islands[idx + 1][0] - b) if idx + 1 < len(islands) else (dur - b)
        print(f"  I{idx+1:02d}: {a:6.3f} -> {b:6.3f} (len {b-a:5.2f}s, gap_after {gap:5.2f}s)")

    # Group adjacent islands into sentence spans using dynamic programming against sentence mora weights
    total_speech = sum(b - a for a, b in islands)
    sent_weights = [sum(malayalam_mora_weight(w) for w in s["text"].split()) for s in TRANSCRIPT_SENTENCES]
    total_sent_w = sum(sent_weights)

    # DP: assign M islands sequentially into N sentences (each sentence gets >= 1 island)
    M = len(islands)
    N = len(TRANSCRIPT_SENTENCES)
    if M < N:
        raise RuntimeError(f"Only {M} islands for {N} sentences; lower min_silence_s")

    # Cost matrix: match normalized cumulative speech duration + reward splitting at larger gaps
    cum_speech = [0.0]
    for a, b in islands:
        cum_speech.append(cum_speech[-1] + (b - a))
    gaps_after = [islands[i + 1][0] - islands[i][1] for i in range(M - 1)] + [dur - islands[-1][1]]

    cum_w = [0.0]
    for w in sent_weights:
        cum_w.append(cum_w[-1] + w)

    INF = 1e9
    dp = np.full((N + 1, M + 1), INF)
    back = np.full((N + 1, M + 1), -1, dtype=int)
    dp[0, 0] = 0.0

    for s_idx in range(1, N + 1):
        target_frac = cum_w[s_idx] / total_sent_w
        sent_frac = sent_weights[s_idx - 1] / total_sent_w
        for end_i in range(s_idx, M - (N - s_idx) + 1):
            for start_i in range(s_idx - 1, end_i):
                seg_dur = cum_speech[end_i] - cum_speech[start_i]
                seg_frac = seg_dur / total_speech
                # Duration mismatch penalty
                dur_err = abs(seg_frac - sent_frac) * 28.0
                cum_err = abs((cum_speech[end_i] / total_speech) - target_frac) * 14.0
                # Reward ending a sentence on a real pause (>= 0.28s)
                gap_len = gaps_after[end_i - 1]
                gap_bonus = -1.6 * min(gap_len, 0.8) if s_idx < N else 0.0
                cost = dp[s_idx - 1, start_i] + dur_err + cum_err + gap_bonus
                if cost < dp[s_idx, end_i]:
                    dp[s_idx, end_i] = cost
                    back[s_idx, end_i] = start_i

    splits = []
    cur = M
    for s_idx in range(N, 0, -1):
        prev = int(back[s_idx, cur])
        splits.append((prev, cur))
        cur = prev
    splits.reverse()

    print("\nMapped Sentences:")
    lines_out = []
    all_words = []
    for s_info, (i0, i1) in zip(TRANSCRIPT_SENTENCES, splits):
        sub_islands = islands[i0:i1]
        s_start = sub_islands[0][0]
        s_end = sub_islands[-1][1]
        words = s_info["text"].split()

        # If sentence spans multiple islands (internal clause pauses), distribute words across sub-islands proportionally
        if len(sub_islands) == 1:
            w_entries = align_words_in_span(words, s_start, s_end, times, smooth_rms)
        else:
            isl_durs = [b - a for a, b in sub_islands]
            tot_isl = sum(isl_durs)
            w_weights = [malayalam_mora_weight(w) for w in words]
            tot_ww = sum(w_weights)
            # Assign contiguous words to each sub-island using DP on mora vs island duration
            K_isl = len(sub_islands)
            W_cnt = len(words)
            isl_frac = [d / tot_isl for d in isl_durs]
            pref_w = [0.0]
            for ww in w_weights:
                pref_w.append(pref_w[-1] + ww)
            dp_w = np.full((K_isl + 1, W_cnt + 1), 1e9)
            bk_w = np.full((K_isl + 1, W_cnt + 1), -1, dtype=int)
            dp_w[0, 0] = 0.0
            for k in range(1, K_isl + 1):
                for j in range(k, W_cnt - (K_isl - k) + 1):
                    for i0_w in range(k - 1, j):
                        frac = (pref_w[j] - pref_w[i0_w]) / max(1e-6, tot_ww)
                        err_k = abs(frac - isl_frac[k - 1])
                        # Slight penalty for splitting a 1-letter determiner (ഒരു, ആ, ഈ) at the very end of an island
                        tail_pen = 0.08 if (k < K_isl and words[j - 1] in ("ഒരു", "ആ", "ഈ")) else 0.0
                        c_val = dp_w[k - 1, i0_w] + err_k + tail_pen
                        if c_val < dp_w[k, j]:
                            dp_w[k, j] = c_val
                            bk_w[k, j] = i0_w
            w_ranges = []
            cur_j = W_cnt
            for k in range(K_isl, 0, -1):
                prev_i = int(bk_w[k, cur_j])
                w_ranges.append((prev_i, cur_j))
                cur_j = prev_i
            w_ranges.reverse()
            w_entries = []
            for (ia, ib), (wi0, wi1) in zip(sub_islands, w_ranges):
                w_entries.extend(align_words_in_span(words[wi0:wi1], ia, ib, times, smooth_rms))

        lines_out.append({
            "id": s_info["id"],
            "scene": s_info["scene"],
            "start": round(s_start, 3),
            "end": round(s_end, 3),
            "text": s_info["text"],
            "words": w_entries,
        })
        all_words.extend(w_entries)
        print(f"  {s_info['id']} [{s_start:6.3f} - {s_end:6.3f}] ({len(words):2d}w, {len(sub_islands)} isl): {s_info['text'][:45]}...")

    OUT_TIMING.parent.mkdir(parents=True, exist_ok=True)
    OUT_TIMING.write_text(json.dumps({
        "audio": str(AUDIO_PATH),
        "duration": round(dur, 3),
        "fps": 60,
        "frames": int(round(dur * 60)),
        "method": "acoustic_pause_and_malayalam_mora_forced_alignment",
        "islands": [{"start": round(a, 3), "end": round(b, 3)} for a, b in islands],
        "lines": lines_out,
    }, ensure_ascii=False, indent=2))

    OUT_WORDS.write_text(json.dumps(all_words, ensure_ascii=False, indent=2))
    print(f"\nWrote {OUT_TIMING} and {OUT_WORDS} ({len(all_words)} words total).")


if __name__ == "__main__":
    main()
