"""Listen back to every clip with a speech recogniser and list the ones it hears differently. See docs/AUDIO.md.

    python scripts/check-audio.py audio-list.json public/audio/en-ko report.json [--part 0/2] [--only names.json]
"""
import argparse, json, os, re, subprocess, sys, unicodedata
from difflib import SequenceMatcher

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from synthesize import spoken  # noqa: E402

DIGITS = "영일이삼사오육칠팔구"


def number(m):
    n, out = int(m.group().replace(",", "")), ""
    if n >= 10000:
        out, n = ("" if n // 10000 == 1 else number_text(n // 10000)) + "만", n % 10000
    return out + number_text(n)


def number_text(n):
    out = ""
    for unit, name in ((1000, "천"), (100, "백"), (10, "십"), (1, "")):
        d, n = n // unit, n % unit
        if d: out += ("" if d == 1 and name else DIGITS[d]) + name
    return out


def sounds(text):
    """Jamo only, with spellings that sound alike folded together."""
    text = re.sub(r"\d[\d,]*", number, spoken(text) if text else "")
    out = unicodedata.normalize("NFD", re.sub(r"[^가-힣]", "", text))
    return out.replace("\u1166", "\u1162").replace("\u1168", "\u1162").replace("\u1164", "\u1162")


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("list"); p.add_argument("folder"); p.add_argument("report"); p.add_argument("--part", default="0/1"); p.add_argument("--only"); p.add_argument("--threads", type=int, default=2)
    a = p.parse_args()
    from faster_whisper import WhisperModel
    model = WhisperModel("deepdml/faster-whisper-large-v3-turbo-ct2", device="cpu", compute_type="int8", cpu_threads=a.threads)

    def hear(audio):
        segs, _ = model.transcribe(audio, language="ko", beam_size=1, without_timestamps=True, condition_on_previous_text=False)
        return " ".join(s.text for s in segs)

    clips = json.load(open(a.list))
    if a.only:
        keep = set(json.load(open(a.only))); clips = [c for c in clips if c["file"] in keep]
    i, n = map(int, a.part.split("/"))
    groups, now, size = [], [], 0.0
    gap = np.zeros(int(16000 * 0.7), np.float32)
    # Alternate long and short so each half-minute window has some variety.
    for c in clips[i::n]:
        w = load(os.path.join(a.folder, c["file"] + ".mp3"))
        if size + len(w) / 16000 + 0.7 > 26 and now: groups.append(now); now, size = [], 0.0
        now.append((c, w)); size += len(w) / 16000 + 0.7
    if now: groups.append(now)
    print(len(clips[i::n]), "clips in", len(groups), "windows", flush=True)
    doubt = []
    for g, group in enumerate(groups):
        want = [sounds(c["ko"]) for c, _ in group]
        got = sounds(hear(np.concatenate([x for _, w in group for x in (gap, w)] + [gap])))
        hit = np.zeros(sum(map(len, want)), bool)
        for b in SequenceMatcher(None, "".join(want), got, autojunk=False).get_matching_blocks(): hit[b.a:b.a + b.size] = True
        at = 0
        for (c, w), t in zip(group, want):
            score = hit[at:at + len(t)].mean() if t else 1; at += len(t)
            if score < 0.97: doubt.append((c, w, t))
        if g % 20 == 0: print(g, len(doubt), flush=True)
    bad = []
    for c, w, t in doubt:
        heard = hear(np.concatenate([gap, w, gap]))
        score = SequenceMatcher(None, t, sounds(heard), autojunk=False).ratio()
        if score < 0.94: bad.append({**c, "heard": heard.strip(), "score": round(score, 2)})
    bad.sort(key=lambda x: x["score"])
    json.dump(bad, open(a.report, "w"), ensure_ascii=False, indent=1)
    print("done:", len(doubt), "looked at twice,", len(bad), "heard differently", flush=True)
