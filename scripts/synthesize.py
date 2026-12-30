"""Record the course with Supertonic 3 (runs locally, no key). See docs/AUDIO.md.

    node scripts/audio-list.ts audio-list.json
    python scripts/synthesize.py audio-list.json public/audio/en-ko [--jobs 4]
"""
import argparse, json, os, re, subprocess
from multiprocessing import Pool

import numpy as np

VOICES = {"jiwoo": "F1", "doyun": "M1", "seoyeon": "F2", "minho": "M3", "staffA": "F3", "staffB": "M2", "staffC": "M5", "passerA": "M5", "passerB": "F4",
          "you-high": "F5", "you-low": "M4", "letters": "F1"}
RATE = 44100
# Written one way, read another.
SAY = [("1번", "일 번"), ("3,500원", "삼천오백 원"), (" / ", ", "), ("·", ","), ("…", ", "), ("“", ""), ("”", ""), ("ㅠㅠ", ""), ("(", ""), (")", "")]
state = {}


def spoken(text):
    for a, b in SAY:
        text = text.replace(a, b)
    text = re.sub(r"\s+", " ", text).strip(" ,")
    return text if text[-1] in ".?!" else text + "."


def trim(w, floor=0.012, pad=0.06):
    loud = np.flatnonzero(np.abs(w) > floor)
    if not len(loud):
        return w
    a, b = max(0, loud[0] - int(pad * RATE)), min(len(w), loud[-1] + int(0.14 * RATE))
    w = w[a:b].copy()
    f = int(0.01 * RATE)
    w[:f] *= np.linspace(0, 1, f)
    w[-f:] *= np.linspace(1, 0, f)
    return w


def start():
    from supertonic import TTS
    state["tts"] = TTS(intra_op_num_threads=1, inter_op_num_threads=1)
    state["style"] = {k: state["tts"].get_voice_style(v) for k, v in VOICES.items()}


def record(job):
    clip, folder, seed = job
    out = os.path.join(folder, clip["file"] + ".mp3")
    np.random.seed(seed)
    speed = 0.9 if clip["who"] in ("letters", "you-high", "you-low") else 1.0
    wav, _ = state["tts"].synthesize(spoken(clip["ko"]), state["style"][clip["who"]], lang="ko", total_steps=14, speed=speed)
    w = trim(np.asarray(wav, dtype=np.float32).squeeze())
    rms = float(np.sqrt(np.mean(w ** 2))) or 1
    w = np.clip(w * min(0.09 / rms, 0.95 / (np.abs(w).max() or 1)), -1, 1)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                    "-ar", "32000", "-b:a", "48k", out], input=w.tobytes(), check=True)
    return clip["file"]


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("list"); p.add_argument("folder"); p.add_argument("--jobs", type=int, default=4)
    p.add_argument("--redo", help="JSON list of file names to record again"); p.add_argument("--seed", type=int, default=7)
    a = p.parse_args()
    os.makedirs(a.folder, exist_ok=True)
    clips = json.load(open(a.list))
    redo = set(json.load(open(a.redo))) if a.redo else None
    todo = [c for c in clips if (c["file"] in redo if redo is not None else not os.path.exists(os.path.join(a.folder, c["file"] + ".mp3")))]
    print(len(clips), "clips,", len(todo), "to record", flush=True)
    with Pool(a.jobs, start) as pool:
        for i, _ in enumerate(pool.imap_unordered(record, [(c, a.folder, a.seed) for c in todo], chunksize=4), 1):
            if i % 200 == 0: print(i, flush=True)
    wanted = {c["file"] + ".mp3" for c in clips}
    for f in os.listdir(a.folder):
        if f.endswith(".mp3") and f not in wanted: os.remove(os.path.join(a.folder, f))
    have = sorted(f[:-4] for f in os.listdir(a.folder) if f.endswith(".mp3"))
    json.dump(have, open(os.path.join(a.folder, "index.json"), "w"))
    print("done,", len(have), "clips")
