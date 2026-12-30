# Voices

Every line in the course has a recorded voice, so the app sounds the same everywhere and works offline. All of them are **synthetic**. The app says so under You.

| Who | Voice |
|---|---|
| Jiwoo, Seoyeon, Doyun, Minho, staff | One each, so listening practice has variety |
| Your own lines | A higher and a lower one. Choose under You |
| Letters and single words | One clear voice, a little slower |

Made with [Supertonic 3](https://huggingface.co/Supertone/supertonic-3), which runs on an ordinary computer. The code is MIT and the model is OpenRAIL-M. Its licence claims no rights over the output but does restrict some uses and asks that machine-made output be disclosed. Read it before reusing the clips.

## Make them again

After changing any Korean in the course:

```bash
pip install supertonic faster-whisper numpy
```

```bash
node scripts/audio-list.ts audio-list.json
```

```bash
python scripts/synthesize.py audio-list.json public/audio/en-ko
```

Only new lines are recorded, and clips no longer used are removed. Then have a speech recogniser listen back:

```bash
python scripts/check-audio.py audio-list.json public/audio/en-ko report.json
```

To redo particular clips, put their file names in a JSON list and pass `--redo list.json --seed 11` to the synthesizer.

## How far to trust the check

A recogniser confirms that a clip is intelligible as the right words. It can't hear flat intonation, and it guesses at single syllables like 가 or 달, where there's no context. A native speaker's ear is still the real test.
